import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { emailOTP, twoFactor } from "better-auth/plugins";
import { prisma } from "./prisma";
import { EmailService } from "./email-service";
import { closeBilling, erasePersonalData, getDeletionBlockers } from "./privacy";
import { isAllowedPassword, MIN_PASSWORD_LENGTH, PASSWORD_RULE } from "./password-policy";
import { auditLogger, AuditEventType } from "./security/audit-logger";

// Reverse proxies (Traefik/Coolify/nginx) in front of the app: better-auth only trusts a multi-hop
// X-Forwarded-For chain when the proxies are listed here. Defaults to private/Docker ranges.
const trustedProxies = (
  process.env.TRUSTED_PROXIES || "127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"
)
  .split(",")
  .map((p) => p.trim())
  .filter(Boolean);

// The secret in .env.example is public. Refuse to run production with it (sessions could be forged).
if (
  process.env.NODE_ENV === "production" &&
  process.env.NEXT_PHASE !== "phase-production-build" &&
  /^your-secret-key|change-?me/i.test(process.env.BETTER_AUTH_SECRET ?? "")
) {
  throw new Error("BETTER_AUTH_SECRET is still the example value. Generate one with: openssl rand -base64 32");
}

// Per-IP limits as [window seconds, max requests]
const rule = (window: number, max: number) => ({ window, max });

const isTwoFactorEnabled = process.env.NEXT_PUBLIC_ENABLE_TWO_FACTOR !== "false";
// Email verification is on by default. Turn it off ("false") only for local dev without an email provider.
const isEmailVerificationEnabled = process.env.NEXT_PUBLIC_ENABLE_EMAIL_VERIFICATION !== "false";

// "Continue with Google" is enabled only when both keys are present
const googleEnabled = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

// Track newly created users who need a welcome email after verification
const pendingWelcomeEmails = new Set<string>();

async function sendWelcomeEmail(user: { email: string; name?: string | null }) {
  const name = user.name || user.email.split("@")[0];
  try {
    await new EmailService().sendEmail({
      type: "welcome",
      recipients: [user.email],
      data: { recipientEmail: user.email, recipientName: name, userName: name },
    });
  } catch (error) {
    console.error("❌ [Auth] Failed to send welcome email:", error);
  }
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  baseURL: process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  databaseHooks: {
    session: {
      create: {
        // "Last sign in" for the admin reports. Sessions are cleaned up after they expire, so they cannot answer it later.
        after: async (session) => {
          await prisma.user
            .update({ where: { id: session.userId }, data: { lastSignInAt: new Date() } })
            .catch((e) => console.error("❌ [Auth] Failed to save last sign in:", e));
        },
      },
    },
    user: {
      create: {
        after: async (user) => {
          if (!user.emailVerified) {
            pendingWelcomeEmails.add(user.id);
          } else {
            // Created already verified (Google sign-up): welcome right away
            await sendWelcomeEmail(user);
          }
        },
      },
      update: {
        after: async (user) => {
          if (!user.emailVerified || !pendingWelcomeEmails.has(user.id)) return;

          pendingWelcomeEmails.delete(user.id);
          await sendWelcomeEmail(user);
        },
      },
    },
    account: {
      create: {
        // Anti pre-hijacking: someone may have registered a victim's email with a password of their own
        // (never verified). If the real owner later links Google, wipe that password login and its sessions.
        after: async (account) => {
          if (account.providerId === "credential") return;
          const owner = await prisma.user.findUnique({
            where: { id: account.userId },
            select: { emailVerified: true },
          });
          if (!owner || owner.emailVerified) return;
          await prisma.$transaction([
            prisma.account.deleteMany({ where: { userId: account.userId, providerId: "credential" } }),
            prisma.session.deleteMany({ where: { userId: account.userId } }),
          ]);
        },
      },
    },
  },
  account: {
    // Google emails are verified: sign-in with Google links to (and verifies) an existing same-email account
    accountLinking: { enabled: true, trustedProviders: ["google"], requireLocalEmailVerified: false },
  },
  ...(googleEnabled
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
          },
        },
      }
    : {}),
  // OAuth failures land on /login?error=<code> instead of the raw better-auth error page
  onAPIError: { errorURL: "/login" },
  // Login is email + password or Google. A login with only an emailed code would skip two factor and create accounts.
  disabledPaths: ["/sign-in/email-otp"],
  hooks: {
    // Signing up again with an email whose earlier sign-up was never verified takes over the new name and password,
    // so whoever completes verification owns the password they chose. Prevents pre-hijacking where an attacker
    // pre-registers a victim's email with their own password. The user row is never deleted.
    before: createAuthMiddleware(async (ctx) => {
      // Refuse deletion requests that could never complete, before any confirmation email goes out
      if (ctx.path === "/delete-user") {
        const session = await getSessionFromCtx(ctx);
        if (!session) return;
        const [reason] = await getDeletionBlockers(session.user.id);
        if (reason) throw new APIError("BAD_REQUEST", { message: reason });
        return;
      }
      // Every endpoint that sets a password
      if (["/sign-up/email", "/reset-password", "/change-password", "/email-otp/reset-password"].includes(ctx.path)) {
        const newPassword = ctx.body?.newPassword ?? ctx.body?.password;
        if (typeof newPassword === "string" && !isAllowedPassword(newPassword)) {
          throw new APIError("BAD_REQUEST", { message: PASSWORD_RULE });
        }
      }
      if (ctx.path !== "/sign-up/email") return;
      // Without verification an unverified user is a normal customer: sign-up answers "already exists"
      if (!isEmailVerificationEnabled) return;
      const { email, password, name, phone } = ctx.body ?? {};
      if (typeof email !== "string" || typeof password !== "string") return;
      if (password.length > ctx.context.password.config.maxPasswordLength) return; // sign-up refuses it
      // Only an account nobody ever used. Someone an admin set to "not verified" keeps their password.
      const stale = await prisma.user.findFirst({
        where: {
          email: email.toLowerCase(),
          emailVerified: false,
          isAdmin: false,
          lastSignInAt: null,
          stripeCustomerId: null,
          sessions: { none: {} },
          subscriptions: { none: {} },
          ownedOrganizations: { none: {} },
        },
        select: { id: true },
      });
      if (!stale) return;
      await prisma.$transaction([
        prisma.account.updateMany({
          where: { userId: stale.id, providerId: "credential" },
          data: { password: await ctx.context.password.hash(password) },
        }),
        prisma.user.update({
          where: { id: stale.id },
          data: {
            ...(typeof name === "string" && name ? { name } : {}),
            phone: typeof phone === "string" && phone ? phone : null,
          },
        }),
      ]);
    }),
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    requireEmailVerification: isEmailVerificationEnabled,
    revokeSessionsOnPasswordReset: true, // a stolen session must not survive a password reset
    // Sign-up with an email that already exists returns the same generic response as a new sign-up
    // (no account enumeration). The real owner is told by email instead.
    onExistingUserSignUp: async ({ user }) => {
      // Not verified yet: send a new code, like a first sign-up does
      if (!user.emailVerified) {
        await auth.api.sendVerificationOTP({ body: { email: user.email, type: "email-verification" } });
        return;
      }
      await new EmailService()
        .sendEmail({
          type: "account_exists",
          recipients: [user.email],
          data: { recipientEmail: user.email, recipientName: user.name },
        })
        .catch((e) => console.error("❌ [Auth] Failed to send account-exists email:", e));
    },
    sendResetPassword: async ({ user, url }) => {
      const emailService = new EmailService();
      
      try {
        await emailService.sendEmail({
          recipients: [user.email],
          type: 'reset_password',
          data: {
            recipientEmail: user.email,
            recipientName: user.name || user.email.split('@')[0],
            resetToken: url.split('token=')[1] || '',
            resetUrl: url,
            expiryHours: 1,
          },
        });
      } catch (error) {
        console.error('❌ [Auth] Error sending password reset email:', error);
        throw error;
      }
    },
  },
  emailVerification: {
    sendOnSignUp: isEmailVerificationEnabled,
    // Unverified user signs in with the right password -> a fresh code is emailed, API returns EMAIL_NOT_VERIFIED
    sendOnSignIn: isEmailVerificationEnabled,
    // Entering the correct code logs the user in (no second trip to the login page)
    autoSignInAfterVerification: true,
    // ...but only once: for a verified user the code would be a login without password and two factor
    beforeEmailVerification: async (user) => {
      if (user.emailVerified) throw new APIError("BAD_REQUEST", { message: "This email is already verified. Please log in." });
    },
  },
  user: {
    // Deleting an account always needs the emailed confirmation link (+ the password when the user has one)
    deleteUser: {
      enabled: true,
      deleteTokenExpiresIn: 60 * 60, // 1 hour
      sendDeleteAccountVerification: async ({ user, url }) => {
        auditLogger.logSecurity(AuditEventType.ACCOUNT_DELETION_REQUESTED, "Account deletion requested", { userId: user.id });
        await new EmailService().sendEmail({
          type: "delete_account_confirmation",
          recipients: [user.email],
          data: { recipientEmail: user.email, recipientName: user.name, confirmUrl: url, expiryMinutes: 60 },
        });
      },
      // Runs right before the user row is removed. Throwing aborts the deletion, so billing is never left dangling.
      beforeDelete: async (user) => {
        const [reason] = await getDeletionBlockers(user.id);
        if (reason) throw new APIError("BAD_REQUEST", { message: reason });
        try {
          await closeBilling(user.id);
        } catch (e) {
          console.error("❌ [Auth] Could not cancel Stripe subscription before deletion:", e);
          throw new APIError("INTERNAL_SERVER_ERROR", { message: "Could not cancel your subscription. Please try again or contact support." });
        }
      },
      afterDelete: async (user) => {
        await erasePersonalData(user);
        auditLogger.logSecurity(AuditEventType.ACCOUNT_DELETED, "Account deleted", { userId: user.id });
        await new EmailService()
          .sendEmail({ type: "account_deleted", recipients: [user.email], data: { recipientEmail: user.email, recipientName: user.name } })
          .catch((e) => console.error("❌ [Auth] Failed to send account-deleted email:", e));
      },
    },
    additionalFields: {
      phone: {
        type: 'string',
        required: false,
        input: true,
      },
      isAdmin: {
        type: 'boolean',
        required: false,
        input: false,
      },
      roleId: {
        type: 'string',
        required: false,
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day (every 1 day the session expiration is updated)
  },
  secret: process.env.BETTER_AUTH_SECRET,
  // Shared across instances/restarts (Postgres "RateLimit" table); also enabled outside production
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": rule(60, 10),
      "/sign-up/email": rule(60, 5),
      "/request-password-reset": rule(300, 3),
      "/forget-password": rule(300, 3),
      "/reset-password": rule(300, 5),
      "/send-verification-email": rule(60, 3),
      "/verify-email": rule(60, 10),
      "/change-email": rule(300, 3),
      "/email-otp/send-verification-otp": rule(60, 3),
      "/email-otp/request-password-reset": rule(300, 3),
      "/email-otp/reset-password": rule(300, 5),
      "/email-otp/verify-email": rule(60, 5),
      "/email-otp/check-verification-otp": rule(60, 5),
      "/sign-in/email-otp": rule(60, 5),
      "/two-factor/verify-totp": rule(60, 5),
      "/two-factor/verify-otp": rule(60, 5),
      "/two-factor/verify-backup-code": rule(60, 5),
      "/two-factor/send-otp": rule(60, 3),
    },
  },
  advanced: {
    ipAddress: { trustedProxies },
  },
  // NEXT_PUBLIC_APP_URL plus TRUSTED_ORIGINS (comma list) for a www domain, a second domain or preview URLs
  trustedOrigins: [
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    ...(process.env.TRUSTED_ORIGINS ?? "").split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean),
  ],
  plugins: [
    emailOTP({
      overrideDefaultEmailVerification: true,
      async sendVerificationOTP({ email, otp, type }) {
        const emailService = new EmailService();
        
        try {
          if (type === 'email-verification') {
            await emailService.sendEmail({
              recipients: [email],
              type: 'otp',
              data: {
                recipientEmail: email,
                recipientName: email.split('@')[0],
                otp: otp,
                expiryMinutes: 5,
              },
            });
          } else if (type === 'sign-in') {
            await emailService.sendEmail({
              recipients: [email],
              type: 'otp',
              data: {
                recipientEmail: email,
                recipientName: email.split('@')[0],
                otp: otp,
                expiryMinutes: 5,
              },
            });
          } else {
            // for password reset
            await emailService.sendEmail({
              recipients: [email],
              type: 'otp',
              data: {
                recipientEmail: email,
                recipientName: email.split('@')[0],
                otp: otp,
                expiryMinutes: 10,
              },
            });
          }
        } catch (error) {
          console.error('❌ [Auth] Error sending OTP email:', error);
          throw error;
        }
      },
      otpLength: 6,
      expiresIn: 300, // 5 minutes
      sendVerificationOnSignUp: true,
      disableSignUp: false,
    }),
    ...(isTwoFactorEnabled
      ? [twoFactor({ issuer: process.env.NEXT_PUBLIC_APP_NAME || "SaaS App" })]
      : []),
  ],
});

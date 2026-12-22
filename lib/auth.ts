import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP, twoFactor } from "better-auth/plugins";
import { prisma } from "./prisma";
import { EmailService } from "./email-service";
import { appConfig } from "./config";

// Reverse proxies (Traefik/Coolify/nginx) in front of the app: better-auth only trusts a multi-hop
// X-Forwarded-For chain when the proxies are listed here. Defaults to private/Docker ranges.
const trustedProxies = (
  process.env.TRUSTED_PROXIES || "127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"
)
  .split(",")
  .map((p) => p.trim())
  .filter(Boolean);

// Per-IP limits as [window seconds, max requests]
const rule = (window: number, max: number) => ({ window, max });

const isTwoFactorEnabled = process.env.NEXT_PUBLIC_ENABLE_TWO_FACTOR !== "false";
const isEmailVerificationEnabled = process.env.NEXT_PUBLIC_ENABLE_EMAIL_VERIFICATION !== "false";

// Track newly created users who need a welcome email after verification
const pendingWelcomeEmails = new Set<string>();

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  baseURL: process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          if (!user.emailVerified) {
            pendingWelcomeEmails.add(user.id);
          }
        },
      },
      update: {
        after: async (user) => {
          if (!user.emailVerified || !pendingWelcomeEmails.has(user.id)) return;

          pendingWelcomeEmails.delete(user.id);
          const emailService = new EmailService();

          try {
            await emailService.sendEmail({
              type: 'welcome',
              recipients: [user.email],
              data: {
                recipientEmail: user.email,
                recipientName: user.name || user.email.split('@')[0],
                userName: user.name || user.email.split('@')[0],
              },
              subject: `Welcome to ${appConfig.name}! 🎉`,
            });
          } catch (error) {
            console.error('❌ [Auth] Failed to send welcome email:', error);
          }
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: isEmailVerificationEnabled,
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
    autoSignInAfterVerification: !isEmailVerificationEnabled,
  },
  user: {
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
  trustedOrigins: [
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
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

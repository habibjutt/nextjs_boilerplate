import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP, twoFactor } from "better-auth/plugins";
import { prisma } from "./prisma";
import { EmailService } from "./email-service";
import { appConfig } from "./config";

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

import { getOTPEmailTemplate } from "@/lib/email-templates/otp-template";
import { getResetPasswordTemplate } from "@/lib/email-templates/reset-password-template";
import { getWelcomeEmailTemplate } from "@/lib/email-templates/welcome-template";
import { getAccountExistsTemplate } from "@/lib/email-templates/account-exists-template";
import { getDeleteAccountConfirmationTemplate, getAccountDeletedTemplate } from "@/lib/email-templates/delete-account-templates";
import { getEmailChangeVerificationTemplate } from "@/lib/email-templates/email-change-verification-template";
import { getEmailChangeNotificationTemplate } from "@/lib/email-templates/email-change-notification-template";
import type {
  BaseEmailData, OTPEmailData, ResetPasswordEmailData, WelcomeEmailData, DeleteAccountEmailData,
  EmailChangeVerificationData, EmailChangeNotificationData,
} from "@/lib/email-templates/types";
import type { EmailDef } from "../types";
import { commonVars, commonVarDefs } from "./common";

const GROUP = "Sign-in and account" as const;
const there = (d: BaseEmailData) => d.recipientName || "there";
const prefix = (d: BaseEmailData) => d.recipientName || d.recipientEmail.split("@")[0];
const jane = { recipientEmail: "jane@example.com", recipientName: "Jane" };
const hours = (n: number) => `${n} hour${n > 1 ? "s" : ""}`;

const otp: EmailDef<OTPEmailData> = {
  key: "otp",
  name: "Login code",
  group: GROUP,
  trigger: "Email verification, sign-in code, password reset code",
  recipient: "The user",
  required: true,
  variables: [...commonVarDefs("Jane", ", or 'there' if we don't know it"), { key: "expiryMinutes", description: "Minutes the code works", sample: "5" }],
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "Your Verification Code" },
    { key: "heading", label: "Heading", kind: "line", default: "Verify Your Account" },
    { key: "body", label: "Text above the code", kind: "text", default: "Hello {{name}},\n\nYou have requested a One-Time Password (OTP) to verify your account. Please use the code below:" },
    { key: "warning", label: "Red notice", kind: "box", default: "**⚠️ Important:** This code will expire in {{expiryMinutes}} minutes." },
    { key: "footer", label: "Text below", kind: "text", optional: true, default: "If you did not request this code, please ignore this email or contact our support team if you have concerns.\n\nBest regards,\n**{{appName}} Team**" },
  ],
  vars: (d) => ({ ...commonVars(there(d)), expiryMinutes: String(d.expiryMinutes ?? 10) }),
  html: (t, d) => getOTPEmailTemplate(d, t),
  sample: { ...jane, otp: "123456", expiryMinutes: 5 },
};

const resetPassword: EmailDef<ResetPasswordEmailData> = {
  key: "reset_password",
  name: "Reset password",
  group: GROUP,
  trigger: "The user asks to reset a forgotten password",
  recipient: "The user",
  required: true,
  variables: [...commonVarDefs("Jane", ", or 'there' if we don't know it"), { key: "expiry", description: "How long the link works, for example 1 hour", sample: "1 hour" }],
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "Reset Your Password" },
    { key: "heading", label: "Heading", kind: "line", default: "🔒 Reset Your Password" },
    { key: "body", label: "Text above the button", kind: "text", default: "Hello {{name}},\n\nWe received a request to reset your password for your {{appName}} account.\n\nClick the button below to create a new password:" },
    { key: "button", label: "Button", kind: "line", default: "Reset Password" },
    { key: "warning", label: "Red notice", kind: "box", default: "**⚠️ Important:** This link will expire in {{expiry}}." },
    { key: "linkHelp", label: "Text above the plain link", kind: "line", default: "If the button doesn't work, copy and paste this link into your browser:" },
    { key: "notice", label: "Yellow notice", kind: "box", default: "**Didn't request this?** If you didn't request a password reset, please ignore this email or contact support if you're concerned about your account security." },
    { key: "footer", label: "Sign off", kind: "text", optional: true, default: "Best regards,\n**{{appName}} Team**" },
  ],
  vars: (d) => ({ ...commonVars(there(d)), expiry: hours(d.expiryHours ?? 1) }),
  html: (t, d) => getResetPasswordTemplate(d, t),
  sample: { ...jane, resetToken: "tok123", resetUrl: "https://app.example.com/reset-password?token=tok123", expiryHours: 1 },
};

const welcome: EmailDef<WelcomeEmailData> = {
  key: "welcome",
  name: "Welcome",
  group: GROUP,
  trigger: "A new user verifies their email and signs in for the first time",
  recipient: "The user",
  required: false,
  variables: commonVarDefs("Jane", ""),
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "Welcome to {{appName}}! 🎉" },
    { key: "heading", label: "Heading", kind: "line", default: "🎉 Welcome to {{appName}}, {{name}}!" },
    { key: "body", label: "Intro", kind: "text", default: "We're excited to have you on board! Your email has been verified and your account is ready to go." },
    { key: "readyTitle", label: "Blue box title", kind: "line", default: "Your Account is Ready!" },
    { key: "readyText", label: "Blue box text", kind: "box", default: "Start exploring everything {{appName}} has to offer." },
    { key: "button", label: "Button", kind: "line", default: "Go to Dashboard" },
    { key: "tip", label: "Tip box", kind: "box", default: "**💡 Pro Tip:** Complete your profile to receive personalized recommendations tailored to your preferences!" },
    { key: "footer", label: "Sign off", kind: "text", optional: true, default: "Best regards,\n**The {{appName}} Team**" },
  ],
  vars: (d) => commonVars(d.userName || d.recipientName || "there"),
  html: (t) => getWelcomeEmailTemplate(t),
  sample: { ...jane, userName: "Jane" },
};

const accountExists: EmailDef<BaseEmailData> = {
  key: "account_exists",
  name: "Sign-up attempt on an existing account",
  group: GROUP,
  trigger: "Someone signs up with an address that already has an account",
  recipient: "The owner of that address",
  required: false,
  variables: commonVarDefs("Jane", ", or the start of their email address"),
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "Sign-up attempt on your {{appName}} account" },
    { key: "heading", label: "Heading", kind: "line", default: "Someone tried to sign up with your email" },
    { key: "body", label: "Text above the button", kind: "text", default: "Hi {{name}},\n\nSomeone just tried to create a {{appName}} account using this email address, but you already have one.\n\nIf it was you, simply sign in. If you forgot your password, you can reset it." },
    { key: "button", label: "Button", kind: "line", default: "Sign in" },
    { key: "footer", label: "Small print", kind: "box", optional: true, default: "If this wasn't you, you can ignore this email — your account is safe and nothing has changed." },
  ],
  vars: (d) => commonVars(prefix(d)),
  html: (t) => getAccountExistsTemplate(t),
  sample: { ...jane },
};

const deleteConfirmation: EmailDef<DeleteAccountEmailData> = {
  key: "delete_account_confirmation",
  name: "Confirm account deletion",
  group: GROUP,
  trigger: "The user asks to delete their account",
  recipient: "The user",
  required: true,
  variables: [...commonVarDefs("Jane", ", or the start of their email address"), { key: "expiryMinutes", description: "Minutes the link works", sample: "60" }],
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "Confirm deleting your {{appName}} account" },
    { key: "heading", label: "Heading", kind: "line", default: "Confirm account deletion" },
    { key: "body", label: "Text above the list", kind: "text", default: "Hi {{name}},\n\nWe received a request to permanently delete your {{appName}} account. This will:" },
    { key: "warning", label: "Text below the list", kind: "text", default: "**This cannot be undone.** Payment records may be kept where the law requires it." },
    { key: "button", label: "Button", kind: "line", default: "Yes, delete my account" },
    { key: "footer", label: "Small print", kind: "box", optional: true, default: "The link expires in {{expiryMinutes}} minutes and only works while you are signed in. If you didn't ask for this, ignore this email and consider changing your password." },
  ],
  vars: (d) => ({ ...commonVars(prefix(d)), expiryMinutes: String(d.expiryMinutes ?? 60) }),
  html: (t, d) => getDeleteAccountConfirmationTemplate(d, t),
  sample: { ...jane, confirmUrl: "https://app.example.com/delete?token=abc", expiryMinutes: 60 },
};

const accountDeleted: EmailDef<DeleteAccountEmailData> = {
  key: "account_deleted",
  name: "Account deleted",
  group: GROUP,
  trigger: "After the account has been deleted",
  recipient: "The former user",
  required: false,
  variables: commonVarDefs("Jane", ", or the start of their email address"),
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "Your {{appName}} account has been deleted" },
    { key: "heading", label: "Heading", kind: "line", default: "Your account has been deleted" },
    { key: "body", label: "Text", kind: "text", default: "Hi {{name}},\n\nYour {{appName}} account and its data have been permanently deleted, and any subscription was cancelled.\n\nIf you didn't do this, contact {{supportEmail}} right away." },
    { key: "footer", label: "Sign off", kind: "text", optional: true, default: "Thanks for having been with us.\n**{{appName}} Team**" },
  ],
  vars: (d) => commonVars(prefix(d)),
  html: (t) => getAccountDeletedTemplate(t),
  sample: { ...jane },
};

const emailChangeVerification: EmailDef<EmailChangeVerificationData> = {
  key: "email_change_verification",
  name: "Verify new email address",
  group: GROUP,
  trigger: "The user asks to change their email address",
  recipient: "The new address",
  required: true,
  variables: [
    ...commonVarDefs("Jane", ", or 'there' if we don't know it"),
    { key: "newEmail", description: "The new email address", sample: "new@example.com" },
    { key: "expiryHours", description: "Hours the link works", sample: "24" },
  ],
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "Verify Your New Email Address" },
    { key: "heading", label: "Heading", kind: "line", default: "📧 Verify Your New Email Address" },
    { key: "body", label: "Text above the button", kind: "text", default: "Hello {{name}},\n\nYou requested to change your email address on {{appName}} to **{{newEmail}}**.\n\nPlease click the button below to verify this new email address:" },
    { key: "button", label: "Button", kind: "line", default: "Verify New Email" },
    { key: "warning", label: "Notice", kind: "box", default: "**⏰ This link expires in {{expiryHours}} hours.** If you did not request this change, you can safely ignore this email. Your account email will remain unchanged." },
    { key: "linkHelp", label: "Text above the plain link", kind: "line", default: "If the button doesn't work, copy and paste this link into your browser:" },
    { key: "footer", label: "Sign off", kind: "text", optional: true, default: "Best regards,\n**The {{appName}} Team**" },
  ],
  vars: (d) => ({ ...commonVars(there(d)), newEmail: d.newEmail, expiryHours: String(d.expiryHours || 24) }),
  html: (t, d) => getEmailChangeVerificationTemplate(d, t),
  sample: { recipientEmail: "new@example.com", recipientName: "Jane", newEmail: "new@example.com", verificationUrl: "https://app.example.com/verify-email-change?token=xyz", expiryHours: 24 },
};

const emailChangeNotification: EmailDef<EmailChangeNotificationData> = {
  key: "email_change_notification",
  name: "Email change alert",
  group: GROUP,
  trigger: "The user asks to change their email address",
  recipient: "The old address",
  required: true,
  variables: [...commonVarDefs("Jane", ", or 'there' if we don't know it"), { key: "newEmail", description: "The new email address", sample: "new@example.com" }],
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "Email Change Requested" },
    { key: "heading", label: "Heading", kind: "line", default: "🔔 Email Change Requested" },
    { key: "body", label: "Text", kind: "text", default: "Hello {{name}},\n\nWe received a request to change the email address associated with your {{appName}} account to **{{newEmail}}**." },
    { key: "warning", label: "Warning box", kind: "box", default: "**⚠️ If you did not request this change**, please secure your account immediately by changing your password and contacting our support team at {{supportEmail}}." },
    { key: "footer", label: "Text below", kind: "text", optional: true, default: "A verification email has been sent to the new address. Your email will **not be changed** until the new address is verified.\n\nBest regards,\n**The {{appName}} Team**" },
  ],
  vars: (d) => ({ ...commonVars(there(d)), newEmail: d.newEmail }),
  html: (t) => getEmailChangeNotificationTemplate(t),
  sample: { ...jane, newEmail: "new@example.com" },
};

export const accountEmails: EmailDef[] = [
  otp, resetPassword, welcome, accountExists, deleteConfirmation, accountDeleted, emailChangeVerification, emailChangeNotification,
];

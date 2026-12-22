import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';
import type { BaseEmailData } from './types';

// Sent when someone tries to sign up with an email that already has a verified account.
// The sign-up page shows the same generic response either way, so this is how the real owner finds out.
export const getAccountExistsTemplate = (data: BaseEmailData): string => {
  const content = `
    <h2>Someone tried to sign up with your email</h2>
    <p>Hi ${data.recipientName || data.recipientEmail.split('@')[0]},</p>
    <p>Someone just tried to create a ${appConfig.name} account using this email address, but you already have one.</p>
    <p>If it was you, simply sign in. If you forgot your password, you can reset it.</p>
    <a href="${appConfig.url}/login" class="button">Sign in</a>
    <p style="margin-top: 20px;"><a href="${appConfig.url}/forgot-password" style="color: #3b82f6;">Reset your password</a></p>
    <p style="font-size: 12px; color: #868e96; margin-top: 30px;">
      If this wasn't you, you can ignore this email — your account is safe and nothing has changed.
    </p>
  `;
  return getBaseEmailTemplate(content);
};

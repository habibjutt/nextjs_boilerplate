import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';
import type { DeleteAccountEmailData } from './types';

export const getDeleteAccountConfirmationTemplate = (data: DeleteAccountEmailData): string =>
  getBaseEmailTemplate(`
    <h2>Confirm account deletion</h2>
    <p>Hi ${data.recipientName || data.recipientEmail.split('@')[0]},</p>
    <p>We received a request to permanently delete your ${appConfig.name} account. This will:</p>
    <ul>
      <li>delete your profile, sign-in methods, API keys and sessions,</li>
      <li>cancel any active subscription immediately,</li>
      <li>remove your contact messages and organization memberships.</li>
    </ul>
    <p><strong>This cannot be undone.</strong> Payment records may be kept where the law requires it.</p>
    <a href="${data.confirmUrl}" class="button" style="background-color:#dc2626;">Yes, delete my account</a>
    <p style="font-size: 12px; color: #868e96; margin-top: 30px;">
      The link expires in ${data.expiryMinutes ?? 60} minutes and only works while you are signed in.
      If you didn't ask for this, ignore this email and consider changing your password.
    </p>
  `);

export const getAccountDeletedTemplate = (data: DeleteAccountEmailData): string =>
  getBaseEmailTemplate(`
    <h2>Your account has been deleted</h2>
    <p>Hi ${data.recipientName || data.recipientEmail.split('@')[0]},</p>
    <p>Your ${appConfig.name} account and its data have been permanently deleted, and any subscription was cancelled.</p>
    <p>If you didn't do this, contact <a href="mailto:${appConfig.supportEmail}" style="color:#3b82f6;">${appConfig.supportEmail}</a> right away.</p>
    <p style="margin-top: 30px;">Thanks for having been with us.<br><strong>${appConfig.name} Team</strong></p>
  `);

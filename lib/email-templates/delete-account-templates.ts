import { getBaseEmailTemplate } from './base-template';
import { escapeHtml } from '@/lib/email/text';
import type { DeleteAccountEmailData } from './types';

// `t` holds the editable texts, already turned into safe HTML. The list of consequences and the link are fixed.
export const getDeleteAccountConfirmationTemplate = (data: DeleteAccountEmailData, t: Record<string, string>): string =>
  getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}
    <ul>
      <li>delete your profile, sign-in methods, API keys and sessions,</li>
      <li>cancel any active subscription immediately,</li>
      <li>remove your contact messages and organization memberships.</li>
    </ul>
    ${t.warning}
    <a href="${escapeHtml(data.confirmUrl ?? '')}" class="button" style="background-color:#dc2626;">${t.button}</a>
    ${t.footer ? `<p style="font-size: 12px; color: #868e96; margin-top: 30px;">${t.footer}</p>` : ''}
  `);

export const getAccountDeletedTemplate = (t: Record<string, string>): string =>
  getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}
    ${t.footer}
  `);

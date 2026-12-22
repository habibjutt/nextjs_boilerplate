import { getBaseEmailTemplate } from './base-template';
import { escapeHtml } from '@/lib/email/text';
import type { EmailChangeVerificationData } from './types';

// `t` holds the editable texts, already turned into safe HTML. The link and button target are fixed.
export const getEmailChangeVerificationTemplate = (data: EmailChangeVerificationData, t: Record<string, string>): string => {
  const url = escapeHtml(data.verificationUrl);

  return getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}

    <div style="text-align: center; margin: 30px 0;">
      <a href="${url}" class="button">${t.button}</a>
    </div>

    <div class="info-box">
      <p style="margin: 0;">${t.warning}</p>
    </div>

    <p style="margin-top: 20px; font-size: 13px; color: #666;">
      ${t.linkHelp}<br>
      <a href="${url}" style="color: #3b82f6; word-break: break-all;">${url}</a>
    </p>

    ${t.footer}
  `);
};

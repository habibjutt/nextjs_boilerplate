import { getBaseEmailTemplate } from './base-template';
import { escapeHtml } from '@/lib/email/text';
import type { ResetPasswordEmailData } from './types';

// `t` holds the editable texts, already turned into safe HTML. The link and button target are fixed.
export const getResetPasswordTemplate = (data: ResetPasswordEmailData, t: Record<string, string>): string => {
  const url = escapeHtml(data.resetUrl);

  return getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}

    <a href="${url}" class="button">${t.button}</a>

    <div class="info-box">
      <p style="margin: 0; color: #dc3545;">${t.warning}</p>
    </div>

    <p>${t.linkHelp}</p>
    <p style="word-break: break-all; color: #3b82f6; font-size: 14px;">
      ${url}
    </p>

    <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 15px 20px; margin: 20px 0; border-radius: 4px;">
      <p style="margin: 0; color: #856404;">${t.notice}</p>
    </div>

    ${t.footer}
  `);
};

import { getBaseEmailTemplate } from './base-template';
import { escapeHtml } from '@/lib/email/text';
import type { OTPEmailData } from './types';

// `t` holds the editable texts, already turned into safe HTML. The code box is fixed.
export const getOTPEmailTemplate = (data: OTPEmailData, t: Record<string, string>): string =>
  getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}

    <div class="otp-code">${escapeHtml(data.otp)}</div>

    <div class="info-box">
      <p style="margin: 0; color: #dc3545;">${t.warning}</p>
    </div>

    ${t.footer}
  `);

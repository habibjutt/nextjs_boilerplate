import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';
import { escapeHtml } from '@/lib/email/text';
import type { PaymentFailedEmailData } from './types';

/** "$19.00" from cents and a currency code. */
export const formatMoney = (cents: number, currency = 'usd') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);

// `t` holds the editable texts, already turned into safe HTML. The retry date sentence is fixed.
export const getPaymentFailedTemplate = (data: PaymentFailedEmailData, t: Record<string, string>): string =>
  getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}

    <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 20px; margin: 25px 0; border-radius: 8px;">
      <p style="margin: 0;">
        ${data.nextAttempt ? `We'll try again on <strong>${escapeHtml(data.nextAttempt)}</strong>. ` : ''}${t.notice}
      </p>
    </div>

    <a href="${appConfig.url}/billing" class="button">${t.button}</a>

    ${t.footer}
  `);

import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';
import { escapeHtml } from '@/lib/email/text';
import type { PaymentReceiptEmailData } from './types';

/** The id shown on the receipt: the Stripe invoice number, or the invoice id as a fallback. */
export const receiptId = (d: PaymentReceiptEmailData) => d.transactionId || d.invoiceId || '';

// `t` holds the editable texts, already turned into safe HTML. The payment table is fixed.
export const getPaymentReceiptTemplate = (data: PaymentReceiptEmailData, t: Record<string, string>): string => {
  const { amount, currency = 'EUR', paymentDate, description } = data;
  const e = (s: string | undefined) => escapeHtml(s ?? '');

  return getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}

    <div style="background-color: #d4edda; border-left: 4px solid #28a745; padding: 20px; margin: 25px 0; border-radius: 8px;">
      <h3 style="margin-top: 0; color: #155724;">${t.successTitle}</h3>
      <p style="margin: 0; font-size: 16px;">${t.successText}</p>
    </div>

    <div class="info-box">
      <div class="info-row">
        <span class="info-label">Transaction ID:</span>
        <span class="info-value" style="font-family: monospace;">${e(receiptId(data))}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Amount Paid:</span>
        <span class="info-value" style="font-size: 20px; font-weight: bold; color: #1e40af;">
          ${e(`${amount.toFixed(2)} ${currency}`)}
        </span>
      </div>
      <div class="info-row">
        <span class="info-label">Payment Date:</span>
        <span class="info-value">${e(paymentDate)}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Description:</span>
        <span class="info-value">${e(description)}</span>
      </div>
    </div>

    <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 15px 20px; margin: 20px 0; border-radius: 4px;">
      <p style="margin: 0; color: #856404;">${t.notice}</p>
    </div>

    <a href="${appConfig.url}/profile/transactions" class="button">${t.button}</a>

    ${t.footer}
  `);
};

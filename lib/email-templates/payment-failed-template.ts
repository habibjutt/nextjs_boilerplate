import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';
import type { PaymentFailedEmailData } from './types';

export const getPaymentFailedTemplate = (data: PaymentFailedEmailData): string => {
  const { recipientName, planName, amount, currency = 'usd', nextAttempt } = data;
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(amount / 100);

  const content = `
    <h2>We couldn't process your payment</h2>
    <p>Hello ${recipientName || 'there'},</p>
    <p>Your latest payment of <strong>${money}</strong>${planName ? ` for the <strong>${planName}</strong> plan` : ''} didn't go through.</p>

    <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 20px; margin: 25px 0; border-radius: 8px;">
      <p style="margin: 0;">
        ${nextAttempt ? `We'll try again on <strong>${nextAttempt}</strong>. ` : ''}To avoid losing access, please update your payment method.
      </p>
    </div>

    <a href="${appConfig.url}/billing" class="button">Update payment method</a>

    <p style="margin-top: 30px;">
      Need help? Contact <a href="mailto:${appConfig.supportEmail}" style="color: #3b82f6;">${appConfig.supportEmail}</a>.<br>
      <strong>${appConfig.name} Team</strong>
    </p>
  `;
  return getBaseEmailTemplate(content);
};

import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';
import { escapeHtml } from '@/lib/email/text';
import type { SubscriptionEmailData } from './types';

type Event = 'created' | 'cancelled' | 'trial_started' | 'trial_ending' | 'plan_changed' | 'cancellation_scheduled';

// `t` holds the editable texts, already turned into safe HTML. Boxes that show data (dates, prices, plan)
// are fixed here, so a missing value never leaves a hole in a sentence.
export const getSubscriptionEmailTemplate = (data: SubscriptionEmailData, event: Event, t: Record<string, string>): string => {
  const { planName, currentPeriodEnd, trialEnd, priceText } = data;
  const e = (s: string | undefined) => escapeHtml(s ?? '');

  const wrap = (box: string, color = '#d4edda', border = '#28a745', text = '#155724') => getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}
    <div style="background-color: ${color}; border-left: 4px solid ${border}; padding: 20px; margin: 25px 0; border-radius: 8px; color: ${text};">${box}</div>
    <a href="${appConfig.url}/billing" class="button">${t.button}</a>
    ${t.footer}
  `);

  if (event === 'trial_started') {
    return wrap(
      `<p style="margin: 0;">Trial ends: <strong>${e(trialEnd)}</strong></p>${priceText ? `<p style="margin: 5px 0 0;">After the trial you will be charged <strong>${e(priceText)}</strong> unless you cancel before then.</p>` : ''}`,
    );
  }
  if (event === 'trial_ending') {
    return wrap(
      `<p style="margin: 0;">${priceText ? `Your card will be charged <strong>${e(priceText)}</strong> when the trial ends.` : 'Your card will be charged when the trial ends.'} You can cancel any time before then and you will not be charged.</p>`,
      '#fff3cd', '#ffc107', '#856404',
    );
  }
  if (event === 'plan_changed') {
    return wrap(
      `${priceText ? `<p style="margin: 0;">Price: <strong>${e(priceText)}</strong></p>` : ''}${currentPeriodEnd ? `<p style="margin: 5px 0 0;">Current period ends: <strong>${e(currentPeriodEnd)}</strong></p>` : ''}`,
    );
  }
  if (event === 'cancellation_scheduled') {
    return wrap(`<p style="margin: 0;">${t.notice}</p>`, '#fff3cd', '#ffc107', '#856404');
  }

  if (event === 'created') {
    return getBaseEmailTemplate(`
      <h2>${t.heading}</h2>
      ${t.body}

      <div style="background-color: #d4edda; border-left: 4px solid #28a745; padding: 20px; margin: 25px 0; border-radius: 8px;">
        <h3 style="margin-top: 0; color: #155724;">${t.boxTitle}</h3>
        ${planName ? `<p style="margin: 0;">Plan: <strong>${e(planName)}</strong></p>` : ''}
        ${currentPeriodEnd ? `<p style="margin: 5px 0 0;">Next billing date: <strong>${e(currentPeriodEnd)}</strong></p>` : ''}
      </div>

      <a href="${appConfig.url}/billing" class="button">${t.button}</a>

      ${t.footer}
    `);
  }

  return getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}

    <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 20px; margin: 25px 0; border-radius: 8px;">
      <h3 style="margin-top: 0; color: #856404;">${t.boxTitle}</h3>
      <p style="margin: 0;">${t.boxText}</p>
    </div>

    <a href="${appConfig.url}/billing" class="button">${t.button}</a>

    ${t.footer}
  `);
};

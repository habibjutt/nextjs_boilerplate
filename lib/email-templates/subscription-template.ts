import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';
import type { SubscriptionEmailData } from './types';

export const getSubscriptionEmailTemplate = (
  data: SubscriptionEmailData,
  event: 'created' | 'cancelled' | 'trial_started' | 'trial_ending' | 'plan_changed' | 'cancellation_scheduled'
): string => {
  const { recipientName, planName, currentPeriodEnd, trialEnd, trialDays, priceText, previousPlanName, endDate } = data;
  const companyName = appConfig.name;


  const wrap = (title: string, intro: string, box: string, button: string, color = '#d4edda', border = '#28a745', text = '#155724') => getBaseEmailTemplate(`
    <h2>${title}</h2>
    <p>Hello ${recipientName || 'there'},</p>
    <p>${intro}</p>
    <div style="background-color: ${color}; border-left: 4px solid ${border}; padding: 20px; margin: 25px 0; border-radius: 8px; color: ${text};">${box}</div>
    <a href="${appConfig.url}/billing" class="button">${button}</a>
    <p style="margin-top: 30px;">Questions? Contact <a href="mailto:${appConfig.supportEmail}" style="color: #3b82f6;">${appConfig.supportEmail}</a>.<br><strong>${companyName} Team</strong></p>
  `);

  if (event === 'trial_started') {
    return wrap(
      'Your free trial has started',
      `Welcome! Your ${trialDays ? trialDays + ' day ' : ''}free trial${planName ? ` of <strong>${planName}</strong>` : ''} is now active.`,
      `<p style="margin: 0;">Trial ends: <strong>${trialEnd ?? ''}</strong></p>${priceText ? `<p style="margin: 5px 0 0;">After the trial you will be charged <strong>${priceText}</strong> unless you cancel before then.</p>` : ''}`,
      'Manage subscription',
    );
  }
  if (event === 'trial_ending') {
    return wrap(
      'Your trial ends soon',
      `Your free trial${planName ? ` of <strong>${planName}</strong>` : ''} ends on <strong>${trialEnd ?? 'soon'}</strong>.`,
      `<p style="margin: 0;">${priceText ? `Your card will be charged <strong>${priceText}</strong> when the trial ends.` : 'Your card will be charged when the trial ends.'} You can cancel any time before then and you will not be charged.</p>`,
      'Manage subscription',
      '#fff3cd', '#ffc107', '#856404',
    );
  }
  if (event === 'plan_changed') {
    return wrap(
      'Your plan has changed',
      `Your subscription is now on <strong>${planName ?? 'a new plan'}</strong>${previousPlanName ? ` (was ${previousPlanName})` : ''}.`,
      `${priceText ? `<p style="margin: 0;">Price: <strong>${priceText}</strong></p>` : ''}${currentPeriodEnd ? `<p style="margin: 5px 0 0;">Current period ends: <strong>${currentPeriodEnd}</strong></p>` : ''}`,
      'View subscription',
    );
  }
  if (event === 'cancellation_scheduled') {
    return wrap(
      'Your subscription will end',
      `We have received your cancellation${planName ? ` of <strong>${planName}</strong>` : ''}. You keep full access until <strong>${endDate ?? 'the end of your billing period'}</strong> and you will not be charged again.`,
      `<p style="margin: 0;">Changed your mind? You can resume your subscription any time before it ends.</p>`,
      'Resume subscription',
      '#fff3cd', '#ffc107', '#856404',
    );
  }

  if (event === 'created') {
    const content = `
      <h2>\uD83C\uDF89 Subscription Confirmed!</h2>
      <p>Hello ${recipientName || 'there'},</p>
      <p>Thank you for subscribing! Your subscription is now active and you have full access to all features.</p>
      
      <div style="background-color: #d4edda; border-left: 4px solid #28a745; padding: 20px; margin: 25px 0; border-radius: 8px;">
        <h3 style="margin-top: 0; color: #155724;">\u2713 Subscription Active</h3>
        ${planName ? `<p style="margin: 0;">Plan: <strong>${planName}</strong></p>` : ''}
        ${currentPeriodEnd ? `<p style="margin: 5px 0 0;">Next billing date: <strong>${currentPeriodEnd}</strong></p>` : ''}
      </div>

      <a href="${appConfig.url}/billing" class="button">View Subscription</a>

      <p style="margin-top: 30px;">
        Thank you for choosing ${companyName}!<br>
        <strong>${companyName} Team</strong>
      </p>
    `;
    return getBaseEmailTemplate(content);
  }

  const content = `
    <h2>Subscription Cancelled</h2>
    <p>Hello ${recipientName || 'there'},</p>
    <p>Your subscription has been cancelled. You will continue to have access until the end of your current billing period.</p>
    
    <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 20px; margin: 25px 0; border-radius: 8px;">
      <h3 style="margin-top: 0; color: #856404;">Subscription Ended</h3>
      <p style="margin: 0;">We're sorry to see you go. If you change your mind, you can resubscribe at any time.</p>
    </div>

    <a href="${appConfig.url}/billing" class="button">Resubscribe</a>

    <p style="margin-top: 30px;">
      If you have any questions, please contact our support team.<br>
      <strong>${companyName} Team</strong>
    </p>
  `;
  return getBaseEmailTemplate(content);
};

import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';
import { escapeHtml } from '@/lib/email/text';
import type { ContactFormEmailData } from './types';

// `t` holds the editable texts, already turned into safe HTML. The visitor's details are fixed and escaped.
export const getContactFormTemplate = (data: ContactFormEmailData, t: Record<string, string>): string => {
  const { fullName, email, phoneNumber, message } = data;
  const mail = escapeHtml(email);

  return getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}
    
    <div class="info-box">
      <div class="info-row">
        <span class="info-label">Name:</span>
        <span class="info-value">${escapeHtml(fullName)}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Email:</span>
        <span class="info-value">
          <a href="mailto:${mail}" style="color: #3b82f6; text-decoration: none;">${mail}</a>
        </span>
      </div>
      ${phoneNumber ? `
      <div class="info-row">
        <span class="info-label">Phone:</span>
        <span class="info-value">${escapeHtml(phoneNumber)}</span>
      </div>
      ` : ''}
    </div>

    <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
      <h3 style="margin-top: 0; color: #495057;">Message:</h3>
      <p style="white-space: pre-wrap; margin: 0;">${escapeHtml(message)}</p>
    </div>

    <p style="margin-top: 25px;">
      <strong>Recommended Actions:</strong>
    </p>
    <ul style="line-height: 1.8;">
      <li>Reply to this inquiry within 24 hours</li>
      <li>Use the email address provided above to respond</li>
      <li>Log this inquiry in your CRM system</li>
    </ul>

    <a href="mailto:${mail}?subject=Re: Your inquiry on ${appConfig.name}" class="button">${t.button}</a>
    ${t.footer ? `<p style="margin-top: 30px; color: #6c757d; font-size: 14px;">${t.footer}</p>` : ''}
  `);
};

import { getBaseEmailTemplate } from './base-template';
import { appConfig } from '@/lib/config';

// Sent when someone tries to sign up with an email that already has a verified account.
// The sign-up page shows the same generic response either way, so this is how the real owner finds out.
// `t` holds the editable texts, already turned into safe HTML. The links are fixed.
export const getAccountExistsTemplate = (t: Record<string, string>): string =>
  getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}
    <a href="${appConfig.url}/login" class="button">${t.button}</a>
    <p style="margin-top: 20px;"><a href="${appConfig.url}/forgot-password" style="color: #3b82f6;">Reset your password</a></p>
    ${t.footer ? `<p style="font-size: 12px; color: #868e96; margin-top: 30px;">${t.footer}</p>` : ''}
  `);

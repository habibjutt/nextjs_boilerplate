import { getBaseEmailTemplate } from './base-template';

// `t` holds the editable texts, already turned into safe HTML.
export const getEmailChangeNotificationTemplate = (t: Record<string, string>): string =>
  getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}

    <div style="background-color: #fef3c7; padding: 15px 20px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #f59e0b;">
      <p style="margin: 0;">${t.warning}</p>
    </div>

    ${t.footer}
  `);

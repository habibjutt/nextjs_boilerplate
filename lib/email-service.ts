import { sendMail } from './email-provider';
import { getRow } from './email/store';
import { getEmailDef } from './email/registry';
import { renderEmail } from './email/render';
import { auditLogger, AuditEventType } from './security/audit-logger';
import type { SendEmailRequest } from './email-templates/types';

// The one place every email goes through: finds the email in the registry, honors the admin's
// on/off switch and edits, then hands the result to the transport.
// `deps` lets tests swap the transport and the store.
export class EmailService {
  constructor(private deps: { send?: typeof sendMail; getRow?: typeof getRow } = {}) {}

  async sendEmail(request: SendEmailRequest): Promise<void> {
    const { type, data, recipients, replyTo } = request;

    const def = getEmailDef(type);
    if (!def) throw new Error(`Unknown email type: ${type}`);

    const row = await (this.deps.getRow ?? getRow)(type);
    // Required emails (login codes, security links) ignore the switch, even if a row says off.
    if (!def.required && !row.enabled) {
      auditLogger.log({
        eventType: AuditEventType.EMAIL_SKIPPED_DISABLED,
        status: 'warning',
        message: `Email "${type}" is switched off, nothing was sent`,
        resourceType: 'email',
        resourceId: type,
      });
      return;
    }

    const { subject, html } = renderEmail(type, data, row.overrides);
    await (this.deps.send ?? sendMail)({
      to: recipients?.[0] || (data as { recipientEmail: string }).recipientEmail,
      subject,
      html,
      replyTo,
    });
  }
}

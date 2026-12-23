import { sendMail } from './email-provider';
import { getRow } from './email/store';
import { getEmailDef } from './email/registry';
import { renderEmail } from './email/render';
import { auditLogger, AuditEventType } from './security/audit-logger';
import { unsubscribeUrl } from './email/unsubscribe';
import { prisma } from './prisma';
import type { SendEmailRequest } from './email-templates/types';

const findUserByEmail = async (email: string) =>
  prisma.user.findUnique({ where: { email }, select: { id: true, marketingEmails: true } });

// The one place every email goes through: finds the email in the registry, honors the admin's
// on/off switch and edits, then hands the result to the transport.
// `deps` lets tests swap the transport and the store.
export class EmailService {
  constructor(private deps: { send?: typeof sendMail; getRow?: typeof getRow; findUser?: typeof findUserByEmail } = {}) {}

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

    const to = recipients?.[0] || (data as { recipientEmail: string }).recipientEmail;
    const { subject, html } = renderEmail(type, data, row.overrides);
    let headers: Record<string, string> | undefined;
    let body = html;

    if (def.marketing) {
      // Marketing only goes to known users who have not opted out; each one carries an unsubscribe link.
      const user = await (this.deps.findUser ?? findUserByEmail)(to);
      if (!user || !user.marketingEmails) {
        auditLogger.log({
          eventType: AuditEventType.EMAIL_SKIPPED_UNSUBSCRIBED,
          status: 'warning',
          message: `Marketing email "${type}" not sent: ${user ? 'user unsubscribed' : 'no user with that address'}`,
          resourceType: 'email',
          resourceId: type,
        });
        return;
      }
      const link = unsubscribeUrl(user.id);
      const footer = `<p style="text-align:center;font-size:12px;color:#868e96;margin:16px 0;">You get this email because you have an account. <a href="${link}" style="color:#868e96;">Unsubscribe</a></p>`;
      body = html.includes('</body>') ? html.replace('</body>', `${footer}</body>`) : html + footer;
      // One-click unsubscribe (RFC 8058), required by Gmail and Yahoo for bulk senders.
      headers = { 'List-Unsubscribe': `<${link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
    }

    await (this.deps.send ?? sendMail)({ to, subject, html: body, replyTo, ...(headers ? { headers } : {}) });
  }
}

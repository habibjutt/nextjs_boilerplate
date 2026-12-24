import { getBaseEmailTemplate } from './base-template';
import { escapeHtml } from '@/lib/email/text';
import type { OrganizationInvitationEmailData } from './types';

// `t` holds the editable texts, already turned into safe HTML. The link is fixed.
export const getOrganizationInvitationTemplate = (data: OrganizationInvitationEmailData, t: Record<string, string>): string => {
  const url = escapeHtml(data.inviteUrl ?? '');
  return getBaseEmailTemplate(`
    <h2>${t.heading}</h2>
    ${t.body}
    <a href="${url}" class="button">${t.button}</a>
    <p>${t.linkHelp}<br><a href="${url}" style="word-break: break-all;">${url}</a></p>
    ${t.footer ? `<p style="font-size: 12px; color: #868e96; margin-top: 30px;">${t.footer}</p>` : ''}
  `);
};

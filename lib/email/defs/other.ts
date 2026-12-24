import { getContactFormTemplate } from "@/lib/email-templates/contact-form-template";
import { getOrganizationInvitationTemplate } from "@/lib/email-templates/organization-invitation-template";
import type { ContactFormEmailData, OrganizationInvitationEmailData } from "@/lib/email-templates/types";
import type { EmailDef } from "../types";
import { commonVars, commonVarDefs } from "./common";

const contactForm: EmailDef<ContactFormEmailData> = {
  key: "contact_form",
  name: "Contact form message",
  group: "Other",
  trigger: "Someone submits the contact form",
  recipient: "The support address (Settings > email)",
  required: false,
  variables: [...commonVarDefs("Sam Visitor", " of the visitor who wrote"), { key: "senderEmail", description: "The visitor's email address", sample: "sam@example.com" }],
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "New Contact Form Inquiry from {{name}} — {{appName}}" },
    { key: "heading", label: "Heading", kind: "line", default: "📧 New Contact Form Inquiry" },
    { key: "body", label: "Text above the details", kind: "text", default: "You have received a new message from the contact form on {{appName}}" },
    { key: "button", label: "Reply button", kind: "line", default: "Reply to Customer" },
    { key: "footer", label: "Small print", kind: "box", optional: true, default: "This is an automated notification from your website contact form." },
  ],
  vars: (d) => ({ ...commonVars(d.fullName), senderEmail: d.email }),
  html: (t, d) => getContactFormTemplate(d, t),
  sample: { fullName: "Sam Visitor", email: "sam@example.com", phoneNumber: "+1 555 0100", message: "Hello, I have a question." },
};

const organizationInvitation: EmailDef<OrganizationInvitationEmailData> = {
  key: "organization_invitation",
  name: "Organization invitation",
  group: "Other",
  trigger: "An organization owner invites someone",
  recipient: "The invited address, with or without an account",
  required: true, // the link in this email is the only way in for someone without an account
  variables: [
    ...commonVarDefs("there", ", or 'there' if we don't know it"),
    { key: "inviterName", description: "Who sent the invitation", sample: "Jane" },
    { key: "organizationName", description: "The organization's name", sample: "Acme Inc." },
    { key: "role", description: "editor or viewer", sample: "editor" },
    { key: "expiryDays", description: "Days the link works", sample: "7" },
  ],
  parts: [
    { key: "subject", label: "Subject", kind: "line", default: "{{inviterName}} invited you to {{organizationName}} on {{appName}}" },
    { key: "heading", label: "Heading", kind: "line", default: "Join {{organizationName}}" },
    { key: "body", label: "Text above the button", kind: "text", default: "Hello {{name}},\n\n{{inviterName}} invited you to join **{{organizationName}}** on {{appName}} as **{{role}}**.\n\nSign in with this email address, or create an account with it, to accept. If you already have an account, your profile and subscription stay as they are." },
    { key: "button", label: "Button", kind: "line", default: "View invitation" },
    { key: "linkHelp", label: "Text above the plain link", kind: "line", default: "If the button doesn't work, copy and paste this link into your browser:" },
    { key: "footer", label: "Small print", kind: "box", optional: true, default: "The link expires in {{expiryDays}} days. If you don't know {{inviterName}}, ignore this email and nothing happens." },
  ],
  vars: (d) => ({ ...commonVars(d.recipientName || "there"), inviterName: d.inviterName, organizationName: d.organizationName, role: d.role, expiryDays: String(d.expiryDays) }),
  html: (t, d) => getOrganizationInvitationTemplate(d, t),
  sample: { recipientEmail: "sam@example.com", inviterName: "Jane", organizationName: "Acme Inc.", role: "editor", inviteUrl: "https://app.example.com/organizations/invite/tok123", expiryDays: 7 },
};

export const otherEmails: EmailDef[] = [contactForm, organizationInvitation];

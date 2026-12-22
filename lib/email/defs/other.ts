import { getContactFormTemplate } from "@/lib/email-templates/contact-form-template";
import type { ContactFormEmailData } from "@/lib/email-templates/types";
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

export const otherEmails: EmailDef[] = [contactForm];

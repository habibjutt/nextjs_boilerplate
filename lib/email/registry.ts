import type { EmailDef } from "./types";
import { accountEmails } from "./defs/account";
import { billingEmails } from "./defs/billing";
import { otherEmails } from "./defs/other";

/** Every email the app can send, in the order the admin list shows them. */
export const EMAILS: EmailDef[] = [...accountEmails, ...billingEmails, ...otherEmails];

export const getEmailDef = (key: string): EmailDef | undefined => EMAILS.find((e) => e.key === key);

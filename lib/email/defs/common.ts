import { appConfig } from "@/lib/config";
import type { VarDef } from "../types";

/** The values every email has. `name` is the greeting name; its fallback differs per email. */
export const commonVars = (name: string) => ({
  name,
  appName: appConfig.name,
  appUrl: appConfig.url,
  supportEmail: appConfig.supportEmail,
});

/** The matching list for the admin screen. `sampleName` is what the preview shows. */
export const commonVarDefs = (sampleName: string, nameNote: string): VarDef[] => [
  { key: "name", description: `The person's name${nameNote}`, sample: sampleName },
  { key: "appName", description: "Your app name", sample: appConfig.name },
  { key: "appUrl", description: "Your app address", sample: appConfig.url },
  { key: "supportEmail", description: "Your support email address (a link in paragraphs)", sample: appConfig.supportEmail },
];

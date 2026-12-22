/** What the editor's Save sends. The switch goes along only when the admin changed it, so an old page cannot flip it back. */
export function savePayload(email: { required: boolean; enabled: boolean }, enabled: boolean, overrides: Record<string, string>) {
  return { ...(!email.required && enabled !== email.enabled && { enabled }), overrides };
}

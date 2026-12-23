// Runs once when the server starts. A bad or missing required variable stops the app here with a clear message.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { parseEnv } = await import("./lib/env");
  parseEnv();
}

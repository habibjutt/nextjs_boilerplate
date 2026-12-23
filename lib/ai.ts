import { generateText } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";

// One env var picks provider and model: AI_MODEL="<provider>/<model>"
//   AI_MODEL="anthropic/claude-sonnet-5-5"  -> needs ANTHROPIC_API_KEY
//   AI_MODEL="openai/gpt-5.5"               -> needs OPENAI_API_KEY
// To add a provider: install its @ai-sdk package and add one line to PROVIDERS.
// Server only. Never import this from a client component.

const PROVIDERS = {
  anthropic: { key: "ANTHROPIC_API_KEY", model: (id: string) => anthropic(id) },
  openai: { key: "OPENAI_API_KEY", model: (id: string) => openai(id) },
};

export type AiProviderName = keyof typeof PROVIDERS;

export function parseAiModel(value = process.env.AI_MODEL): { provider: AiProviderName; model: string } {
  const [provider, ...rest] = (value ?? "").trim().split("/");
  const model = rest.join("/");
  if (!provider || !model) {
    throw new Error('AI is not configured: set AI_MODEL to "<provider>/<model>", for example "openai/gpt-5.5"');
  }
  if (!(provider in PROVIDERS)) {
    throw new Error(`Unknown AI provider "${provider}" in AI_MODEL. Use: ${Object.keys(PROVIDERS).join(", ")}`);
  }
  return { provider: provider as AiProviderName, model };
}

export function getAiModel() {
  const { provider, model } = parseAiModel();
  const { key, model: create } = PROVIDERS[provider];
  if (!process.env[key]) throw new Error(`${key} is not set (AI_MODEL uses ${provider})`);
  return create(model);
}

export async function generate(prompt: string, system?: string): Promise<string> {
  const { text } = await generateText({ model: getAiModel(), prompt, system });
  return text;
}

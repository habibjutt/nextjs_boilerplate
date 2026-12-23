import { test } from "node:test";
import assert from "node:assert/strict";
import { getAiModel, parseAiModel } from "./ai";

test("reads provider and model from AI_MODEL", () => {
  assert.deepEqual(parseAiModel("openai/gpt-5.5"), { provider: "openai", model: "gpt-5.5" });
  assert.deepEqual(parseAiModel(" anthropic/claude-sonnet-5-5 "), { provider: "anthropic", model: "claude-sonnet-5-5" });
});

test("keeps slashes that belong to the model name", () => {
  assert.equal(parseAiModel("openai/ft:gpt/custom").model, "ft:gpt/custom");
});

test("says AI is not configured when AI_MODEL is empty or has no model", () => {
  assert.throws(() => parseAiModel(""), /not configured/);
  assert.throws(() => parseAiModel(undefined), /not configured/);
  assert.throws(() => parseAiModel("openai"), /not configured/);
  assert.throws(() => parseAiModel("openai/"), /not configured/);
});

test("refuses an unknown provider", () => {
  assert.throws(() => parseAiModel("mistral/large"), /Unknown AI provider "mistral"/);
});

test("names the missing key, and builds the model for each provider when the key is set", () => {
  const saved = { m: process.env.AI_MODEL, o: process.env.OPENAI_API_KEY, a: process.env.ANTHROPIC_API_KEY };
  try {
    process.env.AI_MODEL = "openai/gpt-5.5";
    delete process.env.OPENAI_API_KEY;
    assert.throws(() => getAiModel(), /OPENAI_API_KEY is not set/);

    process.env.OPENAI_API_KEY = "sk-test";
    assert.equal((getAiModel() as { modelId: string }).modelId, "gpt-5.5");

    process.env.AI_MODEL = "anthropic/claude-sonnet-5-5";
    process.env.ANTHROPIC_API_KEY = "sk-ant-test";
    assert.equal((getAiModel() as { modelId: string }).modelId, "claude-sonnet-5-5");
  } finally {
    for (const [k, v] of [["AI_MODEL", saved.m], ["OPENAI_API_KEY", saved.o], ["ANTHROPIC_API_KEY", saved.a]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

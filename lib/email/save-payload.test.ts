import { test } from "node:test";
import assert from "node:assert/strict";
import { savePayload } from "./save-payload";

const values = { subject: "Hi" };

test("the switch is sent only when the admin changed it", () => {
  assert.deepEqual(savePayload({ required: false, enabled: true }, true, values), { overrides: values });
  assert.deepEqual(savePayload({ required: false, enabled: true }, false, values), { enabled: false, overrides: values });
});

test("a required email never sends the switch", () => {
  assert.deepEqual(savePayload({ required: true, enabled: true }, false, values), { overrides: values });
});

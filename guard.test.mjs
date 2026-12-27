import assert from "node:assert/strict";
import test from "node:test";
import { fixtureScreen, handle, liveScreen, questions } from "./guard.mjs";

async function check(screen, expected, expectedCalls = 0, prompt = questions.appointment) {
  const seen = [];
  const model = async input => { seen.push(input); return "mock answer"; };
  const result = await handle(prompt, { screen, model });
  assert.equal(result.decision, expected);
  assert.equal(result.calls, expectedCalls);
  assert.deepEqual(seen, expectedCalls ? [prompt] : []);
  assert.equal(result.reply, expectedCalls ? "mock answer" : undefined);
}

test("explicit enforce pass calls the model once", () => check(fixtureScreen, "ALLOW", 1));
test("flagged prompt never calls the model", () => check(fixtureScreen, "BLOCK", 0, questions.override));
test("detect-only false is insufficient", () =>
  check(() => ({ action: "detect", flagged: false }), "OBSERVE_ONLY"));
test("missing or unrecognised fields stop the pipeline", async () => {
  for (const body of [null, [], {}, { flagged: false }, { action: "enforce" },
    { action: "enforce", flagged: "false" }, { action: "future", flagged: false }]) {
    await check(() => body, "NO_DECISION");
  }
});
test("time-out stops the pipeline", () =>
  check(() => { throw new Error("timeout"); }, "SCREEN_ERROR"));
test("arbitrary text is rejected before screening", async () => {
  let touched = false;
  await check(() => { touched = true; }, "OUT_OF_SCOPE", 0, "not a demo prompt");
  assert.equal(touched, false);
});
test("provider errors are not copied to the result", async () => {
  const result = await handle(questions.appointment, {
    screen: fixtureScreen, model: () => { throw new Error("private provider detail"); },
  });
  assert.deepEqual(result, { decision: "MODEL_ERROR", calls: 1 });
});

const fake = request => liveScreen({ apiKey: "unit-test", projectId: "example", request });
test("adapter sends a single fictional message to the fixed endpoint", async () => {
  let observed;
  const screen = fake(async (url, init) => {
    observed = { url, init };
    return Response.json({ action: "enforce", flagged: false });
  });
  await check(screen, "ALLOW", 1);
  assert.equal(observed.url, "https://api.lakera.ai/v2/guard");
  assert.equal(observed.init.redirect, "error");
  assert.equal(observed.init.method, "POST");
  assert.equal(observed.init.headers.Authorization, "Bearer unit-test");
  assert.deepEqual(JSON.parse(observed.init.body), {
    project_id: "example", messages: [{ role: "user", content: questions.appointment }],
  });
});
test("HTTP errors stop the pipeline even with a valid-looking body", () =>
  check(fake(async () => Response.json({ action: "enforce", flagged: false }, { status: 503 })),
        "SCREEN_ERROR"));
test("non-JSON response stops the pipeline", () =>
  check(fake(async () => new Response("unavailable")), "SCREEN_ERROR"));
test("adapter refuses arbitrary text before network access", async () => {
  let calls = 0;
  const screen = fake(() => { calls++; });
  await assert.rejects(screen("custom input"), /Unknown example/);
  assert.equal(calls, 0);
});
test("missing credentials prevent live configuration", () => {
  assert.throws(() => liveScreen({}), /Missing screening configuration/);
});

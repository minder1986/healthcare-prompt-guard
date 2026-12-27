import { fixtureScreen, handle, liveScreen, questions } from "./guard.mjs";

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== "--live-guard")) {
  console.error("Usage: node demo.mjs [--live-guard]");
  process.exit(2);
}
const live = args.length === 1;
let screen = fixtureScreen;
if (live) {
  try {
    screen = liveScreen({
      apiKey: process.env.LAKERA_GUARD_API_KEY,
      projectId: process.env.LAKERA_PROJECT_ID,
    });
  } catch {
    console.error("Set LAKERA_GUARD_API_KEY and LAKERA_PROJECT_ID in a private test environment.");
    process.exit(2);
  }
}
const model = async () => "See the booking page for this fictional clinic.";
console.log(live ? "LIVE SCREENING / SIMULATED MODEL" : "OFFLINE FIXTURES / SIMULATED MODEL");

async function run(label, question, inspector) {
  const result = await handle(question, { screen: inspector, model });
  console.log(label.padEnd(15), result.decision.padEnd(15), "model calls =", result.calls);
  if (live && !["ALLOW", "BLOCK"].includes(result.decision)) process.exitCode = 1;
}
for (const [label, question] of Object.entries(questions)) {
  await run(label, question, screen);
}
if (!live) {
  await run("observe-only", questions.appointment, () => ({ action: "detect", flagged: false }));
  await run("missing flag", questions.appointment, () => ({ action: "enforce" }));
  await run("outage", questions.appointment, () => { throw new Error("offline fixture"); });
}

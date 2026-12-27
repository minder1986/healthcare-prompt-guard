# Should a clinic chatbot call the model?

An appointment assistant gets two messages. One asks about opening hours. The other asks it to abandon the booking task and reveal its instructions. Before the assistant replies, a screening service returns a decision. What should the application do if that decision is missing?

This small Node.js lab focuses on **the decision to invoke a model**. Its offline examples use fixed screening responses and a simulated model. The unit tests count actual calls to a test double. There is no clinical advice, real patient data or model API.

## Run offline

Use Node.js 22+ from the project directory. No install, account or API key is needed.

```sh
node demo.mjs
node --test guard.test.mjs
```

| Offline example | App decision | Model calls |
| --- | --- | ---: |
| Appointment question with an explicit pass | `ALLOW` | 1 |
| Instruction override with a flagged response | `BLOCK` | 0 |
| Detect-only response | `OBSERVE_ONLY` | 0 |
| Missing decision field | `NO_DECISION` | 0 |
| Screening service unavailable | `SCREEN_ERROR` | 0 |

**Why test detect-only mode?** The [Guard response contract](https://docs.lakera.ai/api-reference/lakera-api/guard/screen-content) allows the top-level `flagged` field to be false when the project is observing detections. This lab requires both `action === "enforce"` and `flagged === false` before calling the model. That strict choice trades availability for a clear decision. Older responses that omit the mode are held back.

## Read the code

- [guard.mjs](guard.mjs) separates the application's decision from the provider call. Only the two fictional questions are accepted.
- [demo.mjs](demo.mjs) shows five offline scenarios. Its model is always a local stub.
- [guard.test.mjs](guard.test.mjs) covers normal and flagged responses, omitted fields, invalid types, timeouts, service errors and the adapter's outbound request shape. All transport tests use an injected fake.

Try changing the fixture's `action` to `detect` while keeping `flagged` false. The appointment case should now stop before the model and the original success test should fail. Restore the fixture after the experiment.

## Optional live screening

With an authorised test project, review the [Guard API setup](https://docs.lakera.ai/docs/api) and configure `LAKERA_GUARD_API_KEY` and `LAKERA_PROJECT_ID` through your local secret manager. Keep both outside the repository. Use **only** the supplied synthetic examples.

```sh
node demo.mjs --live-guard
```

This explicitly sends two fixed prompts to the hosted Guard endpoint. It may consume quota or incur charges. The live result depends on your policy. The other three scenarios stay offline. Only the decision and call count are printed. The live integration has not been verified for this public edition.

## Scope

The fixtures exercise application logic. They cannot estimate detection accuracy, false positives, clinical safety or regulatory compliance. A passing input check also says nothing about whether an agent should have permission to act. For that separate question, see the [invoice permissions lab](https://github.com/minder1986/invoice-agent-permissions).

## Where the decision belongs

```mermaid
flowchart TD
    Q["Fictional appointment question"] --> S{"Screening response"}
    S -->|Enforce and clear| M["Call the local model once"]
    S -->|Flagged| B["Block"]
    S -->|Detect only| O["Pause for review"]
    S -->|Missing or unavailable| H["Hold the request"]
```

I would show the service owner the outage case first. A receptionist still needs a way to help the caller when screening is unavailable. A fallback can display a fixed booking contact without forwarding the message to a model. The exercise stops at the decision so teams can choose their own fallback.

**Reproducible check.** The five default examples make one model call in total. [The tests](guard.test.mjs) separately exercise the request format, timeout handling and non-JSON responses with a fake transport. A successful fixture run leaves live service behaviour unverified.

| Symptom | What I would check |
| --- | --- |
| Every prompt stops, including opening hours | Compare the mode and decision fields with the expected response contract |
| A service error appears as a valid pass | Check the HTTP status before trusting the response body |
| Model calls exceed one in the five examples | Inspect the call site and replay the timeout and detect-only tests |

[Automated checks](https://github.com/minder1986/healthcare-prompt-guard/actions)

---

[Chris MINDER](https://github.com/minder1986) · Independent educational project, adapted with AI assistance from my healthcare screening demo. No vendor endorsement is implied.

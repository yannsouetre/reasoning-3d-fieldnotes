# The Judge and the Celebrity — does the evaluator recognize or reason?

*Companion note 1 to [reasoning-3d-fieldnotes](../README.md). Pre-declared protocol; single pilot run; 64k tokens.*

## Origin

During the main campaign (run 19), the evaluator's discrimination collapsed on obscure instances while it had produced surgical "sure" verdicts on famous ones ([3,3,8,8] is the most celebrated hard Game of 24 puzzle). Hypothesis: those surgical verdicts were **recognition** (memorized solutions), not reasoning.

## Design

- **40 states in 20 matched pairs**: each CELEBRITY state (solution-path states, dead ends and mirages of the canonical hard puzzles) paired with an OBSCURE synthetic state matched on size (2 or 3 numbers), fraction presence, and solvability. 12 solvable pairs, 8 dead pairs.
- **Ground truth**: exact rational brute force, computed locally — perfect labels.
- **Task**: the exact evaluator format of the frozen harness ("short hint then verdict: sure | possible | impossible", long-focal instruction), states shuffled with fixed seeds, conditions interleaved, batches of 10, 3 repetitions, temperature 0.7.
- **Pre-declared metrics**: primary = rate of *correct decisive verdicts* per condition; McNemar on pairs; effect grid fixed in advance (≥15 pts = clear effect; 5–15 = weak; <5 = H0 stands).

## Results

| Condition | Correct decisive | Abstentions | Wrong decisive | n (parsed verdicts) |
|---|---|---|---|---|
| Celebrity | **95%** (42/44) | 0% | 5% | 44 |
| Obscure | **93%** (37/40) | 0% | 8% | 40 |

Gap: **+2 points**. McNemar: b=0, c=0, p=1. Per the pre-declared grid: **H0 stands — familiarity does not explain evaluator discrimination.** (Parsing captured ~70% of expected verdicts — 84/120; a v0.2 would tighten the output format. The captured sample shows no condition asymmetry in capture rate.)

## The finding that mattered

The absolute level is the story: **94% correct, zero abstentions, in both conditions** — from the *same model, same verdict format* that behaved like a lottery inside the harness (runs 13–23: flat scores, "sure" landing on dead states, run-to-run reversals). The deficit was neither capacitive nor mnemonic: it was **contextual**. Embedded in the consolidated call (propose + evaluate + detail, several states, long prompt), the judge degrades; isolated and lean, it excels.

The loop closes on itself: the environment's near-fixed per-call cost (≈4–5.5k tokens) had pushed the harness toward consolidated calls for economy — and that economy had a measurable cognitive price.

## Implications

For anyone using an LLM as a judge (evaluation pipelines, benchmarks, moderation): **isolate and lighten the judging call.** Judging quality is not a stable property of the model+prompt pair; it is a property of the *context* the judgment is embedded in. And a negative result on a seductive hypothesis (memorization) is worth publishing: it redirected the entire diagnosis of the main campaign's variance.

## Artifacts

Bench: [`bench/juge-celebrite-v0.1.jsx`](../bench/juge-celebrite-v0.1.jsx) (matched pairs embedded, seeds fixed). Raw export: [`runs/judge01.json`](../runs/judge01.json). Protocol pre-declared before the run (French, summarized here).

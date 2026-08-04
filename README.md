# From 3D Engines to Reasoning Search: Field Notes from an Instrumented Exploration

*A solo, small-scale, fully-traced study — including everything that failed.*

**Yann Souetre — August 2026.** Code: MIT. Documents and notes: CC-BY 4.0.

> This is a one-shot field report. I'll read and answer issues with interest, but no roadmap or release cadence is maintained — the exploration continues privately, at its own pace.

---

## TL;DR

- **Hypothesis**: operators from 3D engines (LOD, occlusion, raycasting, path tracing…) transposed to LLM reasoning search. Guiding principle: *import the operators, not the three dimensions.*
- **Apparatus**: a 21-mechanism correspondence taxonomy → an artisanal harness (a claude.ai artifact calling claude-sonnet-4-6) → 26 fully-exported runs, ≈6.9M tokens end to end, over three weeks.
- **Capability result**: on hard Game of 24 instances, from 0% (naive regime, 9 runs) to a lottery-like 20–45% per attempt under the final regime; on 3 sanctuary instances never used for tuning: 2/9 attempts solved, 2/3 instances at pass@3, by two *complementary* strategies with disjoint profiles. **No general uplift is claimed.**
- **Knowledge results**: a cleanly demonstrated Goodhart effect of declarative prompt constraints; an apparent "prior hole" later unmasked as an instrument artifact (the 7th of the campaign — two independent parsers fabricated the same hole); a strong context effect on the evaluator (94% accurate in isolation, a lottery when embedded); measured complementarity of search philosophies.
- **Verdict on the analogy**: 3D worked as a **generator of diagnostic heuristics** (denoising, bidirectional junction, adaptive LOD each entered on a diagnosis and paid off), not as a raw capability lever. The ceiling is prompt-only access.
- **The thesis, replicated three times**: what looked like model defects were, again and again, defects of the instrument or the context. **Your harness is the first suspect.**

Companion studies: [The Judge and the Celebrity](notes/judge-and-familiarity.md) · [The Prior-Hole Atlas](notes/prior-hole-atlas.md)

*Note: the run traces and two companion documents in `docs/` are in French (the study's working language). The numbers and JSON structures are language-independent.*

## 1. Motivation and hypothesis

The starting intuition: in a 3D scene, proximity means certainty (details confirmed, p→1) and distance means indistinguishable variants — a principle engines encode as level-of-detail (LOD). Occlusion hides possibilities; transparency and moving around recover them. Compared to a Monte-Carlo-style decision tree, the 3D toolbox (volumetric geometry, vectors, fluid dynamics, engines at the pinnacle of software engineering) looked underexploited for reasoning search.

Early analysis reframed this: the power is not in the three axes but in the **operators** — a metric, visibility queries, multi-resolution, spatial indexing, pathfinding, flow simulation — all of which generalize to high-dimensional semantic space. The declared objective was capability (multiplying reasoning power), explicitly not token economy.

Status: a solo exploration, consumer-grade means, no training access. That constraint turned out to define the ceiling — and was identified as such from day one (feasibility grades A/B/C in the taxonomy).

## 2. The correspondence taxonomy

Twenty-one mechanisms mapped in [docs/correspondence-table.md](docs/correspondence-table.md) (French), each with a transposition, research anchors, a testable prediction, a verdict (FERTILE / ALREADY-UNIFIED / ANCHORED / EXOTIC / DECORATIVE) and a solo-feasibility grade. Highlights: occlusion inverted into an "occlusion marker" (what does each commitment hide?); gravity as the explore/exploit dial (zero-g fluid = GFlowNets, gravity = greedy RL); camera optics as the FOV/focal/depth-of-field triptych; ray *tracing* decomposed into six operators (recursive probes, importance sampling, ReSTIR ≈ stigmergy, Russian roulette, bidirectional connection, denoising). Anti-correspondences were declared upfront — notably that information conserves nothing, making the token budget the only effective conservation law.

Eleven mechanisms ended up alive in the harness (mostly as core properties, not launch-time options); twelve remain untested reserves.

## 3. The harness

A React artifact calling the Anthropic API (claude-sonnet-4-6, temperature 0.7). Two terrains: a maze (smoke tests, locally simulated) and **Game of 24 in exact rational arithmetic** (states are p/q fractions; wins verified locally, never self-proclaimed). Core + pluggable strategy arms:

- **S0 — pure contract**: everything by the model (propose, evaluate, conclude).
- **S4 — bidirectional with geometric junction**: the model lists its own "gates" to 24 by backward chaining; any 2-number state one exact operation from 24 is detected locally and concluded (declared arm mechanism, photon-mapping style: the *connection* between half-paths is geometric; the caveat is documented, and it is precisely what S0-vs-S4 compares).
- Intermediate arms (LOD, LOD+probe, movable focus plane) whose mechanisms progressively diffused into the shared core.

A decisive economic discovery (run 01): each artifact API call costs a near-fixed ≈4–5.5k tokens of environment context. **Cost is counted in calls, and width is nearly free** — which rationally led to exhaustive enumeration (the logical endpoint of the FOV analysis), consolidated single-call steps (with a shared self-evaluation bias, declared), call-count budget fairness between arms, and eventually denoising (2 samples per step, union of candidates + averaged verdicts) with adaptive sampling.

## 4. Campaign chronicle (23 harness runs in six phases, plus 3 companion runs)

1. **Plumbing** (r01–02): the near-fixed per-call cost discovered; budgets rebuilt around calls.
2. **The quota era** (r03–09): four successive declarative constraints (permission for fractions; a mandatory non-integer division; four-operator coverage; operand coverage) each absorbed by the model's prior at minimal semantic cost — culminating in same-number pairs (8/8, 3−3) satisfying "use every operand". A textbook **Goodhart** result, iterated and traced.
3. **The backward ray** (r10–11): model-generated gates changed the forward proposer's behavior (fraction-operand operations finally appeared); the winning subtraction came out in the wrong orientation — a coin flip at sampling width 6.
4. **The exhaustive breakthrough and the variance shower** (r12–16): exhaustive enumeration + justified evaluation ("short hint before verdict" — a recursive-trace embryo living unnoticed in the control arm) solved 2/4 hard instances… then the same configuration solved 0/8 the next run. Single-sample verdicts at temperature 0.7 are a lottery; denoising fixed part of it.
5. **The junction** (r17): the flagship instance [3,3,8,8] fell in *both* philosophies in one run.
6. **Generalization and statistical truth** (r18–23): a dev set / sanctuary split, the shift from run-level claims to repetition rates, and a pre-declared final campaign.

The three companion runs sit outside this chronicle — one judge study and two atlas runs (notes 1 and 2) — bringing the campaign to the 26 exports indexed in [runs/INDEX.md](runs/INDEX.md).

Seven boxed **instrument artifacts** punctuate the chronicle — the report's methodological signature (details in [docs/instrument-artifacts.md](docs/instrument-artifacts.md)): a token budget smaller than one call; a parser killing the very fractions the quota mandated; rounded display making exact solutions look infeasible; parenthesized fractional gates rejected; per-step cost doubled without doubling step capacity (death one call from a selected winning state — three times); a safety net removed exactly at the measured fragility point; and a parser fabricating a 100% "prior hole" (see note 2).

## 5. Results

**Dev set** (virgin instances #5–7, frozen harness v0.17, 3 repetitions):

| Instance | S0 (pure) | S4 (bidirectional) |
|---|---|---|
| [3,3,7,7] | **2/3** | 0/3 |
| [4,4,10,10] | 0/3 | **1/3** |
| [2,5,5,10] | 0/3 | **1/3** |

Union: 4/9 attempts; pass@3: 3/3 instances. Profiles are disjoint — a portfolio of complementary strategies rather than a single champion.

**Sanctuary set** (instances #8–10, never used for any tuning, pre-declared metrics and predictions, frozen harness):

| Instance | S0 | S4 |
|---|---|---|
| [2,2,11,11] | **1/3** | 0/3 |
| [1,6,6,8] | 0/3 | 0/3 |
| [2,3,5,12] (predicted hardest) | 0/3 | **1/3** |

Union: 2/9 attempts; pass@3: 2/3 instances. For scale: the naive regime (runs 03–11) solved 0/4 hard instances across nine runs.

**Honest statistics box**: tiny n, wide intervals, one model, one toy domain, McNemar non-significant throughout; the tuning trajectory makes dev-set numbers optimistic (hence the sanctuary). Costs: ≈4–5.5k tokens/call, 5–14 calls per attempt, ≈6.5M tokens for the whole campaign.

## 6. Four knowledge results

**6.1 — Goodhart of declarative constraints.** Four prompt-level structural quotas, four absorptions by the prior at the path of least semantic effort. Prompt-level distribution reform does not work; structural levers (width, local verification, backward gates) do.

**6.2 — The prior hole that wasn't.** For eleven runs, "division by a fraction" appeared never to be written, even under doubly-sampled exhaustive instruction — a surgically-located prior hole, or so we believed. The Prior-Hole Atlas (note 2), designed to generalize the finding, instead unmasked it: the model writes these divisions *parenthesized* ("8 / (8/3) = 3"), and two independently-written parsers (the harness's, then the atlas's v0.1) both rejected that form, fabricating identical 100%-omission holes. With raw responses logged and parentheses neutralized: **0% omission everywhere** (579 observations, 4 enumeration families). The harness-era finding is retro-qualified as *indeterminate* (raw texts were not kept); the isolated claim is *refuted*.

**6.3 — The context effect on the evaluator** (note 1). Familiarity does not explain evaluator discrimination (H0, 2-point gap, McNemar b=0 c=0). But the *same* evaluator scores 94% correct decisive verdicts with zero abstentions in isolation — versus a lottery when embedded in the consolidated propose-evaluate-detail call. The deficit was contextual, not capacitive — and it was the near-fixed per-call cost that had forced consolidation. Practical implication for anyone using LLM-as-judge: isolate and lighten the judging call.

**6.4 — Complementarity of philosophies.** Across six virgin instances, every solved instance fell to exactly one arm, never both, with disjoint profiles: the pure contract wins where evaluation carries; the geometric junction wins where wandering dominates but a gate state eventually appears.

## 7. Limits and non-results

No general uplift; a single toy domain and a single model; self-evaluation inside consolidated calls (a shared but real bias); S4's junction is a declared mechanical advantage; variance dominates and only repetition rates are meaningful; the celebrated harness-era "prior hole" is retro-qualified (6.2). Everything above is checkable against the 26 JSON exports in `runs/`.

## 8. What it would take to go further

The mechanisms graded feasibility-C from day one are where the heavy versions of these ideas live: importance sampling at decoding time, trained value networks, world models. At prompt-only access one negotiates with the prior; at training access one reshapes it. Twelve taxonomy mechanisms (stigmergy, inter-branch metric, flow propagation, gravity…) remain as open, untested reserves — no commitment is made to test them.

## 9. Method reflections — the actual thesis

What a good metaphor is worth: a heuristic generator. Denoising came from rendering, the junction from photon mapping, adaptive sampling from LOD — each entered on a diagnosis, not on a schedule, which is what made every effect attributable. The working discipline: pre-declared protocols, a frozen harness for measurement phases, a sanctuary test set, raw traces exported for every run — and the humility earned seven times over: **when a result looks like a model defect, audit the instrument first.** All of it reproducible by one person on a consumer subscription.

## 10. Repository map

`README.md` (this report) · `notes/` (two companion studies) · `docs/` (correspondence taxonomy, harness spec — French; instrument artifacts — English) · `bench/` (the three artifacts: main harness v0.17.1, judge study, atlas v0.1.1; paste into a claude.ai artifact to run) · `runs/` (26 JSON exports + INDEX).

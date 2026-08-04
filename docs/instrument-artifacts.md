# The Seven Instrument Artifacts

*Every one of these looked, at first, like a model failure. Every one was ours. (CC-BY 4.0)*

**#1 — A budget smaller than one call** (run 01). The artifact environment charges a near-fixed ≈4–5.5k tokens of context per API call; the "Eco" token budget (3,500) was below the cost of a single call. Three of four executions died after one call. *Lesson: measure your environment's cost structure before designing budgets.*

**#2 — The parser that killed the mandated fractions** (runs 04–05). A quota required one non-integer division per proposal set; the model complied, writing results as fractions ("8/3 = 8/3"); the parser demanded a decimal it could verify and silently discarded exactly those lines. The diversity mechanism worked; the instrument occluded it. *Lesson: trust your own computation, never make the model's claimed result eliminatory.*

**#3 — Rounded display occluding the exact solution** (run 05). States displayed at 2 decimals turned 1/3 into "0.33"; the evaluator computed 8/0.33 ≈ 24.24 ≠ "exactly 24" and killed the winning child. Fixed by exact rational arithmetic end to end. *Lesson: lossy display is lossy ground truth.*

**#4 — Parenthesized gates rejected** (run 10). The backward-chaining call was asked for fractional gates; the model wrote "6 / (1/4) = 24"; the regex rejected parentheses; no fractional gate ever entered the list. *Lesson: parse the typography the model actually uses.*

**#5 — Doubling cost without doubling capacity** (run 14). Denoising doubled the per-step call cost; the call budget was not raised; both arms selected the winning state at step 5 and died on the next call, budget exhausted. *Lesson: every resolution upgrade needs a capacity audit.*

**#6 — The safety net removed at the measured fragility point** (run 15). "Adaptive sampling" granted single samples to all-2-number frontiers — precisely where fraction enumeration was known to be fragile; the union safety net vanished at the decisive step, and the winning division was omitted from the single sample. *Lesson: adaptivity must follow measured uncertainty, not assumed uncertainty.*

**#7 — A parser manufacturing a 100% prior hole** (atlas v0.1). An enumeration study "confirmed" the campaign's famous prior hole at 100% omission; raw-response logging (v0.1.1) revealed the model writing every "missing" division, parenthesized, at every repetition. Two independently-written parsers had produced the same false finding. *Lesson: always log raw output; a perfect score is an alarm.*

---

Common thread: **your harness is the first suspect.** Each artifact was caught by the same three habits — paired re-runs on identical settings, raw traces kept, and suspicion of results that fit the hypothesis too well.

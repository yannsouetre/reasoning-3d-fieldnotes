# Run Index (26 exports)

*Main harness runs 01–23, judge study, atlas ×2. Exports are the artifact's JSON output (French field names). Configurations are embedded in each file.*

| File | Bench | Config (essentials) | Outcome / lesson |
|---|---|---|---|
| run01.json | v0.2 maze | Eco, S0+S1b | Plumbing OK; fixed ≈4.3k tk/call discovered; token budgets < 1 call (artifact #1) |
| run02.json | v0.3.1 G24 | Eco, S0+S1b, short focal | Easy solved ×2; hard fail = proposal gap (no fractions); probe mute |
| run03.json | v0.3.1 G24 | Eco, S0+S1b, long focal, 1F+4H | "Premature-24 mirage" identified; probe silenced by loss-aversion framing; long focal sharpens evaluator |
| run04.json | v0.4 G24 | idem | All mechanisms fire; probe accurate only on 2-number states; backtrack restores corpses; quota obeyed but parser kills fraction-form results (artifact #2) |
| run05.json | v0.4.1 G24 | idem | 38 fractional states (hypothesis confirmed); two near-wins; rounded display kills exact solutions (artifact #3) |
| run06.json | v0.5 G24 | idem, exact rationals | Fraction created, praised, never *used* as operand; evaluator knows, proposer doesn't |
| run07.json | v0.6 G24 | Eco (config slip), 4-op quota | Operator coverage ✓, operand coverage ✗ — identical op blocks for [3,8,5] and [3,8,8/3] |
| run08.json | v0.7 G24 | Standard b=6/8 | Probe isolates the exact winning state [1,6,3/4] then proposals ignore the fraction; S4 built (off) |
| run09.json | v0.7 G24 | Standard | Operand-coverage rule gamed via same-number pairs — Goodhart series closed |
| run10.json | v0.8 G24 | Standard, S0+S4 | First generation of the winning move (3−8/3) under backward gates; gate-token mirage; parenthesized gates rejected (artifact #4) |
| run11.json | v0.8 G24 | S0+S4 | Winning subtraction generated in the wrong orientation; geometric junction validated on easy |
| run12.json | v0.9 G24 | S0+S4, Max exhaustive | **First 2 hard solves ever** (S0): 8/(3−8/3), 5×(5−1/5); justified evaluation is the discriminator |
| run13.json | v0.10 G24 | idem | Total regression 0/8 — run-12 evaluator was a lucky draw; variance dominates |
| run14.json | v0.11 G24 | Max ×2 denoising | Photo-finish: both arms select winning state, die one call short (artifact #5) |
| run15.json | v0.12 G24 | adaptive sampling | diff#4 solved by BOTH arms (reproduced); adaptive sampling removes safety net at fragility point (artifact #6) |
| run16.json | v0.13 G24 | idem | diff#4 3rd S0 solve; "division by fraction absent from both samples" — later retro-qualified (see atlas) |
| run17.json | v0.14 G24 | executive junction | **Flagship [3,3,8,8] falls in both philosophies**; 2/4 hard per arm |
| run18.json | v0.15 G24 | virgin set #5–9 | Generalization 0/10; dev/sanctuary split declared |
| run19.json | v0.16 G24 | dev set, 12 calls | 3rd budget photo-finish; zero "sure" verdicts — recognition-vs-reasoning hypothesis born |
| run20.json | v0.17 G24 | dev set, triple detail | **Generalization unlocked**: #5 by S0, #7 by S4 — disjoint profiles |
| run21.json | v0.17 G24 | strict replication of r20 | 0/6 — variance is the dominant phenomenon; shift to pass@k |
| run22.json | v0.17.1 G24 | 3rd dev repetition | #6 finally falls (S4 junction); dev table complete: union 4/9, pass@3 3/3 |
| run23.json | v0.17.1 G24 | **sanctuary #8–10, 3 reps, pre-declared** | S0 1/9, S4 1/9 (the predicted-hardest #10), union 2/9, pass@3 2/3 |
| judge01.json | judge v0.1 | 20 matched pairs, 3 reps | Familiarity H0 (2 pts); isolation 94% vs in-harness lottery → context effect |
| atlas01.json | atlas v0.1 | 4 families, 3 reps | Apparent 100% division-by-fraction hole — suspended per protocol |
| atlas02.json | atlas v0.1.1 | idem + raw responses | 0% omission everywhere; parser was manufacturing the hole (artifact #7) |

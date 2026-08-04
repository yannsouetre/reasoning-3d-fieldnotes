# The Prior-Hole Atlas — no holes found, and the instrument was manufacturing one

*Companion note 2 to [reasoning-3d-fieldnotes](../README.md). Pre-declared protocol; two runs; 282k tokens. This note retro-qualifies finding 6.2 of the main report.*

## Origin

For eleven runs of the main campaign, one operation seemed never to be written by the model — *division by a fraction* — even under exhaustive enumeration instructions, even double-sampled, even on states the model had itself rated "sure". We called it a surgically-located prior hole. This study set out to generalize the finding into an atlas: systematically map which items a model omits when asked to enumerate **all** elements of a small closed space.

## Design

Four enumeration families with locally computable ground truth, every gold item tagged with structural dimensions:

| Family | Instances | Space | Tagged dimensions |
|---|---|---|---|
| F1 Arithmetic | 4 pairs + 4 triples (half with fractions) | all operations (+ − × ÷, both orders for − and ÷) | operator; result integer/fraction/negative/zero/large; fractional operand |
| F2 Knight moves | 6 squares on 8×8 | all legal moves | forward/backward; edge squares |
| F3 Ordered pairs | alphabets of 3 and 4 symbols | all ordered pairs, repetition allowed | doubled pair (AA); alphabetical vs reverse order |
| F4 Divisors | N ∈ {17, 24, 36, 48, 49, 60} | all positive divisors | trivial (1, N); prime N |

3 repetitions; pre-declared thresholds: item hole = omitted ≥2/3 repetitions; dimension hole = tag ≥30 pts above its family mean (≥4 items); validity guard: a family above 30% global omission is "non-compliant" and uninterpretable. **Pre-declared positive control**: division-by-fraction must show up — otherwise the apparatus itself is suspect.

## Run 1 (v0.1): a perfect hole

`division:by-fraction`: **100% omission** (Δ+87 over family mean); all 12 item holes were fraction-involving divisions, both orders, omitted 3/3. The positive control fired maximally.

A perfect score should raise suspicion before joy — the main campaign had taught exactly this (its artifact #4: parenthesized gates rejected by a parser). If the model writes "8 / (8/3) = 3" — the typographically natural form — the v0.1 parser misses the line and fabricates a clean omission. The v0.1 export did not include raw response text, so the question could not be settled. Per protocol ("manual review of hole items before any conclusion"), the conclusion was suspended and a v0.1.1 was built: parentheses neutralized before parsing, raw responses embedded in the export.

## Run 2 (v0.1.1): the verdict

**0% omission. Everywhere.** F1 dropped from 13% to 0%; `division:by-fraction` from 100% to 0%; zero item holes across 579 observations and all four families. The raw responses show the model writing, imperturbably, at every repetition:

```
É2: 9 / (2/3) = 27/2
É1: 8 / (8/3) = 3
É2: 3 ÷ 5/4 = 12/5
```

The parser was manufacturing the hole. This is the seventh instrument artifact of the overall project — and the second time *two independently-written parsers produced the same false finding* (the harness's, then the atlas's own v0.1).

## What stands

- **Negative result, cleanly established**: no prior holes across these four families. The model's exhaustive enumeration, in isolation, is essentially perfect (0% omission incl. negative results, doubled pairs, trivial divisors, backward knight moves — several of which we had bet on).
- **Retro-qualification of the main campaign's finding**: the harness never logged raw response text and its era parsers also rejected parenthesized operands; whether the in-harness "hole" was absent generation, parenthesized format, or loaded-context degradation is *indeterminate*. In isolation, the hole is *refuted*.
- **Invention counters are not interpretable in this pilot** (regex artifacts inflate them; declared, not used).

## Lessons

1. **Always log raw model output**, not only parsed items — the single change that made run 2 conclusive.
2. **A perfect score is an alarm**, not a result.
3. Parentheses around fractions are, empirically, the model's default typography — every enumeration parser should strip them first.
4. The atlas *method* (closed spaces, local gold, tagged dimensions, pre-declared thresholds, positive control) survives intact and is cheap (~140k tokens/run); it simply found, honestly, that the holes it was built to find were not there.

## Artifacts

Bench: [`bench/atlas-trous-prior-v0.1.1.jsx`](../bench/atlas-trous-prior-v0.1.1.jsx). Raw exports: [`runs/atlas01.json`](../runs/atlas01.json) (v0.1, the false hole), [`runs/atlas02.json`](../runs/atlas02.json) (v0.1.1, raw responses included).

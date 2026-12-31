# KeepMind AI — Business Evidence Workspace (V5)

[Open the public demo](https://keepmind-lab-nk26.solarhoney256.chatgpt.site)

An offline-capable evidence retrieval prototype for manufacturing, IT service teams and business operations. It retrieves actual source text, abstains on weak/ambiguous/unsupported numeric queries, and records review decisions in the browser. It does not generate operational advice or execute actions.

## Run locally

From repository root with Node.js 24:

```sh
node business-evidence/build.mjs
node business-evidence/test.mjs
````

Open business-evidence/index.html in a browser. The separate original engineering demo is linked to the hosted site. No dependency installation or API key is required for the evidence workspace.

## Architecture

- `evidence-data.js` — three fictional industry contexts, 15 source records, and 27 labeled development queries.
- `evidence-engine.js` — raw keyword baseline; BM25-inspired scoring, title weighting, controlled vocabulary normalization, coverage and ranking-margin gate, conservative numeric-request check.
- `evidence-client.js` — source search, import, review queue, source inspection, custom validation sets, export.
- `evidence.html` — responsive UI shell and style.
- `test.mjs` — deterministic benchmark regression and known/unsupported/custom query checks.

## Reproducible demo results

| Measure | Baseline | Evidence engine |
|---|---:|---:|
| Correct case decisions | 18/27 | 26/27 |
| Answerable cases retrieved at accepted top rank | 12/18 | 17/18 |
| Unsupported cases correctly rejected | 6/9 | 9/9 |
| Raw mean reciprocal rank | 0.69 | 0.94 |

The 27 fictional queries and ranking rules were developed together. This is a small development regression suite, not a held-out or production benchmark. The remaining miss concerns a handover query with unfamiliar phrasing. Term coverage and scores are not correctness probabilities. The interface displays exact excerpts and requires reviewer judgment. Use independent human-labeled questions, real authorized documents and an external test set for meaningful generalization measurements.

## Data handling / limitations

Local document imports and review items live in memory until the browser reloads; export CSV/JSON deliberately if required. The separate legacy engineering workspace is public. Never import sensitive or confidential data there. This is not production-ready: enterprise deployment requires authenticated tenancy, authorization, secure persistence, audit integrity, versioned evidence, and formal access controls. No model API or generative LLM is used in this business workspace; the broader original engineering app remains separate.

## Interview demonstration

1. Select Manufacturing and ask “Products have visible imperfections. Where should they be held?”
2. Compare plain keyword results with the enhanced retrieval. Read source M-01 and its verification instruction.
3. Ask a question requesting an unavailable numerical threshold; observe abstention.
4. Create a custom validation case, inspect the known miss in the benchmark, and queue evidence for a human review.

# Plant data model implementation plan

> **For agentic workers:** The catalog in `src/plant/index.ts` is the contract. Extend it by importing those types. Do not start a second data model.

**Goal:** A cited TypeScript catalog and a static training shell that other threads can import.

**Architecture:** `Cited<T>` on every fact, `citationErrors` as the gate, collections split by source table, session state kept out of the catalog.

**Tech Stack:** Vite, React 19, TypeScript, Vitest, Astryx `@astryxdesign/core` buttons with a gray HMI field.

## Global Constraints

- Confidence is `high`, `medium`, `low`, or `inferred`.
- TBD stays the string `TBD`.
- No client scans, OCR, or images in git.
- Jaamal owns every merge. Do not merge, tag, or deploy from this branch.
- The shell is a training aid, not a plant SOP.

## Contract

See `src/plant/index.ts` and the plan `plant-data-model.plan.md` in the project store. Tests in `tests/plant-data.test.ts` lock the counts, the specification ids, the legal 168 °F citation, and the refused figures.

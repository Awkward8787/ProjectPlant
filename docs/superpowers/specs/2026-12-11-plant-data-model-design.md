# Plant data model

Training catalog for HTST #4 at Walmart Project Mockingbird Plant 1 (Dennis Group 7209). The catalog is typed, cited, and static. Later threads import it. They do not re-extract the scans.

## Approach

One `Cited<T>` wrapper on every fact. Record ids are the only bare strings. A walker fails the build when a leaf has no source or a confidence outside `high | medium | low | inferred`.

Three alternatives were set aside. A single uncited JSON blob cannot prove TBD was preserved. Generating the module from committed OCR would put client text in git. Inferring missing digits from tag patterns would present guesses as equipment.

## Confidence

- `high` — readable specification sentence or a clear drawing callout.
- `medium` — a table-of-contents title, a partly legible drawing read, or a qualified PID404 match.
- `low` — a garbled title kept as printed, or a claim that was not confirmed.
- `inferred` — a row the drawing did not label, recorded as unlabeled.

D05 Table 21 did not OCR. Figures known only from that table are `unresolvedClaims`, not parameters.

## Scope

Equipment, tags, streams, areas, sequence citations, specification numbers, errata, open questions, TBD setpoints, and the localStorage session shape. No procedure steps, no backend, no invented tags.

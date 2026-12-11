# Project Plant

Training reference for the HTST #4 control room at Walmart Project Mockingbird Plant 1, Valdosta, Georgia. Dennis Group project 7209.

Jaamal (Anthony Jaamal Jones) owns every merge. This repository is a training aid. It is not a substitute for plant SOPs or qualified training.

## Run

```bash
npm install
npm test
npm run dev
npm run build
```

`npm test` checks that every plant value has a source and a confidence, that the supplied specification numbers are still present, and that setpoints the specifications leave as TBD stay TBD. `npm run build` produces a static site in `dist/`. There is no backend. The shell stores the selected area and the disclaimer acknowledgement in `localStorage` under `project-plant.training-session.v1`.

The installed app has two plant screens plus training routes. `/` is the plant overview. `/htst/4` is HTST #4 (`HTST-40404-010`), drawn as one process graphic. Faceplates open from that graphic. Live STLR, flow, and differential come from `simulateHtst`. Startup and upsets come from the sequence machines. TBD setpoints stay TBD. Refused claims are not drawn as numbers. Each catalog value shows its confidence. Low and inferred values are marked. A service worker and `manifest.webmanifest` make the build installable.

## Data

The module other work should import is [`src/plant/index.ts`](src/plant/index.ts). Values are wrapped in `Cited<T>`: a `value` plus a `citation` with `source`, `confidence` (`high`, `medium`, `low`, or `inferred`), and an optional short `doubt`.

Sources are PID404 (HTST #4) and nine functional specifications, D01–D09. Numbers in `parameters` were checked against readable specification text. D05 Table 21 did not OCR, so figures that exist only as a claim about that table are not parameters. They are listed in `unresolvedClaims`. Where a specification prints TBD, `tbdSetpoints` keeps the value `"TBD"`.

The page uses Astryx (`@astryxdesign/core`) buttons and badges. The field is a gray industrial palette with intent tokens in `src/styles.css`. Amber is used only for low or inferred readings, a high-severity erratum, or an incorrect training answer.

## Training

`#/train` mounts drills, tag lookup, a quiz, flashcards, a study guide for each plant area, and the 35 errata. Code is in `src/training/`. Catalog facts still come from `catalogReadPort`. The temperature, low-flow, differential, and power-loss drills also show the flow diversion result from `simulateHtst` and the sequence machines. A question with no source is left out of the quiz.

## Not encoded

These were left unresolved because the source does not support one value:

- 7.43 fps design velocity
- 2,500 psi homogenizer setpoint
- Balance-tank air gap (13.5 in on PID404, 6 in in §16.1.3, 12.5 in reported from Table 21)
- Which exchanger carries HX-40404-001
- Whether PIT-40404-013 is homogenization pressure or Regen 2 pressure
- Cream-cooling valve pairing for HTST 1 and 2
- Which slurry mixproof belongs to Mixer 1
- Cream pen colour on PID404
- CIP flow 185 GPM (digits partly legible)
- Skim-fat figures 0.005% and 0.5% attributed to Table 21
- Blank D07 step titles for sections 2.5, 2.6, 2.7, and 2.9

PID404 instrument reads that contain `?` keep the unread digit. The section titled "E-Step Sequence" is stored as printed.

Client scans, OCR, and the source archive are not in git.

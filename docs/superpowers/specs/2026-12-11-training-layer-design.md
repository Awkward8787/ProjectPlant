# Training layer

Operator practice on the cited HTST catalog. No second plant model. No live simulation.

## Approach

`src/training/` reads `src/plant` through `catalogReadPort`. Upset drills ask for a cited choice and score it. They do not invent a temperature, a flow, or a trip setpoint. When the catalog has no setpoint, the cited answer says so. Sequence titles are cited. Step text stays out.

Three alternatives were set aside. A physics sim would need numbers the catalog does not have. Copying `questions.json` answers that cite unread Table 21 would teach 7.43 fps and 2,500 psi, which the catalog refused. Editing `src/plant` would mix the training layer into the catalog.

## Screens

Hash routes under `#/train`: home, seven drills, tag lookup, quiz, flashcards, one study guide per area, and errata E01–E35. The field stays gray. Amber marks a low or inferred confidence, a high-severity erratum, or an incorrect choice. Targets are at least 24px. The layout wraps at 280px.

## Questions

Quiz and flashcards use catalog parameters, area summaries, and answered questions that have a source. `questions.json` rows whose source is an em dash are dropped. The nine remaining questions have no source on the file entry and no sourced answer, so they are dropped too. The quiz uses the catalog wording, which does not treat 2,500 psi or 7.43 fps as setpoints.

import { c } from "./cite.ts";
import type { AnsweredQuestion, OpenQuestion } from "./types.ts";

export const answeredQuestions: AnsweredQuestion[] = [
  {
    id: "q-answered-1",
    prompt: c("Plate (port) order", "Source-review question list", "high"),
    status: c("Answered", "Source-review question list", "high"),
    answer: c(
      "4-section PHE. Raw: balance tank → booster → Regen 1 (36→126 °F) → clarifier stuffing pump → clarifier → separator stuffing pump → separator/standardizer → Regen 2 (127→153 °F) → vitamin/chocolate injection → homogenizer stuffing pump → homogenizer → legal mag meter → Heating (153→168 °F) → 20 s hold tube → FDD. Pasteurized: Regen 2 (168→130) → Regen 1 (130→53) → Cooling (53→35 °F, glycol 27→42) → back-pressure valve → discharge VG.",
      "D04 §2.1.2; D04 §2.3; D05 §16.1.4–§16.1.8",
      "high",
      "Temperatures and the section path are the §16.1.4 continuation. The legal magnetic flow meter after the homogenizer is D04 §2.3. The question file also cited D04 §5.5.4 and D05 Table 21. Section 5.5.4 is the separator skim step. Table 21 did not OCR.",
    ),
  },
  {
    id: "q-answered-2",
    prompt: c("Temperatures", "Source-review question list", "high"),
    status: c("Answered", "Source-review question list", "high"),
    answer: c(
      "Legal/pasteurization 168 °F; hot water in 173 °F, out 153 °F; homogenization 153 °F; cooling outlet 35 °F; balance tank 36 °F; hold 20 s. A 2,500 psi homogenizer figure in this answer was not confirmed.",
      "D04 §3.1.1; D05 §16.1.3; D05 §16.1.4; D05 §16.1.8",
      "medium",
      "The question file attributed the whole bundle to D05 Table 21, which did not OCR. The temperatures and hold time above are confirmed in the narrative. 2,500 psi is not encoded.",
    ),
  },
  {
    id: "q-answered-3",
    prompt: c("Chocolate divert path", "Source-review question list", "high"),
    status: c("Answered", "Source-review question list", "high"),
    answer: c("Diverted chocolate milk is flushed to drain with no recovery and no product recirc on chocolate; white milk diverts to the balance tank. Chocolate runs only on HTST #3 and #4.", "D04 §6.5.11; D05 T19", "high"),
  },
  {
    id: "q-answered-4",
    prompt: c("Off-page connectors", "Source-review question list", "high"),
    status: c("Mostly answered", "Source-review question list", "medium"),
    answer: c("Raw milk from 10 raw silos via distribution VG; pasteurized milk to VG-50151 → 10 pasteurized silos; cream to cream cooling 1/2 → 3 cream silos; chocolate slurry from mixers via VG-30552; steam start-up and production drops; glycol supply/return; PEW header. CIP supply/return sheets are not in the set.", "D01–D09", "medium"),
  },
  {
    id: "q-answered-5",
    prompt: c("Rated flow", "Source-review question list", "high"),
    status: c("Answered", "Source-review question list", "high"),
    answer: c(
      "150 GPM maximum and 101 GPM (4.9 fps) minimum. A 7.43 fps figure in the question file was not confirmed.",
      "D04 §3.1.3",
      "medium",
      "The question file cited D04 §2.4 and D05 Table 21. Section 2.4 is temperature control. Table 21 did not OCR. 7.43 fps is not encoded.",
    ),
  },
];

export const openQuestions: OpenQuestion[] = [
  {
    id: "q-open-1",
    prompt: c("Which exchanger carries HX-40404-001 (plate exchanger vs steam/hot-water exchanger)? Needs a sharper PID404 or the equipment list.", "Source-review remaining questions", "high"),
  },
  {
    id: "q-open-2",
    prompt: c("Are the P&IDs for HTST #1–#3, raw receiving, raw/past silos, VGs 50151/50752, cream cooling, chocolate, PEW and CIP available? The specs reference them but only PID404 is in the set.", "Source-review remaining questions", "high"),
  },
  {
    id: "q-open-3",
    prompt: c("HTST FS Tables 14 vs 20: which cream-cooling valve/turbidity pair belongs to HTST 1 and which to HTST 2?", "Source-review remaining questions", "high"),
  },
  {
    id: "q-open-4",
    prompt: c("Which slurry VG mixproof (MPV-30552-30103 or -30203) belongs to Mixer 1?", "Source-review remaining questions", "high"),
  },
  {
    id: "q-open-5",
    prompt: c("PIT-4040X-013: Regen #2 or homogenization pressure?", "Source-review remaining questions", "high"),
  },
  {
    id: "q-open-6",
    prompt: c("Balance tank air gap: 6, 12.5 or 13.5 in?", "Source-review remaining questions", "high"),
  },
  {
    id: "q-open-7",
    prompt: c("Is Chocolate Slurry Transfer page 11 missing, or does the document end at page 10?", "Source-review remaining questions", "high"),
  },
  {
    id: "q-open-8",
    prompt: c("Pen colour for cream on PID404 (legend has no swatch).", "Source-review remaining questions", "high"),
  },
  {
    id: "q-open-9",
    prompt: c("What should Project Plant become: explorer, training tool, equipment database or simulator?", "Source-review remaining questions", "high"),
  },
];

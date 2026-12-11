import { c } from "./cite.ts";
import type { UnresolvedClaim } from "./types.ts";

function claim(id: string, topic: string, reason: string, source: string): UnresolvedClaim {
  return {
    id,
    topic: c(topic, source, "low"),
    reason: c(reason, source, "high"),
  };
}

/** Claims that were not encoded because the source does not support one value. */
export const unresolvedClaims: UnresolvedClaim[] = [
  claim(
    "design-velocity-7.43",
    "7.43 fps design velocity",
    "A prior extract cites D04 §2.4 and D05 Table 21. Section 2.4 is temperature control. Section 3.1.3 states 150 GPM and 4.9 fps at 101 GPM, and does not state 7.43 fps. Table 21 did not OCR. The figure is not encoded.",
    "D04 §2.3–§3.1.3 compared with D05 Table 21",
  ),
  claim(
    "homogenizer-pressure-2500",
    "Homogenizer pressure setpoint (2,500 psi)",
    "A prior extract cites D05 Table 17 and Table 21. Table 17 lists PIT-4040X-013 and the stage pressure valves and does not print 2,500 psi. Table 21 did not OCR. The figure is not encoded.",
    "D05 Table 17",
  ),
  claim(
    "balance-tank-air-gap",
    "Balance tank top air gap",
    "PID404 data box reads 13.5 in. D05 §16.1.3 says the bridge design provides a 6 in air gap. Errata E20 also records 12.5 in from Table 21, which did not OCR. No single value is encoded.",
    "PID404 balance-tank data box; D05 §16.1.3; errata E20",
  ),
  claim(
    "hx-40404-001-owner",
    "Which exchanger carries HX-40404-001",
    "PID404 prints the tag on the plate-exchanger data block and on the steam/hot-water exchanger. The specifications do not list HX tags.",
    "PID404 equipment rows for the plate exchanger and the steam exchanger",
  ),
  claim(
    "pit-40404-013-function",
    "PIT-40404-013 function",
    "Table 17 calls PIT-4040X-013 homogenization pressure. Table 18 uses it as a Regen 2 pressure. Errata E06. One function was not chosen.",
    "D05 Table 17 and Table 18; errata E06",
  ),
  claim(
    "cream-cooling-pair-htst-1-2",
    "Cream-cooling valve and turbidity pairing for HTST 1 and 2",
    "Table 14 and Table 20 swap FV-40502 and TURB-40501 pairings for HTST 1 and HTST 2. Errata E07. HTST 3 and 4 agree in both tables. The swapped pair was not chosen.",
    "D05 Table 14 and Table 20; errata E07",
  ),
  claim(
    "slurry-mixproof-mixer-1",
    "Which slurry valve-group mixproof belongs to Mixer 1",
    "D09 Table 4 and Table 5 swap MPV-30552-30103 and MPV-30552-30203 between Mixer 1 and Mixer 2. Errata E11. Neither assignment is encoded.",
    "D09 Table 4 and Table 5; errata E11",
  ),
  claim(
    "cream-pen-color",
    "Pen colour for cream on PID404",
    "The handwritten legend lists cream and does not show a swatch. The specifications confirm the cream route and have no colour legend.",
    "PID404 margin legend",
  ),
  claim(
    "cip-flow-185",
    "CIP flow 185 GPM",
    "The PID404 system-tag line was read as process 150 GPM and CIP 185 GPM, with those flow digits partly legible. 185 GPM is not encoded as a confirmed flow.",
    "PID404 equipment row HTST-40404-010",
  ),
  claim(
    "skim-fat-table-21",
    "Skim fat percentages 0.005% and 0.5%",
    "Errata E21 attributes 0.005% and 0.5% to Table 21. Table 21 did not OCR. The narrative at §16.1.6 says 0.05%. The Table 21 figures are not encoded.",
    "Errata E21; D05 §16.1.6",
  ),
  claim(
    "d07-missing-step-titles",
    "D07 sections 2.5, 2.6, 2.7 and 2.9 titles",
    "Those table-of-contents lines are blank. Titles were not taken from the drawing-list names.",
    "D07 table of contents",
  ),
];

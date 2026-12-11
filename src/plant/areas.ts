import { c } from "./cite.ts";
import type { PlantArea } from "./types.ts";

export const areas: PlantArea[] = [
  {
    id: "RCV",
    name: c("Raw receiving", "D03 T5", "high"),
    summary: c("4 receiving bays; transfer mass meters FIT-10101/10202/10303/10404-001", "D03 T5", "high"),
  },
  {
    id: "RAW",
    name: c("Raw silos", "D03 T1–T4; D05 16.1.1", "high"),
    summary: c("10 × 60,000 gal at 36 °F ±2; LIT/LSH/TIT/TCV/SIY/ZSC per silo (tags 20201…20610)", "D03 T1–T4; D05 16.1.1", "high"),
  },
  {
    id: "HTST",
    name: c("HTST #1–#4", "D04/D05", "high"),
    summary: c("4 HTSTs at 150 GPM, 168 °F / 20 s; tags 40401–40404; PID404 is HTST #4", "D04/D05", "high"),
  },
  {
    id: "CRM",
    name: c("Cream cooling", "D05 16.1.11; T14, T20", "high"),
    summary: c("2 cream cooling systems; 150 gal balance tank; PHE 130→36 °F on 33 °F chill water; 3 × 18,000 gal cream silos", "D05 16.1.11; T14, T20", "high"),
  },
  {
    id: "CHOC",
    name: c("Chocolate slurry", "D08, D09, D05 T19", "high"),
    summary: c("Sugar silo + bulk-bag unloader → 2 slurry mixers (140 °F) → VG-30552 → HTST #3/#4 injection", "D08 §2.4; D09; D05 T19", "high"),
  },
  {
    id: "PVG",
    name: c("Past. silo inlet VG", "D07", "high"),
    summary: c("VG-50151: 4 HTST rows × 10 silo columns, TURB-50151-001..004", "D07", "high"),
  },
  {
    id: "PAST",
    name: c("Pasteurized silos", "D06, D05 16.1.10", "high"),
    summary: c("10 × 45,000 gal at 35 °F ±2; tags 50201…50610", "D06, D05 16.1.10", "high"),
  },
  {
    id: "FVG",
    name: c("Filler VG", "D01", "high"),
    summary: c("VG-50752: 10 silo rows × 4 filler columns, TURB-50752-001..010", "D01", "high"),
  },
  {
    id: "FIL",
    name: c("Fillers", "D01 T2, T8", "high"),
    summary: c("4 fillers: 50801, 50802, 50901, 50902 (TURB-xxxxx-001 at each inlet)", "D01 T2, T8", "high"),
  },
  {
    id: "PEW",
    name: c("PEW system", "D02", "high"),
    summary: c("Surge tank + UV system; FV/FIT/LIT/LSH/PIT-51001; header to VG-50752 and pushes", "D02", "high"),
  },
  {
    id: "UTIL",
    name: c("Utilities", "D04, D05, PID404", "medium"),
    summary: c("Steam (start-up + production drops), hot water sets, glycol 27→42 °F, chill water 33 °F, soft water, air", "D04, D05, PID404", "medium"),
  },
  {
    id: "CIP",
    name: c("CIP", "D04 2.1, D02 T1, PID404", "medium"),
    summary: c("Standalone HTST CIP with chemical injection; CIPR drain FV-61254-10605", "D04 2.1, D02 T1, PID404", "medium"),
  },
];

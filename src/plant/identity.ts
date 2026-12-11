import { c } from "./cite.ts";
import type { PlantIdentity } from "./types.ts";

export const identity: PlantIdentity = {
  client: c("Walmart", "D04 HTST FS cover and PID404 title block", "high"),
  projectName: c("PROJECT MOCKINGBIRD - PLANT 1", "PID404 title block", "high"),
  projectNumber: c("7209", "D04 HTST FS cover, Project Number 7209", "high"),
  city: c("Valdosta, GA 31601", "D04 HTST FS cover", "high"),
  street: c(
    "?20 Inner Perimeter Road",
    "PID404 title block",
    "low",
    "The first digit of the street number is unreadable.",
  ),
  engineer: c("Dennis Group", "D04 HTST FS cover", "high"),
  drawingNumber: c("PID404", "PID404 title block", "high"),
  htstSystemTag: c(
    "HTST-40404-010",
    "PID404 equipment row HTST-40404-010",
    "medium",
    "Read from the system tag printed beside the plate exchanger.",
  ),
  drawingStatus: c("ISSUED FOR CONSTRUCTION", "PID404 title block", "high"),
};

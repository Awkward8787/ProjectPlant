import { parameters } from "../plant/index.ts";
import { cited, req, sequence, step } from "./define.ts";
import type {
  CentrifugeMedium,
  Cited,
  FillerPlanInput,
  HtstTransferPlanInput,
  PewStatus,
  Sequence,
  SiloAssessment,
  SiloInput,
} from "./types.ts";

function numberParam(id: string): number {
  const found = parameters.find((item) => item.id === id);
  if (!found) {
    throw new Error(`catalog parameter ${id} is not in the plant catalog`);
  }
  const value = Number(found.value.value.replace(/,/g, ""));
  if (!Number.isFinite(value)) {
    throw new Error(`catalog parameter ${id} is not numeric`);
  }
  return value;
}

function status(value: string, source: string): Cited<string> {
  return cited(value, source, "high");
}

export function rawSilo(input: SiloInput): SiloAssessment {
  const high = numberParam("raw-silo-high-level");
  const highHigh = numberParam("raw-silo-volume");
  const agitatorMinimum = numberParam("raw-agitator-minimum");
  const clock = numberParam("raw-silo-clock");
  const statuses: Cited<string>[] = [];
  let levelName: Cited<string> | null = null;
  let canSelect = true;
  let waterPush: boolean | "not-stated" = true;

  if (input.gallons >= highHigh) {
    levelName = status("Level High High", "D03 §2.1.1");
    statuses.push(levelName, status("Silo Full", "D03 §2.3.6.1"));
    canSelect = false;
    waterPush = "not-stated";
  } else if (input.gallons >= high) {
    levelName = status("Level High", "D03 §2.1.2");
    statuses.push(levelName, status("Silo Full", "D03 §2.3.6.1"));
    canSelect = false;
    waterPush = true;
  } else if (input.gallons > 0) {
    statuses.push(status("Partially Full", "D03 §2.3.5.1"));
  }

  const agitatorAllowed = input.gallons >= agitatorMinimum;
  const expiringHours = Number(cited("2", "D03 §2.3.11.1", "medium", "OCR reads less then 2 hour.").value);
  const expiringGallons = Number(cited("18000", "D03 §2.3.11.2", "high").value);
  const isExpiring =
    input.clockHoursRemaining !== undefined &&
    input.clockHoursRemaining < expiringHours &&
    input.gallons > expiringGallons;
  if ((input.hoursSinceCaustic ?? 0) > clock) {
    statuses.push(status("CIP Required", "D03 §2.3.8.3"));
  }
  if (isExpiring) {
    statuses.push(status("Expiring", "D03 §2.3.11.2"));
  }
  const transferHold =
    input.gallons > 0 && input.clockHoursRemaining === 0 && input.overrideApproved !== true;
  if (transferHold) {
    statuses.push(status("Expired", "D03 §2.3.12.1"));
  }

  return {
    levelName,
    canSelectAsReceivingDestination: canSelect,
    canSelectAsHtstDestination: canSelect,
    canReceiveWaterPush: waterPush,
    agitatorAllowed,
    coolingAllowed: agitatorAllowed && input.agitatorRunning === true,
    transferHold,
    expiring: isExpiring ? "yes" : "no",
    agitatorMinimum: cited(String(agitatorMinimum), "D03 §2.2.1", "high"),
    needsOverridePermission: isExpiring,
    statuses,
  };
}

export function pasteurizedSilo(input: SiloInput): SiloAssessment {
  const high = numberParam("pasteurized-silo-high-level");
  const highHigh = numberParam("pasteurized-silo-volume");
  const agitatorMinimumCited = cited(
    "3516",
    "D06 §2.2.1",
    "low",
    "Errata E30: 3,516 gal is copied from the raw silo onto 45,000 gal silos, and the same page shows 33% minimum. The printed 3,516 is not used as a confirmed interlock.",
  );
  const clock = numberParam("pasteurized-silo-clock");
  const statuses: Cited<string>[] = [];
  let levelName: Cited<string> | null = null;
  let canSelect = true;

  if (input.gallons >= highHigh) {
    levelName = status("Level High High", "D06 §2.1.1");
    statuses.push(levelName, status("Silo Full", "D06 §2.3.6.1"));
    canSelect = false;
  } else if (input.gallons >= high) {
    levelName = status("Level High", "D06 §2.1.2");
    statuses.push(levelName, status("Silo Full", "D06 §2.3.6.1"));
    canSelect = false;
  } else if (input.gallons > 0) {
    statuses.push(status("Partially Full", "D06 §2.3.5.1"));
  }

  if ((input.hoursSinceCaustic ?? 0) > clock) {
    statuses.push(status("CIP Required", "D06 §2.3.8.3"));
  }
  const expiring: SiloAssessment["expiring"] =
    input.clockHoursRemaining !== undefined && input.clockHoursRemaining < 1
      ? "gallon-threshold-not-stated"
      : "no";

  return {
    levelName,
    canSelectAsReceivingDestination: canSelect,
    canSelectAsHtstDestination: canSelect,
    canReceiveWaterPush: "not-stated",
    agitatorAllowed: "not-confirmed",
    coolingAllowed: input.agitatorRunning === true,
    transferHold:
      input.gallons > 0 && input.clockHoursRemaining === 0 && input.overrideApproved !== true,
    expiring,
    agitatorMinimum: agitatorMinimumCited,
    needsOverridePermission: false,
    statuses,
  };
}

export function pewAllowsProduction(statusName: PewStatus): boolean {
  return statusName === "Cleaned and Sanitized";
}

export function fillerTransferLine(statusName: string): { status: Cited<string> } {
  const source =
    statusName === "Cleaned and Sanitized"
      ? "D01 §2.11.8.2"
      : statusName === "Cleaned"
        ? "D01 §2.11.7.1"
        : statusName === "Expired"
          ? "D01 §2.11.3.3"
          : statusName === "Offline"
            ? "D01 §2.11.9.2"
            : "D01 §2.11";
  return { status: cited(statusName, source, "high") };
}

export function fillerLineAllowsProduction(line: { status: Cited<string> }): boolean {
  return line.status.value === "Cleaned and Sanitized";
}

export function fillerPlan(input: FillerPlanInput): string[] {
  const plan: string[] = [];
  if (input.originNeedsPush || input.destinationNeedsPush) {
    plan.push("filler-initial-drain");
  }
  if (input.originNeedsPush) {
    plan.push("filler-push-to-valve-group");
  }
  if (input.destinationNeedsPush) {
    plan.push("filler-push-to-filler");
  }
  if (input.pewSiloToValveGroup) {
    plan.push("filler-pew-silo-to-vg");
  }
  if (input.secondaryDifferentProduct) {
    plan.push("filler-changeover");
  }
  if (input.pewValveGroupToFiller) {
    plan.push("filler-pew-vg-to-filler");
  }
  return plan;
}

export function htstToSiloPlan(input: HtstTransferPlanInput): string[] {
  const plan: string[] = [];
  if (input.originNeedsPush || input.destinationNeedsPush) {
    plan.push("htst-xfer-initial-drain");
  }
  if (input.originNeedsPush) {
    plan.push("htst-xfer-push-to-vg");
  }
  if (input.destinationNeedsPush) {
    plan.push("htst-xfer-push-to-silo");
  }
  if (input.productChangeover) {
    plan.push("htst-xfer-changeover");
  }
  if (input.htstLeavingProduction) {
    plan.push("htst-xfer-pew-htst-to-vg");
  }
  if (input.pewToSilo) {
    plan.push("htst-xfer-pew-vg-to-silo");
  }
  return plan;
}

export const standardizerCipFlipRule = cited(
  "Delay any HTST valve pulsing until the standardizer CIP flip is complete.",
  "D04 §8.5",
  "high",
);

export function cipValvePulseAllowed(cipFlipActive: boolean): boolean {
  if (standardizerCipFlipRule.citation.source !== "D04 §8.5") {
    throw new Error("standardizer CIP flip rule is not cited to D04 §8.5");
  }
  return !cipFlipActive;
}

export function centrifugeRequest(input: {
  started: boolean;
  medium: CentrifugeMedium;
}): { mode: Cited<string> } {
  if (!input.started) {
    return { mode: cited("START", "D04 §7.2", "high") };
  }
  if (input.medium === "water") {
    return { mode: cited("WATER CIRCULATE MODE", "D04 §7.4.2", "high") };
  }
  if (input.medium === "milk") {
    return { mode: cited("PRODUCTION MODE", "D04 §7.4.3", "high") };
  }
  if (input.medium === "cip-chemical") {
    return { mode: cited("CIP CHEMICAL MODE", "D04 §7.4.4", "high") };
  }
  if (input.medium === "cip-rinse") {
    return { mode: cited("CIP RINSE MODE", "D04 §7.4.5", "high") };
  }
  return { mode: cited("STANDBY MODE", "D04 §7.4.1", "high") };
}

const pewStartup = sequence({
  id: "pew-uv-startup",
  catalogId: "D02-2.2",
  documentId: "D02",
  title: "UV System Start-Up",
  titleSource: "D02 §2.2",
  from: ["before startup"],
  fromSource: "D02 §2.2",
  fromConfidence: "inferred",
  fromDoubt: "The PEW specification starts at the UV start signal and does not name a prior mode.",
  completesIn: "UV startup complete",
  completesSource: "D02 §2.2",
  steps: [
    step("pew-uv-start", "2.2", "Before the pump is energized, send a start signal to the UV system.", "D02 §2.2", "UV start sent"),
    step(
      "pew-uv-ready",
      "2.2",
      "Wait for the UV Ready signal. The specification says this takes approximately 2 minutes. The system must be flooded; flow is not required to start.",
      "D02 §2.2",
      "UV Ready",
    ),
    step(
      "pew-uv-divert",
      "2.2",
      "Energize a path from the tank through the system so flow is initially diverted back to the surge tank.",
      "D02 §2.2",
      "divert path energized",
    ),
    step(
      "pew-uv-pump",
      "2.2",
      "Energize SIY-51001-001 and control it to the pressure at PIT-51001-005. Send FIT-51001-002 to the UV system.",
      "D02 §2.2",
      "pump running",
    ),
    step(
      "pew-uv-100",
      "2.2",
      "After Ready, divert a minimum of 100 gallons through the system back to the surge tank before any water is fed forward.",
      "D02 §2.2",
      "100 gallons diverted",
    ),
  ],
});

const pewFlush = sequence({
  id: "pew-full-flush",
  catalogId: "D02-2.3",
  documentId: "D02",
  title: "Full System Flush",
  titleSource: "D02 §2.3.1",
  from: ["UV startup complete"],
  fromSource: "D02 §2.3.1",
  completesIn: "ready for production",
  completesSource: "D02 §2.3.1",
  steps: [
    step(
      "pew-2.3.1",
      "2.3.1",
      "After UV start-up, run a full system flush to remove sanitizer left from a CIP.",
      "D02 §2.3.1",
      "flush started",
    ),
    step(
      "pew-2.3.2",
      "2.3.2",
      "Feed forward and energize a path to drain on the CIPR manifold. See table 1.",
      "D02 §2.3",
      "drain path energized",
      "medium",
      "The 350 gallon flush sentences follow §2.3.1. Later subsection numbers are printed out of order around the Production heading.",
    ),
    step(
      "pew-2.3.3",
      "2.3.3",
      "Continue until 350 gallons have been fed forward, enough to replace the PEW system volume with UV-treated water.",
      "D02 §2.3.1",
      "350 gallons flushed",
      "medium",
      "The 350 gallon figure is in the flush paragraph. The subsection number 2.3.3 is not printed on that sentence.",
    ),
    step(
      "pew-2.3.4",
      "2.3.4",
      "During the flush, pulse the drop to VG-50752. See table 1.",
      "D02 §2.3",
      "drop pulsed",
      "medium",
      "The pulse sentence is in the flush paragraph. Its subsection number is not printed on the sentence.",
    ),
    step(
      "pew-2.3.5",
      "2.3.5",
      "When the flush is complete, de-energize the path to drain. The system is charged and ready for production.",
      "D02 §2.3",
      "drain closed",
      "medium",
      "The ready-for-production sentence is in the flush paragraph. Its subsection number is not printed on the sentence.",
    ),
  ],
});

const pewForward = sequence({
  id: "pew-feed-forward",
  catalogId: "D02-2.4",
  documentId: "D02",
  title: "Feeding Forward",
  titleSource: "D02 §2.4.2",
  from: ["ready for production", "Standby"],
  fromSource: "D02 §2.4.2.1",
  completesIn: "Feeding Forward",
  completesSource: "D02 §2.4.2.1",
  steps: [
    step(
      "pew-2.4.2.1",
      "2.4.2.1",
      "When there is demand, change the valve path to feed forward to the PEW header. Energize FV-51001-006.",
      "D02 §2.4.2.1",
      "FV-51001-006 energized",
    ),
    step(
      "pew-2.4.2.2",
      "2.4.2.2",
      "Control the pump to the feed-forward pressure setpoint required for water pushing. The setpoint number is not printed.",
      "D02 §2.4.2.2",
      "feed-forward pressure holding",
    ),
    step(
      "pew-2.4.2.6",
      "2.4.2.6",
      "Do not report the UV system ready unless the dosage is up to PMO standards.",
      "D02 §2.4.2.6",
      "dose at PMO",
    ),
  ],
});

const fillerInitialDrain = sequence({
  id: "filler-initial-drain",
  catalogId: "D01-2.3",
  documentId: "D01",
  title: "Step 1: Initial Drain",
  titleSource: "D01 §2.3",
  from: ["Cleaned and Sanitized"],
  fromSource: "D01 §2.11.8.2",
  completesIn: "initial drain complete",
  completesSource: "D01 §2.3.3",
  steps: [
    step("fd-2.3.1", "2.3.1", "If the origin path needs a product push, open the silo drain and the origin drain on the valve group. See table 1.", "D01 §2.3.1", "origin drains open"),
    step("fd-2.3.2", "2.3.2", "If the destination path needs a product push, open the valve-group destination drain and the filler drain. See table 2.", "D01 §2.3.2", "destination drains open"),
    step("fd-2.3.3", "2.3.3", "Start a TBD timer. When it expires, de-energize valves that the next step will not use.", "D01 §2.3.3", "drain timer expired"),
  ],
});

const fillerPushToFiller = sequence({
  id: "filler-push-to-filler",
  catalogId: "D01-2.5",
  documentId: "D01",
  title: "Step 3: Product Push to Filler",
  titleSource: "D01 §2.5",
  from: ["product at valve group"],
  fromSource: "D01 §2.5",
  completesIn: "product at filler",
  completesSource: "D01 §2.5.4",
  steps: [
    step("ff-2.5.1", "2.5.1", "Monitor the turbidity meter on the filler inlet.", "D01 §2.5.1", "filler turbidity watched"),
    step("ff-2.5.2", "2.5.2", "Energize the filler drain so flow is forced around the straight leg first. See table 4.", "D01 §2.5.2", "straight leg selected"),
    step("ff-2.5.3", "2.5.3", "When the straight-leg timer expires, force flow through the valved leg. The timer is calibrated on site and no duration is printed.", "D01 §2.5.3", "valved leg selected"),
    step("ff-2.5.4", "2.5.4", "When turbidity sees product, open a path to feed forward into the filler.", "D01 §2.5.4", "feeding filler"),
    step("ff-2.5.5", "2.5.5", "A start-up total mass backs up the turbidity meter and stops the push if turbidity fails. The mass is not printed.", "D01 §2.5.5", "backup mass armed"),
  ],
});

const fillerPewVg = sequence({
  id: "filler-pew-vg-to-filler",
  catalogId: "D01-2.6",
  documentId: "D01",
  title: "Step 4: PEW Push from Valve Group to Filler",
  titleSource: "D01 §2.6",
  from: ["product at filler"],
  fromSource: "D01 §2.6",
  completesIn: "PEW at filler",
  completesSource: "D01 §2.6.5",
  steps: [
    step("pv-2.6.1", "2.6.1", "Energize the PEW inlet path and the mixproof valves on the valve group. See table 8.", "D01 §2.6.1", "PEW inlet energized"),
    step("pv-2.6.2", "2.6.2", "Energize the destination path into the filler if it is not already energized. See table 8.", "D01 §2.6.2", "filler path energized"),
    step("pv-2.6.3", "2.6.3", "When filler-inlet turbidity sees PEW, allow a TBD mass to the filler, then divert that path to drain.", "D01 §2.6.3", "PEW diverted to drain"),
    step("pv-2.6.4", "2.6.4", "Start a timer to flush the line to drain. The duration is not printed.", "D01 §2.6.4", "flush timer started"),
    step("pv-2.6.5", "2.6.5", "When the timer expires, energize a drain path, run a post-flush drain timer, and return devices to their normal state. See table 2.", "D01 §2.6.5", "devices restored"),
    step(
      "pv-2.6.6",
      "2.6.6",
      "A start-up total mass backs up the turbidity meter. The sentence says that mass changes the path from drain to filler.",
      "D01 §2.6.6",
      "backup mass armed",
      "medium",
      "§2.6.3 diverts from the filler to drain when turbidity sees PEW. §2.6.6 says the backup mass changes the path from drain to filler. Both sentences are kept. The conflict is not resolved.",
    ),
  ],
});

const fillerPewSilo = sequence({
  id: "filler-pew-silo-to-vg",
  documentId: "D01",
  title: "Step 5: PEW Push from Silo to Valve Group",
  titleSource: "D01 §2.7",
  from: ["product at valve group"],
  fromSource: "D01 §2.7",
  completesIn: "PEW at valve group",
  completesSource: "D01 §2.7.7",
  steps: [
    step("ps-2.7.1", "2.7.1", "Energize the path that pushes PEW into the transfer line at the silo.", "D01 §2.7", "silo PEW path energized", "medium", "The first PEW-from-silo sentence is printed above a damaged number. It is kept as §2.7 and is not given a guessed subsection."),
    step("ps-2.7.2", "2.7.2", "At VG-50752, drain through the straight leg of the recirc loop up to the mixproof.", "D01 §2.7.2", "straight leg draining"),
    step("ps-2.7.3", "2.7.3", "Control the transfer pump to the TBD PEW push pressure using the discharge pressure transmitter. See table 7.", "D01 §2.7.3", "pump at PEW pressure"),
    step("ps-2.7.4", "2.7.4", "When valve-group turbidity sees PEW, allow the straight-leg mass, then the TBD valved-leg mass.", "D01 §2.7.4", "both legs pushed"),
    step("ps-2.7.5", "2.7.5", "Close the destination paths and open the valve-group drain. See tables 9 and 10.", "D01 §2.7.5", "drain open"),
    step("ps-2.7.6", "2.7.6", "Start a TBD flush timer.", "D01 §2.7.6", "flush timer expired"),
    step("ps-2.7.7", "2.7.7", "Then run a post-flush drain timer and return devices to their normal state. See table 1.", "D01 §2.7.7", "devices restored"),
    step("ps-2.7.8", "2.7.8", "A total milk mass past the flow meter backs up the turbidity meter. The mass is not printed.", "D01 §2.7.8", "backup mass armed"),
  ],
});

const fillerChangeover = sequence({
  id: "filler-changeover",
  catalogId: "D01-2.8",
  documentId: "D01",
  title: "Step 6: Product-to-Product Change Over",
  titleSource: "D01 §2.8",
  from: ["product at valve group"],
  fromSource: "D01 §2.8.1",
  completesIn: "new product at filler",
  completesSource: "D01 §2.8.5",
  steps: [
    step("fc-2.8.1", "2.8.1", "The operator initiates the product push to the valve group and the product push to the filler.", "D01 §2.8.1", "operator started pushes"),
    step("fc-2.8.2", "2.8.2", "Only one filler path may be open. If another filler is already pulling the destination silo, stop that path.", "D01 §2.8.2", "single filler path"),
    step("fc-2.8.3", "2.8.3", "Open the new silo's mixproof, push the straight leg for a TBD mass, then push the valved leg to the filler.", "D01 §2.8.3", "both legs charged"),
    step("fc-2.8.4", "2.8.4", "When the filler calls for product and inlet turbidity sees the new product, tell the operator and close the filler inlet shutoff.", "D01 §2.8.4", "filler inlet closed"),
    step("fc-2.8.5", "2.8.5", "The operator may then request feed-forward into the filler surge tank.", "D01 §2.8.5", "feed-forward requested"),
    step("fc-2.8.6", "2.8.6", "A start-up total mass backs up turbidity and closes the inlet shutoff if turbidity fails. The mass is not printed.", "D01 §2.8.6", "backup mass armed"),
    step("fc-2.8.7", "2.8.7", "If the changeover does not work on site, the program will be altered to flush between products. That alteration is not specified here.", "D01 §2.8.7", "on-site note recorded"),
  ],
});

const fillerHold = sequence({
  id: "filler-transfer-hold",
  catalogId: "D01-2.9",
  documentId: "D01",
  title: "Transfer Hold",
  titleSource: "D01 §2.9",
  from: ["product at filler", "product at valve group"],
  fromSource: "D01 §2.9.1",
  completesIn: "Transfer Hold",
  completesSource: "D01 §2.9.1.3",
  steps: [
    step("fh-2.9.1.1", "2.9.1.1", "Communicate the hold on the HMI.", "D01 §2.9.1.1", "hold shown"),
    step("fh-2.9.1.2", "2.9.1.2", "Stop the transfer pump.", "D01 §2.9.1.2", "pump stopped"),
    step("fh-2.9.1.3", "2.9.1.3", "After the pump stops, close the recirculation valves on the valve group. See table 11.", "D01 §2.9.1.3", "recirc valves closed"),
  ],
});

const fillerPushToValveGroup = sequence({
  id: "filler-push-to-valve-group",
  catalogId: "D01-2.4",
  documentId: "D01",
  title: "Step 2: Product Push to Valve Group",
  titleSource: "D01 §2.4",
  from: ["Cleaned and Sanitized"],
  fromSource: "D01 §2.11.8.2",
  completesIn: "product at valve group",
  completesSource: "D01 §2.4.5",
  steps: [
    step("f24-2.4.1", "2.4.1", "Monitor the turbidity meter at the valve group. See table 3.", "D01 §2.4.1", "turbidity watched"),
    step("f24-2.4.2", "2.4.2", "Energize the path to drain at the valve group for the selected silo and filler. See table 3.", "D01 §2.4.2", "drain path energized"),
    step("f24-2.4.3", "2.4.3", "Start the transfer pump to the TBD pressure setpoint, using the discharge pressure transmitter. See table 7.", "D01 §2.4.3", "pump at setpoint"),
    step("f24-2.4.4", "2.4.4", "When turbidity sees product, start a delay so product reaches the drain valve on the loop. The delay depends on silo level.", "D01 §2.4.4", "delay elapsed"),
    step("f24-2.4.5", "2.4.5", "De-energize the drain valve when the timer expires.", "D01 §2.4.5", "drain closed"),
    step("f24-2.4.6", "2.4.6", "A maximum drain-open timer, also depending on silo level, backs up the turbidity meter. No duration is printed.", "D01 §2.4.6", "backup timer armed"),
  ],
});

const slurrySugar = sequence({
  id: "slurry-sugar",
  catalogId: "D08-2.2",
  documentId: "D08",
  title: "Step 1: Sugar Addition",
  titleSource: "D08 §2.2",
  from: ["Cleaned and Sanitized"],
  fromSource: "D08 §2.8.10",
  completesIn: "sugar addition complete",
  completesSource: "D08 §2.2.9",
  steps: [
    step(
      "sg-2.2.1",
      "2.2.1",
      "Energize the valve path from the sugar silo to the mixer. The sentence says table 4. Table 4 is titled Sweep Agitator; Table 1 is titled Sugar Addition Path.",
      "D08 §2.2.1",
      "sugar path energized",
      "medium",
      "§2.2.1 cites table 4. The sugar-path devices are under Table 1. The printed table number is not changed.",
    ),
    step("sg-2.2.2", "2.2.2", "Monitor mixer load cells against the recipe weight setpoint for the addition. See table 2.", "D08 §2.2.2", "load cells watched"),
    step(
      "sg-2.2.3",
      "2.2.3",
      "Energize the liquid sugar silo pump SIY-30301-001 in a PID loop with PIT-30301-001 to a TBD pressure setpoint. See table 1. Sugar temperature control is in a specification that was not supplied.",
      "D08 §2.2.3",
      "sugar pump running",
    ),
    step("sg-2.2.4", "2.2.4", "Totalize sugar on FIT-30501-001.", "D08 §2.2.4", "sugar totalizer running"),
    step(
      "sg-2.2.5",
      "2.2.5",
      "Wait until sugar mass is within 15% (adjustable) of the recipe setpoint so a final correction can follow the powder addition.",
      "D08 §2.2.5",
      "sugar within 15%",
    ),
    step("sg-2.2.6", "2.2.6", "Open the high-shear seal-flush solenoid and wait for the flow switch. The agitator is interlocked with that switch. See table 3.", "D08 §2.2.6", "seal flush flowing"),
    step("sg-2.2.7", "2.2.7", "When the flow switch reports flow, start the high shear agitator and the sweep agitator. See tables 3 and 4.", "D08 §2.2.7", "agitators running"),
    step("sg-2.2.8", "2.2.8", "Proceed to chocolate powder addition.", "D08 §2.2.8", "powder step released"),
    step("sg-2.2.9", "2.2.9", "After powder is added, add the remaining sugar proportional to the powder that was actually added.", "D08 §2.2.9", "sugar correction added"),
  ],
});

const slurryPowder = sequence({
  id: "slurry-powder",
  documentId: "D08",
  title: "Step 2: Chocolate Powder Addition",
  titleSource: "D08 §2.3",
  from: ["sugar addition complete"],
  fromSource: "D08 §2.2.8",
  completesIn: "powder addition complete",
  completesSource: "D08 §2.3.6",
  steps: [
    step("pw-2.3.1", "2.3.1", "Monitor mixer load cells for the recipe change in weight for the powder addition. See table 2.", "D08 §2.3.1", "powder weight watched"),
    step("pw-2.3.2", "2.3.2", "Open the bulk-bag diverter solenoid toward the selected mixer and confirm the proximity switch. See table 5.", "D08 §2.3.2", "diverter confirmed"),
    step("pw-2.3.3.1", "2.3.3.1", "Start the bulk bag unloader vibrating motor SIY-30401-002.", "D08 §2.3.3.1", "vibrator running"),
    step(
      "pw-2.3.3.2",
      "2.3.3.2",
      "Start the hopper agitator SIY-30401-001 and auger SC-30401-001, start the dust collector printed as SIY-30401-001, and open FV-30401-004.",
      "D08 §2.3.3.2",
      "hopper running",
      "low",
      "The agitator and the dust collector are both printed as SIY-30401-001. The duplicate tag is not corrected.",
    ),
    step("pw-2.3.3.3", "2.3.3.3", "Pulse air to the massagers through FV-30401-002 and FV-30401-003.", "D08 §2.3.3.3", "massagers pulsing"),
    step("pw-2.3.3.4", "2.3.3.4", "VFD and air-pulse setpoints are determined during start-up. No figures are printed.", "D08 §2.3.3.4", "setpoints left for start-up"),
    step(
      "pw-2.3.4",
      "2.3.4",
      "If the unloader is running and the load cells do not change for a TBD time, alarm for a blockage.",
      "D08 §2.3.4",
      "blockage alarm armed",
      "medium",
      "Numbers 2.3.4 through 2.3.7 are printed as a block before the paragraphs. This is the no-change alarm paragraph.",
    ),
    step("pw-2.3.5", "2.3.5", "When the powder recipe setpoint is reached, deactivate the bulk bag unloader.", "D08 §2.3.5", "unloader stopped", "medium", "Assigned in paragraph order after the 2.3.4–2.3.7 number block."),
    step("pw-2.3.6", "2.3.6", "Correct the powder amount with more sugar. The recipe may be slightly over or under.", "D08 §2.3.6", "sugar correction queued", "medium", "Assigned in paragraph order after the 2.3.4–2.3.7 number block."),
    step("pw-2.3.7.1", "2.3.7.1", "For run-out, the operator closes the manual iris valve on the bulk bag unloader.", "D08 §2.3.7.1", "iris closed"),
    step("pw-2.3.7.2", "2.3.7.2", "When LSL-30401-001 reports low level, run a timer until the system is empty, then de-activate the unloader. The timer duration is not printed.", "D08 §2.3.7.2", "run-out complete"),
  ],
});

const slurryMix = sequence({
  id: "slurry-mix",
  catalogId: "D08-2.4",
  documentId: "D08",
  title: "Step 3: Mixing and Maintaining Temperature",
  titleSource: "D08 §2.4",
  from: ["powder addition complete"],
  fromSource: "D08 §2.4.1",
  completesIn: "QA Required",
  completesSource: "D08 §2.4.6",
  completesConfidence: "low",
  completesDoubt: "The QA sentence is partly garbled. QA Required and the sample collection are readable.",
  steps: [
    step("mx-2.4.1", "2.4.1", "Both agitators run after the initial sugar addition and while powder is added.", "D08 §2.4.1", "agitators mixing"),
    step("mx-2.4.2", "2.4.2", "After ingredient addition, start a mixing timer. The duration is not printed.", "D08 §2.4.2", "mixing timer started"),
    step(
      "mx-2.4.3",
      "2.4.3",
      "If mixer temperature drops below the setpoint, target 140F, energize the high shear agitator to add heat. See table 3.",
      "D08 §2.4.3",
      "temperature at target",
    ),
    step("mx-2.4.4", "2.4.4", "When the mixing timer has expired and the target temperature is reached, whichever is last, turn the high shear agitator off and leave the sweep agitator at its setpoint.", "D08 §2.4.4", "sweep holding suspension"),
    step("mx-2.4.5", "2.4.5", "After the batch is mixed, energize the high shear agitator only as required to hold the target temperature.", "D08 §2.4.5", "temperature maintenance armed"),
    step(
      "mx-2.4.6",
      "2.4.6",
      "There is a maximum temperature that interlocks the high shear agitator. Setpoint TBD. TBD.",
      "D08 §2.4.6",
      "high-temperature interlock noted",
      "medium",
      "The sentence prints Setpoint TBD. TBD. The second TBD has no separate name.",
    ),
    step(
      "mx-2.4.6-qa",
      "2.4.6",
      "The batch undergoes a QA approval process and the mixer status changes to QA Required. The operator collects a sample and brings it to the lab.",
      "D08 §2.4.6",
      "sample taken to lab",
      "low",
      "The surrounding sentence is garbled ('mixing timer. expir 25', 'Willheed', 'willichanpe'). Only the QA Required status and the sample sentence are encoded.",
    ),
  ],
});

const slurryFlush = sequence({
  id: "slurry-mixer-flush",
  catalogId: "D08-2.6",
  documentId: "D08",
  title: "Mixer Flush",
  titleSource: "D08 §2.6",
  from: ["QA Required", "Batch Ready", "Batch Expired"],
  fromSource: "D08 §2.6.1",
  completesIn: "mixer flushed",
  completesSource: "D08 §2.6.5",
  steps: [
    step("mf-2.6.1", "2.6.1", "The operator starts a hot water flush from the HMI.", "D08 §2.6.1", "flush requested"),
    step("mf-2.6.2", "2.6.2", "Refuse the flush if another hot water push is active, if this mixer is transferring, or if either mixer is in CIP.", "D08 §2.6.2", "flush permissive passed"),
    step("mf-2.6.3", "2.6.3", "Energize a path to drain, the hot water inlet, and the path to the mixer inlet. Flush the inlet for a TBD time. See table 7.", "D08 §2.6.3", "inlet flush complete"),
    step("mf-2.6.4", "2.6.4", "Then flush the sprayballs for a TBD time. See table 7.", "D08 §2.6.4", "sprayball flush complete"),
    step("mf-2.6.5", "2.6.5", "De-energize the valves that were opened for the flush.", "D08 §2.6.5", "flush valves closed"),
  ],
});

const chargeHtst = sequence({
  id: "slurry-charge-htst",
  catalogId: "D09-2.3",
  documentId: "D09",
  title: "Step 1: Slurry Line Charge to HTST",
  titleSource: "D09 §2.3",
  from: ["Batch Ready"],
  fromSource: "D09 §2.2",
  completesIn: "line charged to HTST",
  completesSource: "D09 §2.3.6",
  steps: [
    step("sc-2.3.1", "2.3.1", "Open a path to drain from the mixer to the low-point drain at the HTST. See table 3.", "D09 §2.3.1", "drain path open"),
    step("sc-2.3.2", "2.3.2", "Open the slurry-pump seal-flush solenoid and wait for the flow switch. The pump is interlocked with that switch. See table 1.", "D09 §2.3.2", "seal flush flowing"),
    step("sc-2.3.3", "2.3.3", "Start the slurry pump at the line-charge flow setpoint. The setpoint number is not printed in this sentence.", "D09 §2.3.3", "pump at charge flow"),
    step("sc-2.3.4", "2.3.4", "Monitor the HTST slurry mass flow meter for slurry arrival.", "D09 §2.3.4", "meter watched"),
    step("sc-2.3.5", "2.3.5", "When the meter sees slurry, allow a TBD mass to pass so slurry reaches the injection valve.", "D09 §2.3.5", "TBD mass passed"),
    step("sc-2.3.6", "2.3.6", "De-energize the drain valve, stop the pump, and wait for the HTST injection signal.", "D09 §2.3.6", "waiting for HTST"),
    step("sc-2.3.7", "2.3.7", "As a backup, allow a start-up weight change on the mixer load cells. The weight is not printed.", "D09 §2.3.7", "load-cell backup armed"),
  ],
});

const chargeVg = sequence({
  id: "slurry-charge-vg",
  catalogId: "D09-2.4",
  documentId: "D09",
  title: "Step 2: Slurry Line Charge to Valve Group",
  titleSource: "D09 §2.4",
  from: ["line charged to HTST"],
  fromSource: "D09 §2.4.1",
  completesIn: "line charged to valve group",
  completesSource: "D09 §2.4.8",
  steps: [
    step("vg-2.4.1", "2.4.1", "Run this step while another batch is already transferring, when that mixer's load cells fall to a TBD value.", "D09 §2.4.1", "secondary batch due"),
    step("vg-2.4.2", "2.4.2", "Open the slurry valve-group drain. See table 4.", "D09 §2.4.2", "valve-group drain open"),
    step("vg-2.4.3", "2.4.3", "Open the seal-flush solenoid and wait for the flow switch before the pump can run. See table 1.", "D09 §2.4.3", "seal flush flowing"),
    step("vg-2.4.4", "2.4.4", "Start the slurry pump at a TBD line-charge flow setpoint.", "D09 §2.4.4", "pump running"),
    step("vg-2.4.5", "2.4.5", "Use the start-up mass from the mixer load cells as the charge to the valve group.", "D09 §2.4.5", "charge mass defined"),
    step("vg-2.4.6", "2.4.6", "Start a backup timer sized to push slurry up to the valve group. The duration is not printed.", "D09 §2.4.6", "backup timer started"),
    step("vg-2.4.7", "2.4.7", "When the timer expires or the TBD mass has left the tank, whichever comes first, close the drain and wait until the previous batch is done.", "D09 §2.4.7", "waiting for previous batch"),
    step("vg-2.4.8", "2.4.8", "Open the mixproof from the charged line and close the mixproof from the other mixer.", "D09 §2.4.8", "source mixproof switched"),
    step("vg-2.4.9", "2.4.9", "The HTST program sets the slurry flow setpoint from milk flow. Control the pump in a PID loop with the HTST slurry mass meter.", "D09 §2.4.9", "PID dosing"),
  ],
});

const hotWaterVg = sequence({
  id: "slurry-hot-water-to-vg",
  catalogId: "D09-2.5",
  documentId: "D09",
  title: "Step 3: Hot Water Flush to Valve Group",
  titleSource: "D09 §2.5",
  from: ["line charged to valve group"],
  fromSource: "D09 §2.5.1",
  completesIn: "pump flushed to valve group",
  completesSource: "D09 §2.5.6",
  steps: [
    step("hw-2.5.1", "2.5.1", "At the end of a batch, flush the pump only when another batch is queued and the operator did not de-select the flush.", "D09 §2.5.1", "flush required"),
    step("hw-2.5.2", "2.5.2", "Energize the hot water inlet valve.", "D09 §2.5.2", "hot water inlet open"),
    step("hw-2.5.3", "2.5.3", "Energize the path into the slurry line and a drain at the valve group. See table 5.", "D09 §2.5.3", "flush path energized"),
    step("hw-2.5.4", "2.5.4", "Open the seal-flush solenoid and wait for the flow switch. See table 1.", "D09 §2.5.4", "seal flush flowing"),
    step("hw-2.5.5", "2.5.5", "Start the slurry pump at a TBD water-push pressure setpoint.", "D09 §2.5.5", "pump at pressure"),
    step("hw-2.5.6", "2.5.6", "Start a countdown timer calibrated to flush water out through the slurry valve group. The duration is not printed.", "D09 §2.5.6", "flush timer expired"),
  ],
});

const hotWaterHtst = sequence({
  id: "slurry-hot-water-to-htst",
  catalogId: "D09-2.6",
  documentId: "D09",
  title: "Step 4: Hot Water Push to HTST",
  titleSource: "D09 §2.6",
  from: ["line charged to HTST"],
  fromSource: "D09 §2.6.1",
  completesIn: "slurry line pushed to HTST",
  completesSource: "D09 §2.6.10",
  steps: [
    step("hh-2.6.1", "2.6.1", "Energize the valve-group mixproof to the relevant HTST.", "D09 §2.6.1", "mixproof energized"),
    step("hh-2.6.2", "2.6.2", "Energize the path that pushes hot water into the slurry transfer line. See table 6.", "D09 §2.6.2", "hot water path energized"),
    step("hh-2.6.3", "2.6.3", "Open the seal-flush solenoid and wait for the flow switch. The pump is interlocked with that switch.", "D09 §2.6.3", "seal flush flowing"),
    step("hh-2.6.4", "2.6.4", "Start the slurry pump at a TBD water-push pressure. See table 1.", "D09 §2.6.4", "pump at pressure"),
    step("hh-2.6.5", "2.6.5", "Monitor the mass flow meter for the density change when water arrives at the HTST.", "D09 §2.6.5", "density change seen"),
    step(
      "hh-2.6.6",
      "2.6.6",
      "When the mass meter sees water, close the slurry injection valve and open the low-point drain at the HTST.",
      "D09 §2.6.6",
      "injection closed and drain open",
      "low",
      "The sentence is followed by the fragment 'Star'. Subsections 2.6.7 through 2.6.9 are not in the scan.",
    ),
    step(
      "hh-2.6.10",
      "2.6.10",
      "A total mass allowed past the meter backs up the density change. The mass is not printed.",
      "D09 §2.6.10",
      "backup mass armed",
    ),
  ],
});

const slurryDosing = sequence({
  id: "slurry-dosing",
  catalogId: "D09-2.2",
  documentId: "D09",
  title: "Chocolate Slurry Dosing",
  titleSource: "D09 §2.2",
  from: ["Batch Ready"],
  fromSource: "D09 §2.2.1",
  completesIn: "slurry dosing",
  completesSource: "D09 §2.2",
  steps: [
    step("sd-2.2.1", "2.2.1", "When an HTST is set to run chocolate, the operator queues the mixer that has a batch ready.", "D09 §2.2.1", "mixer queued"),
    step(
      "sd-2.2-sanitary",
      "2.2",
      "If both the origin path and the destination path are Cleaned and Sanitized, run the line charge to the HTST.",
      "D09 §2.2",
      "paths sanitary",
      "medium",
      "This sentence follows a block of skipped subsection numbers. It is kept under §2.2 and is not given one of those numbers.",
    ),
    step(
      "sd-2.2-inject",
      "2.2",
      "After the line charge, the HTST energizes the slurry injection valve and the pump follows the HTST flow setpoint in a PID loop with the slurry mass meter.",
      "D09 §2.2",
      "injection valve open",
      "medium",
      "Kept under §2.2. The subsection number is not printed on this sentence.",
    ),
    step(
      "sd-2.2-minimum",
      "2.2",
      "Stop pulling from a mixer at a TBD minimum slurry weight so air cannot enter the pump.",
      "D09 §2.2",
      "minimum weight held",
      "medium",
      "Kept under §2.2. The minimum weight is printed as TBD.",
    ),
    step(
      "sd-2.2-relief",
      "2.2",
      "Alarm if the relief valve loses closed feedback. See table 2.",
      "D09 §2.2",
      "relief feedback watched",
      "medium",
      "Kept under §2.2. The relief pressure setpoint is determined during start-up and is not printed.",
    ),
    step(
      "sd-2.2-pressure",
      "2.2",
      "If discharge pressure is unacceptable and the relief valve is still closed, shut down the slurry pump and alarm.",
      "D09 §2.2",
      "pump stopped",
      "medium",
      "Kept under §2.2. Unacceptable pressure is not given a number.",
    ),
  ],
});

const fillerLineFlush = sequence({
  id: "filler-line-flush",
  catalogId: "D01-2.10",
  documentId: "D01",
  title: "Line Flush",
  titleSource: "D01 §2.10",
  from: ["Idle", "Expired"],
  fromSource: "D01 §2.10.2",
  completesIn: "line flushed",
  completesSource: "D01 §2.10.2",
  steps: [
    step("fl-2.10.1", "2.10.1", "If the line is Idle and no transfer is active, the HMI offers a button to recover product to a destination.", "D01 §2.10.1", "recover offered"),
    step("fl-2.10.2", "2.10.2", "If the line is Idle or Expired, the HMI offers a flush to drain on a TBD timer. After that flush the line can transfer again unless it requires CIP.", "D01 §2.10.2", "flush timer expired"),
  ],
});

const htstLineFlush = sequence({
  id: "htst-xfer-line-flush",
  documentId: "D07",
  title: "Line Flush",
  titleSource: "D07 §2.10",
  from: ["Idle", "Expired"],
  fromSource: "D07 §2.10.2",
  completesIn: "line flushed",
  completesSource: "D07 §2.10.2",
  steps: [
    step("xl-2.10.1", "2.10.1", "If the line to a silo is idle and no transfer is active, the HMI offers recovery of product to a destination.", "D07 §2.10.1", "recover offered", "medium", "OCR prints /dle for Idle."),
    step("xl-2.10.2", "2.10.2", "If the line is Idle or Expired, the HMI offers a flush to drain on a TBD timer.", "D07 §2.10.2", "flush timer expired"),
  ],
});

export const areaSequences: Sequence[] = [
  pewStartup,
  pewFlush,
  pewForward,
  fillerPushToValveGroup,
  fillerInitialDrain,
  fillerPushToFiller,
  fillerPewVg,
  fillerPewSilo,
  fillerChangeover,
  fillerHold,
  sequence({
    id: "htst-xfer-initial-drain",
    documentId: "D07",
    title: "Step 1: Initial Drain",
    titleSource: "D07 §2.3",
    from: ["Cleaned and Sanitized"],
    fromSource: "D07 §2.3.1",
    completesIn: "initial drain complete",
    completesSource: "D07 §2.3.3",
    steps: [
      step("xd-2.3.1", "2.3.1", "If a product push to the valve group is required, open a drain on the origin recirc loop. See table 1.", "D07 §2.3.1", "origin drain open"),
      step("xd-2.3.2", "2.3.2", "If a product push to the silo is required, open the destination drain and a silo drain. If the silo is empty, also open the silo discharge. See table 2.", "D07 §2.3.2", "destination drain open"),
      step("xd-2.3.3", "2.3.3", "When the timer expires, de-energize valves that the following steps will not use. The timer-start sentence was not found.", "D07 §2.3.3", "drain timer expired", "medium", "§2.3.3 says when the timer expires. The sentence that starts the timer is not in the scan."),
    ],
  }),
  sequence({
    id: "htst-xfer-push-to-vg",
    catalogId: "D07-2.4",
    documentId: "D07",
    title: "Step 2: Product Push to Valve Group",
    titleSource: "D07 §2.4",
    from: ["initial drain complete"],
    fromSource: "D07 §2.4",
    completesIn: "product at valve group",
    completesSource: "D07 §2.4.3",
    steps: [
      step("xv-2.4.1", "2.4.1", "Monitor the turbidity meter at the valve group. The sentence prints tab/e 3.", "D07 §2.4.1", "turbidity watched", "medium", "OCR prints tab/e 3. Read as table 3."),
      step("xv-2.4.2", "2.4.2", "Energize a drain path so product pushes around the valved leg up to the drain valve. See table 3.", "D07 §2.4.2", "valved leg draining"),
      step("xv-2.4.3", "2.4.3", "When turbidity sees product, allow a TBD mass on the HTST discharge meter, then feed forward and de-energize the drain.", "D07 §2.4.3", "feeding forward"),
      step("xv-2.4.4", "2.4.4", "A start-up total amount from each HTST backs up turbidity. The amount is not printed.", "D07 §2.4.4", "backup amount armed"),
    ],
  }),
  sequence({
    id: "htst-xfer-push-to-silo",
    documentId: "D07",
    title: "Step 3: Product Push to Silo",
    titleSource: "D07 §2.5",
    from: ["product at valve group"],
    fromSource: "D07 §2.5",
    completesIn: "product in silo",
    completesSource: "D07 §2.5.3",
    steps: [
      step("xs-2.5.1", "2.5.1", "Monitor the turbidity meter at the silo. See table 5.", "D07 §2.5.1", "silo turbidity watched"),
      step("xs-2.5.2", "2.5.2", "Push the straight leg, then the valved leg. The two masses are determined during start-up. See tables 4 and 5.", "D07 §2.5.2", "both legs pushed"),
      step("xs-2.5.3", "2.5.3", "When silo turbidity sees product, allow a TBD mass and then feed forward into the silo.", "D07 §2.5.3", "feeding silo"),
      step("xs-2.5.4", "2.5.4", "A set mass past the flow meter backs up turbidity before the path changes. The mass is not printed.", "D07 §2.5.4", "backup mass armed"),
    ],
  }),
  sequence({
    id: "htst-xfer-pew-vg-to-silo",
    documentId: "D07",
    title: "Step 4: PEW Push from Valve Group to Silo",
    titleSource: "D07 §2.6",
    from: ["product in silo"],
    fromSource: "D07 §2.6.1",
    completesIn: "PEW pushed to silo",
    completesSource: "D07 §2.6.6",
    steps: [
      step("xp-2.6.1", "2.6.1", "The product mixproof between origin and destination must be closed before this push.", "D07 §2.6.1", "product mixproof closed"),
      step("xp-2.6.2", "2.6.2", "Energize the PEW inlet and the PEW mixproof. See table 8.", "D07 §2.6.2", "PEW inlet energized"),
      step("xp-2.6.3", "2.6.3", "Feed forward into the silo through the straight leg first. See table 8.", "D07 §2.6.3", "straight leg selected"),
      step("xp-2.6.4", "2.6.4", "When silo turbidity sees water, allow a TBD amount on the PEW mag meter, then close the silo inlet and open a silo drain.", "D07 §2.6.4", "silo draining"),
      step("xp-2.6.5", "2.6.5", "Flush to drain for TBD seconds.", "D07 §2.6.5", "flush timer expired"),
      step("xp-2.6.6", "2.6.6", "Then run a post-flush drain timer and return devices to their normal state. See table 2.", "D07 §2.6.6", "devices restored"),
      step("xp-2.6.7", "2.6.7", "A set water volume on the mag meter backs up turbidity. The volume is not printed.", "D07 §2.6.7", "backup volume armed"),
    ],
  }),
  sequence({
    id: "htst-xfer-pew-htst-to-vg",
    documentId: "D07",
    title: "Step 5: PEW Push from HTST to Valve Group",
    titleSource: "D07 §2.7",
    from: ["Production", "Water Recirculation"],
    fromSource: "D07 §2.2",
    completesIn: "PEW at valve group",
    completesSource: "D07 §2.7.4",
    steps: [
      step("xh-2.7.1", "2.7.1", "Push the straight leg, then the valved leg. The water masses are determined during start-up. See table 9.", "D07 §2.7.1", "both legs pushed"),
      step("xh-2.7.2", "2.7.2", "When valve-group turbidity sees water, allow a TBD mass, then de-energize the silo path and energize the drain. See table 10.", "D07 §2.7.2", "drain energized"),
      step("xh-2.7.3", "2.7.3", "Flush for TBD seconds.", "D07 §2.7.3", "flush timer expired"),
      step("xh-2.7.4", "2.7.4", "Then run a post-flush drain timer. See table 1.", "D07 §2.7.4", "post-flush complete"),
      step("xh-2.7.5", "2.7.5", "A set mass backs up turbidity before the path changes. The mass is not printed.", "D07 §2.7.5", "backup mass armed"),
    ],
  }),
  sequence({
    id: "htst-xfer-changeover",
    catalogId: "D07-2.8",
    documentId: "D07",
    title: "Step 6: Product-To-Product Changeover",
    titleSource: "D07 §2.8",
    from: ["Production"],
    fromSource: "D07 §2.8.1",
    completesIn: "secondary silo selected",
    completesSource: "D07 §2.8.4",
    steps: [
      step(
        "xc-2.1.1.3",
        "2.1.1.3",
        "Do not run a product-to-product transition when the primary product was chocolate milk.",
        "D07 §2.1.1.3",
        "primary was not chocolate",
        "high",
        undefined,
        [req("primary-not-chocolate", "The primary product was not chocolate milk.", "D07 §2.1.1.3")],
      ),
      step("xc-2.8.1", "2.8.1", "A primary silo and a secondary silo for the new product must already be queued.", "D07 §2.8.1", "both silos queued"),
      step("xc-2.8.2", "2.8.2", "Watch valve-group turbidity for the change from the previous product to the new product.", "D07 §2.8.2", "product change seen"),
      step("xc-2.8.3", "2.8.3", "Push the new product around the straight leg, then the valved leg. The masses are determined during start-up.", "D07 §2.8.3", "both legs charged"),
      step("xc-2.8.4", "2.8.4", "Close the path to the primary silo and open the path to the secondary silo.", "D07 §2.8.4", "secondary path open"),
      step("xc-2.8.5", "2.8.5", "A start-up total from each HTST backs up turbidity. The amount is not printed.", "D07 §2.8.5", "backup amount armed"),
    ],
  }),
  sequence({
    id: "htst-xfer-hold",
    documentId: "D07",
    title: "Step 7: Transfer Hold",
    titleSource: "D07 §2.9",
    from: ["product in silo", "Production"],
    fromSource: "D07 §2.9.1",
    completesIn: "Transfer Hold",
    completesSource: "D07 §2.9.1.2",
    steps: [
      step(
        "xhld-2.9.1.1",
        "2.9.1.1",
        "Put the HTST in PRODUCT RECIRC and alert the operator. The scan prints 'Put the HTST is PRODUCT RECIRC'.",
        "D07 §2.9.1.1",
        "HTST in product recirc",
        "medium",
        "OCR prints 'is' where the sentence means the HTST product-recirc mode named in D04 §10.",
      ),
      step("xhld-2.9.1.2", "2.9.1.2", "Close the recirc valves on the valve group until the issue is resolved. See table 11.", "D07 §2.9.1.2", "recirc valves closed"),
      step("xhld-2.9.2", "2.9.2", "If the hold is because the destination silo is full and nothing is queued, ask the operator to select another silo.", "D07 §2.9.2", "operator prompted"),
    ],
  }),
  slurrySugar,
  slurryPowder,
  slurryMix,
  slurryFlush,
  chargeHtst,
  chargeVg,
  hotWaterVg,
  hotWaterHtst,
  slurryDosing,
  fillerLineFlush,
  htstLineFlush,
];

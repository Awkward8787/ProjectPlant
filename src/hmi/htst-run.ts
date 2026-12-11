import { parameters } from "../plant/parameters.ts";
import { simulateHtst, type HtstCommand as SimCommand } from "../sim/index.ts";
import { initialHtst, sendHtst, sequenceById, type HtstState } from "../sequence/index.ts";
import type { LegalReadings } from "../sequence/types.ts";

export type UpsetName = "low-temp" | "low-flow" | "differential-loss" | "power-loss";

/** `approaching` is between two cited numbers. It is not itself a catalog setpoint. */
export type InstrumentMark = "catalog" | "idle" | "approaching" | "upset-stimulus";

export interface LiveInstrument {
  value: number;
  unit: string;
  catalogId: string | null;
  mark: InstrumentMark;
}

export interface RunAlarm {
  id: string;
  /** Clock time the training alarm was raised. Not a plant timestamp. */
  at: string;
  /** Catalog tag as read, or a mark when the catalog has no tag. */
  tag: string;
  text: string;
  source: string;
  acknowledged: boolean;
}

export interface RunStep {
  id: string;
  action: string;
  completesOn: string;
  requires: { id: string; condition: string }[];
}

export interface RefusedShown {
  id: string;
  topic: string;
  reason: string;
}

export interface TbdShown {
  id: string;
  name: string;
  value: "TBD";
}

interface Targets {
  stlrF: number;
  flowGpm: number;
  differentialPsi: number;
  stlrCatalogId: string | null;
  flowCatalogId: string | null;
  differentialCatalogId: string | null;
  stlrMark: InstrumentMark;
  flowMark: InstrumentMark;
  differentialMark: InstrumentMark;
}

export interface HtstRun {
  command: SimCommand;
  sequence: HtstState;
  powerLoss: boolean;
  alarms: RunAlarm[];
  live: {
    stlrF: LiveInstrument;
    flowGpm: LiveInstrument;
    differentialPsi: LiveInstrument;
  };
  targets: Targets;
  blocked: string | null;
  refused: RefusedShown[];
  homogenizerStagePsi: null;
  currentStep: RunStep | null;
}

const REASON_SOURCE: Record<string, string> = {
  "temperature-below-legal": "D04 §4.1.1",
  "flow-below-minimum": "D04 §4.1.3",
  "flow-above-maximum": "D04 §4.1.3",
  "differential-below-minimum": "D04 §4.1.2",
  "legal-delay-not-elapsed": "D04 §3.1.4",
  "power-loss": "D05 §13.1.1",
};

function catalogNumber(id: string): number {
  const found = parameters.find((item) => item.id === id);
  if (!found) throw new Error(`catalog parameter ${id} is missing`);
  const value = Number(found.value.value.replace(/,/g, ""));
  if (!Number.isFinite(value)) throw new Error(`catalog parameter ${id} is not numeric`);
  return value;
}

function legalReadings(command: SimCommand): LegalReadings {
  return {
    stlrF: command.stlrTemperatureF,
    regen1DifferentialPsi: command.regenDifferentialPsi,
    regen2DifferentialPsi: command.regenDifferentialPsi,
    coolerDifferentialPsi: null,
    heaterDifferentialPsi: null,
    flowGpm: command.requestedFlowGpm,
    flowSignalLost: false,
    steadySeconds: command.legalConditionSeconds,
  };
}

function idleCommand(): SimCommand {
  return {
    requestedFlowGpm: 0,
    stlrTemperatureF: catalogNumber("regen1-raw-inlet"),
    regenDifferentialPsi: 0,
    legalConditionSeconds: 0,
    rawRegenEnabled: false,
    clarifierSeparatorEnabled: false,
    onWater: false,
    productPush: false,
    initialFlush: false,
    backpressureEnabled: false,
    product: "white-milk",
    balanceTankLevelControl: false,
  };
}

/** Cited legal band. Flow uses the cited maximum, which is still inside the legal range. */
function legalCommand(): SimCommand {
  return {
    requestedFlowGpm: catalogNumber("legal-flow-maximum"),
    stlrTemperatureF: catalogNumber("legal-temperature"),
    regenDifferentialPsi: catalogNumber("regen-differential-minimum"),
    legalConditionSeconds: catalogNumber("forward-flow-delay"),
    rawRegenEnabled: true,
    clarifierSeparatorEnabled: false,
    onWater: true,
    productPush: false,
    initialFlush: false,
    backpressureEnabled: true,
    product: "white-milk",
    balanceTankLevelControl: true,
  };
}

function startupTargets(): Targets {
  return {
    stlrF: catalogNumber("legal-temperature"),
    flowGpm: catalogNumber("legal-flow-maximum"),
    differentialPsi: catalogNumber("regen-differential-minimum"),
    stlrCatalogId: "legal-temperature",
    flowCatalogId: "legal-flow-maximum",
    differentialCatalogId: "regen-differential-minimum",
    stlrMark: "catalog",
    flowMark: "catalog",
    differentialMark: "catalog",
  };
}

function stepOf(state: HtstState): RunStep | null {
  if (!state.active || !state.activeSequenceId || state.active.status !== "active") return null;
  const sequence = sequenceById(state.activeSequenceId);
  const step = sequence.steps[state.active.index];
  if (!step) return null;
  return {
    id: step.id,
    action: step.action.value,
    completesOn: step.completesOn.value,
    requires: (step.requires ?? []).map((requirement) => ({
      id: requirement.id,
      condition: requirement.condition.value,
    })),
  };
}

function refusedFrom(command: SimCommand): RefusedShown[] {
  return simulateHtst(command).refused.map((claim) => ({
    id: claim.id,
    topic: claim.topic,
    reason: claim.reason,
  }));
}

function instrument(
  value: number,
  unit: string,
  catalogId: string | null,
  mark: InstrumentMark,
): LiveInstrument {
  return { value, unit, catalogId, mark };
}

export function createRun(): HtstRun {
  const command = idleCommand();
  const sequence = initialHtst();
  return {
    command,
    sequence,
    powerLoss: false,
    alarms: [],
    live: {
      stlrF: instrument(command.stlrTemperatureF, "°F", "regen1-raw-inlet", "catalog"),
      flowGpm: instrument(0, "GPM", null, "idle"),
      differentialPsi: instrument(0, "psi", null, "idle"),
    },
    targets: {
      stlrF: command.stlrTemperatureF,
      flowGpm: 0,
      differentialPsi: 0,
      stlrCatalogId: "regen1-raw-inlet",
      flowCatalogId: null,
      differentialCatalogId: null,
      stlrMark: "catalog",
      flowMark: "idle",
      differentialMark: "idle",
    },
    blocked: null,
    refused: refusedFrom(command),
    homogenizerStagePsi: null,
    currentStep: stepOf(sequence),
  };
}

export function startStartup(run: HtstRun): HtstRun {
  const sequence = sendHtst(run.sequence, { type: "start", sequenceId: "htst-startup-no-sanitizer" });
  const started = sequence.active?.status === "active";
  return {
    ...run,
    sequence,
    targets: started ? startupTargets() : run.targets,
    blocked: sequence.blocked,
    currentStep: stepOf(sequence),
    powerLoss: started ? false : run.powerLoss,
  };
}

export function stepActive(run: HtstRun, facts: Record<string, boolean>): HtstRun {
  if (!run.currentStep) {
    return { ...run, blocked: "no active step" };
  }
  const sequence = sendHtst(run.sequence, {
    type: "step",
    event: run.currentStep.completesOn,
    facts,
  });
  return {
    ...run,
    sequence,
    blocked: sequence.blocked,
    currentStep: stepOf(sequence),
  };
}

function alarmStamp(now = new Date()): string {
  return now.toLocaleTimeString("en-GB", { hour12: false });
}

/** Tags copied from the catalog. Unread and missing tags are not filled in. */
const ALARM_TAG: Record<string, string> = {
  "temperature-below-legal": "Hold-tube outlet, tag unread",
  "flow-below-minimum": "Legal flow, tag not in catalog",
  "flow-above-maximum": "Legal flow, tag not in catalog",
  "differential-below-minimum": "PDI-40404-0??",
  "legal-delay-not-elapsed": "FDV",
  "power-loss": "Power loss, tag not stated",
};

function alarmFor(reason: string, command: SimCommand, at = alarmStamp()): RunAlarm {
  const divertF = catalogNumber("legal-temperature-divert");
  const minFlow = catalogNumber("legal-flow-minimum");
  const minDiff = catalogNumber("regen-differential-minimum");
  const delay = catalogNumber("forward-flow-delay");
  const text =
    reason === "temperature-below-legal"
      ? `STLR ${command.stlrTemperatureF} °F is below the cited divert threshold ${divertF} °F. Training stimulus, not a catalog setpoint.`
      : reason === "flow-below-minimum"
        ? `Flow ${command.requestedFlowGpm} GPM is below the cited minimum ${minFlow} GPM. Training stimulus, not a catalog setpoint.`
        : reason === "flow-above-maximum"
          ? `Flow ${command.requestedFlowGpm} GPM is above the cited maximum ${catalogNumber("legal-flow-maximum")} GPM.`
          : reason === "differential-below-minimum"
            ? `Differential ${command.regenDifferentialPsi} psi is below the cited minimum ${minDiff} psi. Training stimulus, not a catalog setpoint.`
            : reason === "legal-delay-not-elapsed"
              ? `Legal conditions have not held for the cited ${delay} seconds.`
              : reason;
  return {
    id: reason,
    at,
    tag: ALARM_TAG[reason] ?? "not stated",
    text,
    source: REASON_SOURCE[reason] ?? "D04 §4.1",
    acknowledged: false,
  };
}

function liveAt(
  value: number,
  unit: string,
  catalogId: string | null,
  mark: InstrumentMark,
): LiveInstrument {
  return instrument(value, unit, mark === "catalog" ? catalogId : null, mark);
}

export function triggerUpset(run: HtstRun, upset: UpsetName): HtstRun {
  if (upset === "power-loss") {
    const sequence = sendHtst(run.sequence, { type: "request", name: "power-loss" });
    return {
      ...run,
      sequence,
      powerLoss: true,
      blocked: sequence.blocked,
      currentStep: stepOf(sequence),
      alarms: [
        {
          id: "power-loss",
          at: alarmStamp(),
          tag: "Power loss, tag not stated",
          text: "Power Outage. The sequence removes forward flow. No power-loss temperature is in the catalog.",
          source: "D05 §13.1.1",
          acknowledged: false,
        },
      ],
    };
  }

  const command = legalCommand();
  let stlrMark: InstrumentMark = "catalog";
  let flowMark: InstrumentMark = "catalog";
  let diffMark: InstrumentMark = "catalog";
  if (upset === "low-temp") {
    command.stlrTemperatureF = catalogNumber("legal-temperature-divert") - 1;
    stlrMark = "upset-stimulus";
  }
  if (upset === "low-flow") {
    command.requestedFlowGpm = 0;
    flowMark = "upset-stimulus";
  }
  if (upset === "differential-loss") {
    command.regenDifferentialPsi = 0;
    diffMark = "upset-stimulus";
  }
  const sequence = sendHtst(run.sequence, { type: "upset", readings: legalReadings(command) });
  const decision = simulateHtst(command).fdd;
  const targets: Targets = {
    stlrF: command.stlrTemperatureF,
    flowGpm: command.requestedFlowGpm,
    differentialPsi: command.regenDifferentialPsi,
    stlrCatalogId: stlrMark === "catalog" ? "legal-temperature" : null,
    flowCatalogId: flowMark === "catalog" ? "legal-flow-maximum" : null,
    differentialCatalogId: diffMark === "catalog" ? "regen-differential-minimum" : null,
    stlrMark,
    flowMark,
    differentialMark: diffMark,
  };
  return {
    ...run,
    command,
    sequence,
    powerLoss: false,
    targets,
    blocked: sequence.blocked,
    currentStep: stepOf(sequence),
    alarms: decision.reasons.map((reason) => alarmFor(reason, command)),
    live: {
      stlrF: liveAt(command.stlrTemperatureF, "°F", targets.stlrCatalogId, stlrMark),
      flowGpm: liveAt(command.requestedFlowGpm, "GPM", targets.flowCatalogId, flowMark),
      differentialPsi: liveAt(command.regenDifferentialPsi, "psi", targets.differentialCatalogId, diffMark),
    },
  };
}

export function acknowledgeAlarms(run: HtstRun): HtstRun {
  return {
    ...run,
    alarms: run.alarms.map((alarm) => ({ ...alarm, acknowledged: true })),
  };
}

export function recoverForward(run: HtstRun): HtstRun {
  if (run.powerLoss || run.sequence.mode.value === "Power Outage") {
    return {
      ...run,
      blocked: "Recovery from power loss is not specified.",
    };
  }
  const command = legalCommand();
  const sequence = sendHtst(run.sequence, { type: "legal-timer", readings: legalReadings(command) });
  if (!sequence.forwardFlow) {
    return {
      ...run,
      sequence,
      blocked: sequence.blocked,
      currentStep: stepOf(sequence),
    };
  }
  const targets = startupTargets();
  return {
    ...run,
    command,
    sequence,
    powerLoss: false,
    targets,
    alarms: [],
    blocked: sequence.blocked,
    currentStep: stepOf(sequence),
    live: {
      stlrF: instrument(command.stlrTemperatureF, "°F", "legal-temperature", "catalog"),
      flowGpm: instrument(command.requestedFlowGpm, "GPM", "legal-flow-maximum", "catalog"),
      differentialPsi: instrument(command.regenDifferentialPsi, "psi", "regen-differential-minimum", "catalog"),
    },
  };
}

function approach(current: number, target: number): number {
  const delta = target - current;
  if (Math.abs(delta) < 0.05) return target;
  const step = Math.max(1, Math.abs(delta) * 0.35);
  const moved = current + Math.sign(delta) * Math.min(step, Math.abs(delta));
  return Math.round(moved * 10) / 10;
}

function settle(
  value: number,
  unit: string,
  target: number,
  catalogId: string | null,
  arrivedMark: InstrumentMark,
): LiveInstrument {
  if (value === target) return instrument(value, unit, catalogId, arrivedMark);
  return instrument(value, unit, null, arrivedMark === "upset-stimulus" ? "upset-stimulus" : "approaching");
}

export function tickTowardTargets(run: HtstRun, jump = false): HtstRun {
  if (run.powerLoss) return run;
  const stlr = jump ? run.targets.stlrF : approach(run.live.stlrF.value, run.targets.stlrF);
  const flow = jump ? run.targets.flowGpm : approach(run.live.flowGpm.value, run.targets.flowGpm);
  const diff = jump ? run.targets.differentialPsi : approach(run.live.differentialPsi.value, run.targets.differentialPsi);
  const command: SimCommand = {
    ...run.command,
    stlrTemperatureF: stlr,
    requestedFlowGpm: flow,
    regenDifferentialPsi: diff,
  };
  return {
    ...run,
    command,
    live: {
      stlrF: settle(stlr, "°F", run.targets.stlrF, run.targets.stlrCatalogId, run.targets.stlrMark),
      flowGpm: settle(flow, "GPM", run.targets.flowGpm, run.targets.flowCatalogId, run.targets.flowMark),
      differentialPsi: settle(
        diff,
        "psi",
        run.targets.differentialPsi,
        run.targets.differentialCatalogId,
        run.targets.differentialMark,
      ),
    },
  };
}

export interface FddView {
  position: "forward" | "divert";
  reasons: string[];
  source: string;
}

export function fddView(run: HtstRun): FddView {
  if (run.powerLoss || run.sequence.mode.value === "Power Outage") {
    return { position: "divert", reasons: ["power-loss"], source: "D05 §13.1.1" };
  }
  const decision = simulateHtst(run.command).fdd;
  const first = decision.reasons[0];
  if (!run.sequence.forwardFlow || decision.position === "divert") {
    return {
      position: "divert",
      reasons: decision.reasons.length > 0 ? decision.reasons : ["legal-delay-not-elapsed"],
      source: first ? (REASON_SOURCE[first] ?? "D04 §4.1") : "D04 §4.3",
    };
  }
  return {
    position: "forward",
    reasons: [],
    source: "D04 §3.1",
  };
}

export function tbdReadings(run: HtstRun): TbdShown[] {
  return simulateHtst(run.command).tbd.map((row) => ({
    id: row.id,
    name: row.name,
    value: row.value,
  }));
}

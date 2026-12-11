import { tags } from "../plant/tags.ts";
import { pressuresNamedOnTag, requireTag, specNumber } from "./readings.ts";
import type { HtstCommand, PumpState, UncommandedDevice, ValveState } from "./types.ts";

const CLARIFIER_PRESSURES =
  /^Clarifier stuffing pump \((\d+(?:\.\d+)?) \/ (\d+(?:\.\d+)?) \/ (\d+(?:\.\d+)?) psi at /;

const SEPARATOR_PRESSURE = /^Separator stuffing pump \((\d+(?:\.\d+)?) psi at /;

const PUMP_IDS = ["SIY-40404-001", "SIY-40404-002", "SIY-40404-004", "SIY-40404-006"] as const;

interface ValveRule {
  /** Substring that must remain in the catalog function. A rewritten function fails closed. */
  phrase: string;
  state: ValveState["state"];
}

function valveRules(command: HtstCommand): Record<string, ValveRule> {
  const on = (flag: boolean): ValveState["state"] => (flag ? "energized" : "de-energized");
  const backpressureOrLater =
    command.backpressureEnabled ||
    command.rawRegenEnabled ||
    command.clarifierSeparatorEnabled ||
    command.productPush;
  const flushOrLater = command.initialFlush || backpressureOrLater;
  return {
    "FV-40404-026": { phrase: "on water", state: on(command.onWater) },
    "LCV-40404-002": {
      phrase: "balance tank level",
      state: command.balanceTankLevelControl ? "modulating" : "de-energized",
    },
    "FV-40404-025": { phrase: "Initial flush", state: on(flushOrLater) },
    "FV-40404-021": { phrase: "Initial flush", state: on(flushOrLater) },
    "FV-40404-022": { phrase: "Back-pressure path", state: on(backpressureOrLater) },
    "FV-40404-023": { phrase: "Back-pressure path", state: on(backpressureOrLater) },
    "FV-40404-005": { phrase: "Raw regen enable", state: on(command.rawRegenEnabled) },
    "FV-40404-006": { phrase: "Clarifier-separator enable", state: on(command.clarifierSeparatorEnabled) },
    "FV-40404-017": { phrase: "Clarifier-separator enable", state: on(command.clarifierSeparatorEnabled) },
    "FV-40404-018": {
      phrase: "Raw regen / clarifier-separator",
      state: on(command.rawRegenEnabled || command.clarifierSeparatorEnabled),
    },
    "MPV-40404-073": { phrase: "all flowing modes", state: on(flushOrLater) },
    "MPV-40404-061": { phrase: "water modes", state: on(command.onWater && !command.productPush) },
    "MPV-40404-053": {
      phrase: "back-pressure / raw regen",
      state: on(command.backpressureEnabled || command.rawRegenEnabled),
    },
    "PCV-40404-024": {
      phrase: "Back-pressure modulating",
      state: backpressureOrLater ? "modulating" : "de-energized",
    },
  };
}

function uncommandedReason(tag: string): string {
  if (tag === "FV-40404-042") {
    return "Spec tag says glycol cooling valve. PID404 match says excess cream valve. Not commanded.";
  }
  if (tag === "PIT-40404-013") {
    return "Catalog leaves this tag as both regen 2 pressure and homogenization pressure. Not used as a pressure.";
  }
  return "Catalog names this device and does not state a command that can be applied without a missing setpoint.";
}

function pumpState(id: (typeof PUMP_IDS)[number], command: HtstCommand): PumpState {
  const tag = requireTag(id);
  if (id === "SIY-40404-001") {
    if (!tag.function.value.includes("24 psi")) {
      throw new Error("booster tag no longer states 24 psi");
    }
    const energized = command.rawRegenEnabled;
    return {
      tag: id,
      state: energized ? "energized" : "de-energized",
      role: tag.function.value,
      citation: tag.function.citation,
      pressurePsi: energized ? specNumber("booster-pressure-raw-regen") : null,
      catalogPressuresPsi: [],
    };
  }
  if (id === "SIY-40404-002") {
    const energized =
      command.rawRegenEnabled || command.clarifierSeparatorEnabled || command.initialFlush;
    return {
      tag: id,
      state: energized ? "energized" : "de-energized",
      role: tag.function.value,
      citation: tag.function.citation,
      pressurePsi: command.rawRegenEnabled ? specNumber("clarifier-stuffing-pressure-raw-regen") : null,
      catalogPressuresPsi: pressuresNamedOnTag(id, CLARIFIER_PRESSURES),
    };
  }
  if (id === "SIY-40404-004") {
    const named = pressuresNamedOnTag(id, SEPARATOR_PRESSURE);
    const energized = command.clarifierSeparatorEnabled;
    return {
      tag: id,
      state: energized ? "energized" : "de-energized",
      role: tag.function.value,
      citation: tag.function.citation,
      pressurePsi: energized ? (named[0] ?? null) : null,
      catalogPressuresPsi: named,
    };
  }
  if (!tag.function.value.includes("45 psi")) {
    throw new Error("homogenizer stuffing tag no longer states 45 psi");
  }
  const energized =
    command.rawRegenEnabled || command.clarifierSeparatorEnabled || command.initialFlush;
  return {
    tag: id,
    state: energized ? "energized" : "de-energized",
    role: tag.function.value,
    citation: tag.function.citation,
    pressurePsi: energized ? specNumber("homogenizer-inlet-pressure") : null,
    catalogPressuresPsi: [],
  };
}

function byTag<T extends { tag: string }>(left: T, right: T): number {
  return left.tag.localeCompare(right.tag);
}

export function classifyDevices(command: HtstCommand): {
  pumps: PumpState[];
  valves: ValveState[];
  uncommanded: UncommandedDevice[];
} {
  const rules = valveRules(command);
  const pumps: PumpState[] = [];
  const valves: ValveState[] = [];
  const uncommanded: UncommandedDevice[] = [];
  const seenRules = new Set<string>();

  for (const tag of tags) {
    const id = tag.tag.value;
    if (PUMP_IDS.includes(id as (typeof PUMP_IDS)[number])) {
      pumps.push(pumpState(id as (typeof PUMP_IDS)[number], command));
      continue;
    }
    const rule = rules[id];
    if (rule) {
      if (!tag.function.value.includes(rule.phrase)) {
        throw new Error(`tag ${id} function no longer contains "${rule.phrase}"`);
      }
      seenRules.add(id);
      valves.push({
        tag: id,
        state: rule.state,
        role: tag.function.value,
        citation: tag.function.citation,
      });
      continue;
    }
    uncommanded.push({
      tag: id,
      role: tag.function.value,
      citation: tag.function.citation,
      reason: uncommandedReason(id),
    });
  }

  for (const id of Object.keys(rules)) {
    if (!seenRules.has(id)) {
      throw new Error(`valve rule ${id} is not a catalog tag`);
    }
  }

  pumps.sort(byTag);
  valves.sort(byTag);
  uncommanded.sort(byTag);
  return { pumps, valves, uncommanded };
}

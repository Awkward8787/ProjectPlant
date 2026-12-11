import { cited } from "./define.ts";
import { begin, completeStep } from "./engine.ts";
import { divertActions, evaluateLegal } from "./legal.ts";
import { sequenceById } from "./registry.ts";
import type { HtstCommand, HtstState } from "./types.ts";

const beforeStartup = cited(
  "before startup",
  "D04 §5",
  "inferred",
  "The specification names Initial Startup with Water and does not name a prior mode.",
);

const diverted = cited("Diverted Flow", "D04 §4.1", "high");
const powerOutage = cited("Power Outage", "D05 §13.1.1", "high");
const cipMode = cited(
  "CIP MODE",
  "D05 §12.1.7",
  "high",
  "The specification says the HTST can be put in CIP MODE after the timer. It does not describe the wash.",
);

export function initialHtst(): HtstState {
  return {
    mode: beforeStartup,
    forwardFlow: false,
    chocolate: false,
    cipPermitted: false,
    cipHandoff: false,
    active: null,
    activeSequenceId: null,
    divertActions: null,
    blocked: null,
  };
}

function start(state: HtstState, sequenceId: string): HtstState {
  if (
    state.chocolate &&
    (sequenceId === "htst-product-to-recirc" || sequenceId === "htst-xfer-hold" || sequenceId === "htst-recirc-to-production")
  ) {
    return {
      ...state,
      blocked:
        "Chocolate production must not enter Product Recirculation. Use Water Recirculation instead (D04 §6.5.10).",
    };
  }
  const sequence = sequenceById(sequenceId);
  const allowed = sequence.fromModes.map((mode) => mode.value);
  if (!allowed.includes(state.mode.value)) {
    return {
      ...state,
      blocked: `${sequenceId} requires mode ${allowed.join(" or ")}.`,
    };
  }
  return {
    ...state,
    blocked: null,
    activeSequenceId: sequence.id,
    active: begin(sequence, state.mode.value),
  };
}

export function sendHtst(state: HtstState, command: HtstCommand): HtstState {
  if (command.type === "start") {
    return start(state, command.sequenceId);
  }

  if (command.type === "step") {
    if (!state.active || !state.activeSequenceId || state.active.status !== "active") {
      return { ...state, blocked: "no active step" };
    }
    const sequence = sequenceById(state.activeSequenceId);
    const finished = sequence.steps[state.active.index];
    const next = completeStep(state.active, sequence, command.event, command.facts);
    const chocolate =
      next.status === "complete" &&
      (sequence.id === "htst-chocolate-from-water" || sequence.id === "htst-chocolate-from-product")
        ? true
        : state.chocolate;
    let mode = state.mode;
    let forwardFlow = state.forwardFlow;
    let actions = state.divertActions;
    if (next.status !== "blocked" && next.status !== "rejected" && finished) {
      if (finished.section.value === "5.8.3" || finished.section.value === "5.8.7") {
        mode = diverted;
        forwardFlow = false;
        actions = divertActions;
      }
      if (finished.section.value === "5.8.6") {
        forwardFlow = true;
      }
    }
    if (next.status === "complete") {
      mode = sequence.completesIn;
    }
    return {
      ...state,
      active: next,
      mode,
      forwardFlow,
      divertActions: actions,
      chocolate,
      blocked: next.blocked,
    };
  }

  if (command.type === "upset") {
    const legal = evaluateLegal(command.readings);
    const next: HtstState = {
      ...state,
      mode: diverted,
      forwardFlow: false,
      divertActions,
      blocked: legal.upsets[0]?.value ?? "diverted flow",
      cipHandoff: false,
    };
    if (state.chocolate) {
      const sequence = sequenceById("htst-chocolate-divert");
      return {
        ...next,
        blocked: null,
        activeSequenceId: sequence.id,
        active: begin(sequence, "Production"),
      };
    }
    return { ...next, active: null, activeSequenceId: null };
  }

  if (command.type === "legal-timer") {
    if (state.mode.value !== "Diverted Flow") {
      return { ...state, blocked: "The legal timer re-establishes forward flow from Diverted Flow (D04 §4.3)." };
    }
    const legal = evaluateLegal(command.readings);
    if (!legal.forwardPermitted) {
      return { ...state, forwardFlow: false, blocked: "Legal conditions are not held (D04 §3.1)." };
    }
    return { ...state, forwardFlow: true, blocked: null };
  }

  if (command.type === "request" && command.name === "production") {
    if (state.mode.value === "Diverted Flow") {
      return {
        ...state,
        blocked:
          "After the §4.2 actions, Diverted Flow remains until section 3 re-establishes forward flow. That paragraph does not name a return to Production.",
      };
    }
    if (state.mode.value === "Water Recirculation") {
      return start(state, "htst-water-to-product");
    }
    if (state.mode.value === "Product Recirculation") {
      return start(state, "htst-recirc-to-production");
    }
    return { ...state, blocked: "Production is not available from this mode (D05 §11.4.1)." };
  }

  if (command.type === "request" && command.name === "product-recirc") {
    if (state.chocolate) {
      return {
        ...state,
        blocked:
          "Chocolate production must not enter Product Recirculation. Use Water Recirculation instead (D04 §6.5.10).",
      };
    }
    if (state.mode.value !== "Production") {
      return { ...state, blocked: "Product recirculation starts from Production (D04 §10.1.1)." };
    }
    return start(state, "htst-product-to-recirc");
  }

  if (command.type === "request" && command.name === "water-recirc") {
    if (state.mode.value === "Production") {
      return start(state, "htst-water-from-production");
    }
    if (state.mode.value === "Product Recirculation") {
      return start(state, "htst-water-from-product-recirc");
    }
    return { ...state, blocked: "Water recirculation from this mode is not specified (D04 §11)." };
  }

  if (command.type === "request" && command.name === "shutdown") {
    if (state.mode.value === "Production") {
      return start(state, "htst-shutdown-from-production");
    }
    if (state.mode.value === "Water Recirculation") {
      return start(state, "htst-shutdown-from-water");
    }
    if (state.mode.value === "Product Recirculation") {
      return start(state, "htst-shutdown-from-product-recirc");
    }
    return { ...state, blocked: "Deliberate shutdown is specified from production, water recirc, or product recirc (D05 §12)." };
  }

  if (command.type === "request" && command.name === "shutdown-timer-elapsed") {
    if (state.mode.value !== "Shutdown") {
      return { ...state, blocked: "The 10 minute timer starts after shutdown (D05 §12.2.4)." };
    }
    return { ...state, cipPermitted: true, blocked: null };
  }

  if (command.type === "request" && command.name === "cip") {
    if (!state.cipPermitted) {
      return {
        ...state,
        blocked: "10 minutes have not elapsed (D05 §12.2.4). CIP MODE is not permitted yet.",
      };
    }
    return { ...state, mode: cipMode, cipHandoff: true, blocked: null, active: null, activeSequenceId: null };
  }

  if (command.type === "request" && command.name === "power-loss") {
    return {
      ...state,
      mode: powerOutage,
      forwardFlow: false,
      blocked: null,
      active: null,
      activeSequenceId: null,
    };
  }

  if (command.type === "request" && command.name === "fdd-fault") {
    if (state.mode.value !== "Diverted Flow") {
      return {
        ...state,
        blocked: "FDD position fault is specified when the valves are in a diverted state (D05 §13.2.1).",
      };
    }
    return start(state, "htst-fdd-fault");
  }

  return { ...state, blocked: "That request is not in the functional specification." };
}

import { connectors } from "../plant/connectors.ts";
import { htstEquipment } from "../plant/htst-equipment.ts";
import { tags } from "../plant/tags.ts";
import { evaluateFdd } from "./legal.ts";
import { classifyDevices } from "./devices.ts";
import {
  allParameterReadings,
  allRefusedClaims,
  allTbdReadings,
  specNumber,
  specText,
} from "./readings.ts";
import type { HtstCommand, HtstSnapshot, ModelDoubt, SpecReading } from "./types.ts";

const DOUBTS: ModelDoubt[] = [
  {
    id: "clarifier-stuffing-mode",
    statement:
      "SIY-40404-002 names 2, 5, and 45 psi. The catalog binds 5 psi to raw regen only. 2 psi and 45 psi stay on the pump and are not selected as the active setpoint.",
  },
  {
    id: "hold-time-not-derived",
    statement:
      "Hold time stays the cited 20 seconds. It is not computed from the 154 ft by 3 in tube, and 4.9 fps is not scaled to other flows.",
  },
  {
    id: "drt-agreement-not-in-catalog",
    statement:
      "The D04 §2.4.2 OCR text mentions a 0.5 °F DRT-to-STLR check. That figure is not a catalog parameter, so the model does not simulate it.",
  },
  {
    id: "fv-40404-042-conflict",
    statement:
      "FV-40404-042 is a glycol cooling valve in the spec tag and an excess-cream valve on the PID404 match. The model does not command it.",
  },
  {
    id: "pit-40404-013",
    statement:
      "PIT-40404-013 is left uncommanded. The catalog does not choose between regen 2 pressure and homogenization pressure.",
  },
  {
    id: "glycol-high-pressure-trip",
    statement:
      "FV-40404-041 and FCV-40404-043 are not commanded. FV-40404-041 de-energizes on high PIT-40404-020, and that trip setpoint is not a catalog number. Stream S25 places cooling on the forward path and is inferred, so forward flow is not used as a valve command.",
  },
];

function requireFinite(name: string, value: number, minimum: number | null): void {
  const finite = Number.isFinite(value);
  const aboveMinimum = minimum === null || value >= minimum;
  if (!finite || !aboveMinimum) {
    const bound = minimum === null ? "a finite number" : `a finite number ${minimum} or greater`;
    throw new Error(`${name} must be ${bound}`);
  }
}

function assertCommand(command: HtstCommand): void {
  requireFinite("requestedFlowGpm", command.requestedFlowGpm, 0);
  requireFinite("stlrTemperatureF", command.stlrTemperatureF, null);
  requireFinite("regenDifferentialPsi", command.regenDifferentialPsi, null);
  requireFinite("legalConditionSeconds", command.legalConditionSeconds, 0);
  if (command.product !== "white-milk" && command.product !== "chocolate") {
    throw new Error("product must be white-milk or chocolate");
  }
}

function section(
  rawInlet: string,
  rawOutlet: string,
  pasteurizedInlet: string,
  pasteurizedOutlet: string,
) {
  return {
    rawInletF: specNumber(rawInlet),
    rawOutletF: specNumber(rawOutlet),
    pasteurizedInletF: specNumber(pasteurizedInlet),
    pasteurizedOutletF: specNumber(pasteurizedOutlet),
  };
}

function whiteMilkDivert(): SpecReading<string> {
  const connector = connectors.find((item) => item.id === "P15");
  if (!connector) {
    throw new Error("catalog connector P15 is missing");
  }
  return {
    catalogId: connector.id,
    value: connector.to.value,
    unit: "path",
    citation: connector.to.citation,
  };
}

function homogenizerStages(): { stageCount: SpecReading<number>; stageTags: string[] } {
  const equipment = htstEquipment.find((row) => row.id === "h-40404-007");
  if (!equipment) {
    throw new Error("catalog equipment h-40404-007 is missing");
  }
  const match = equipment.name.value.match(/\((\d+)-stage\)/);
  const stageCountText = match?.[1];
  if (!stageCountText) {
    throw new Error("homogenizer stage count is not in the catalog name");
  }
  const stageTags = tags
    .filter((tag) => /^Homogenizer stage \d+$/.test(tag.function.value))
    .map((tag) => ({ tag: tag.tag.value, name: tag.function.value }))
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((tag) => tag.tag);
  return {
    stageCount: {
      catalogId: equipment.id,
      value: Number(stageCountText),
      unit: "count",
      citation: equipment.name.citation,
    },
    stageTags,
  };
}

/** Steady HTST snapshot. Every simulated specification number is a catalog reading. */
export function simulateHtst(command: HtstCommand): HtstSnapshot {
  assertCommand(command);
  const fdd = evaluateFdd(command);
  const forward = fdd.position === "forward";
  const meterGpm = command.requestedFlowGpm;
  const devices = classifyDevices(command);
  const homogenizer = homogenizerStages();
  const coolingInlet = specNumber("regen1-pasteurized-outlet");

  return {
    command: { ...command },
    fdd,
    flows: {
      meterGpm,
      forwardGpm: forward ? meterGpm : 0,
      divertToBalanceTankGpm: !forward && command.product === "white-milk" ? meterGpm : 0,
      divertToDrainGpm: !forward && command.product === "chocolate" ? meterGpm : 0,
      legalMinimumGpm: specNumber("legal-flow-minimum"),
      legalMaximumGpm: specNumber("legal-flow-maximum"),
      legalMinimumVelocityFps: specNumber("legal-flow-minimum-velocity"),
      chocolateDivertPath: specText("chocolate-divert"),
      whiteMilkDivertPath: whiteMilkDivert(),
    },
    temperatures: {
      legalF: specNumber("legal-temperature"),
      divertThresholdF: specNumber("legal-temperature-divert"),
      regen1: section(
        "regen1-raw-inlet",
        "regen1-raw-outlet",
        "regen1-pasteurized-inlet",
        "regen1-pasteurized-outlet",
      ),
      regen2: section(
        "regen2-raw-inlet",
        "regen2-raw-outlet",
        "regen2-pasteurized-inlet",
        "regen2-pasteurized-outlet",
      ),
      heating: {
        productInletF: specNumber("heating-product-inlet"),
        productOutletF: specNumber("heating-product-outlet"),
      },
      hotWater: {
        inletF: specNumber("hot-water-inlet"),
        outletF: specNumber("hot-water-outlet"),
      },
      cooling: {
        inletF: coolingInlet,
        outletF: specNumber("cooling-outlet-temperature"),
      },
      glycol: {
        inletF: specNumber("glycol-inlet"),
        outletF: specNumber("glycol-outlet"),
      },
      creamCooling: {
        inletF: specNumber("cream-cooling-inlet"),
        outletF: specNumber("cream-cooling-outlet"),
        chillWaterInletF: specNumber("chill-water-inlet"),
      },
    },
    pressures: {
      boosterRawRegenPsi: specNumber("booster-pressure-raw-regen"),
      clarifierStuffingRawRegenPsi: specNumber("clarifier-stuffing-pressure-raw-regen"),
      homogenizerInletPsi: specNumber("homogenizer-inlet-pressure"),
      regenDifferentialMinimumPsi: specNumber("regen-differential-minimum"),
      homogenizerStagePsi: null,
    },
    levels: {
      balanceTankGallons: command.balanceTankLevelControl
        ? specNumber("balance-tank-operating-level")
        : null,
      capacityGallons: specNumber("balance-tank-capacity"),
      operatingGallons: specNumber("balance-tank-operating-level"),
      freeboardGallons: specNumber("balance-tank-freeboard"),
    },
    hold: {
      timeS: specNumber("hold-time"),
      lengthFt: specNumber("hold-tube-length"),
      diameterIn: specNumber("hold-tube-diameter"),
      derivedResidenceS: null,
    },
    homogenizer: {
      stageCount: homogenizer.stageCount,
      stagePressurePsi: null,
      stageTags: homogenizer.stageTags,
    },
    pumps: devices.pumps,
    valves: devices.valves,
    uncommanded: devices.uncommanded,
    parameters: allParameterReadings(),
    tbd: allTbdReadings(),
    refused: allRefusedClaims(),
    doubts: DOUBTS,
  };
}

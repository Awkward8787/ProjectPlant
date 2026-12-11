import { parameters } from "../plant/index.ts";
import { cited, step } from "./define.ts";
import type { Cited, LegalReadings, LegalResult, SequenceStep } from "./types.ts";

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

function upset(text: string, source: string, doubt?: string): Cited<string> {
  return cited(text, source, doubt ? "medium" : "high", doubt);
}

export function evaluateLegal(readings: LegalReadings): LegalResult {
  const temperatureF = numberParam("legal-temperature");
  const flowMinGpm = numberParam("legal-flow-minimum");
  const flowMaxGpm = numberParam("legal-flow-maximum");
  const differentialPsi = numberParam("regen-differential-minimum");
  const delaySeconds = numberParam("forward-flow-delay");
  const upsets: Cited<string>[] = [];

  if (readings.stlrF !== null && readings.stlrF < temperatureF) {
    upsets.push(
      upset(
        `Loss of temperature: STLR reports ${readings.stlrF} °F, less than ${temperatureF} °F.`,
        "D04 §4.1.1",
      ),
    );
  }
  const differentials: Array<[string, number | null]> = [
    ["regenerator 1", readings.regen1DifferentialPsi],
    ["regenerator 2", readings.regen2DifferentialPsi],
    ["cooler", readings.coolerDifferentialPsi],
    ["heater", readings.heaterDifferentialPsi],
  ];
  for (const [name, value] of differentials) {
    if (value !== null && value < differentialPsi) {
      upsets.push(
        upset(
          `Loss of differential pressure: ${name} differential is below ${differentialPsi} psi.`,
          "D04 §4.1.2",
        ),
      );
    }
  }
  if (readings.flowSignalLost || readings.flowGpm === null) {
    if (readings.flowSignalLost) {
      upsets.push(upset("MBTS flow: loss of signal.", "D04 §4.1.3"));
    }
  } else if (readings.flowGpm > flowMaxGpm || readings.flowGpm < flowMinGpm) {
    upsets.push(
      upset(
        `MBTS flow: ${readings.flowGpm} GPM is outside ${flowMinGpm} to ${flowMaxGpm} GPM.`,
        "D04 §4.1.3",
      ),
    );
  }

  const temperatureMet = readings.stlrF !== null && readings.stlrF >= temperatureF;
  const regenMet =
    readings.regen1DifferentialPsi !== null &&
    readings.regen1DifferentialPsi >= differentialPsi &&
    readings.regen2DifferentialPsi !== null &&
    readings.regen2DifferentialPsi >= differentialPsi;
  const flowMet =
    !readings.flowSignalLost &&
    readings.flowGpm !== null &&
    readings.flowGpm <= flowMaxGpm &&
    readings.flowGpm >= flowMinGpm;
  const delayMet = readings.steadySeconds >= delaySeconds;
  const forwardPermitted = temperatureMet && regenMet && flowMet && delayMet && upsets.length === 0;

  return {
    forwardPermitted,
    upsets,
    thresholds: { temperatureF, flowMinGpm, flowMaxGpm, differentialPsi, delaySeconds },
  };
}

const seatingDoubt =
  "§4.2.1 says see section 12 FDD Fault. Section 12 is Shutdown (Deliberate). FDD Fault is §13.2. The seating check is encoded from §4.2.1 and is not retargeted to section 12.";

export const divertActions: SequenceStep[] = [
  step(
    "divert-4.2.1",
    "4.2.1",
    "De-energize the FDD immediately and confirm both valves are seated in the diverted position.",
    "D04 §4.2.1",
    "FDD seated in divert",
    "high",
    seatingDoubt,
  ),
  step(
    "divert-4.2.2",
    "4.2.2",
    "De-energize the raw milk booster pump.",
    "D04 §4.2.2",
    "booster de-energized",
  ),
  step(
    "divert-4.2.3",
    "4.2.3",
    "Change the valve path to bypass both raw regenerator sections.",
    "D04 §4.2.3",
    "raw regen bypassed",
  ),
  step(
    "divert-4.2.4",
    "4.2.4",
    "Change the valve path to bypass the clarifier, separator, and standardizer.",
    "D04 §4.2.4",
    "centrifuges bypassed",
  ),
  step(
    "divert-4.2.5",
    "4.2.5",
    "Put the clarifier and separator in standby and purge them to drain.",
    "D04 §4.2.5",
    "centrifuges purging",
  ),
  step(
    "divert-4.2.6",
    "4.2.6",
    "Control the clarifier stuffing pump to match the homogenizer stuffing pump so it only supplies that pump.",
    "D04 §4.2.6",
    "clarifier stuffing matched",
  ),
  step(
    "divert-4.2.7",
    "4.2.7",
    "De-energize the separator stuffing pump.",
    "D04 §4.2.7",
    "separator stuffing stopped",
  ),
  step(
    "divert-4.2.8",
    "4.2.8",
    "De-energize the vitamin injection skids.",
    "D04 §4.2.8",
    "vitamins stopped",
  ),
  step(
    "divert-4.2.9",
    "4.2.9",
    "If they are energized, de-energize the chocolate slurry injection valve and dosing pumps.",
    "D04 §4.2.9",
    "slurry injection stopped",
  ),
  step(
    "divert-4.2.10",
    "4.2.10",
    "Open the glycol bypass so glycol is no longer sent through the cooling section.",
    "D04 §4.2.10",
    "glycol bypass open",
  ),
];

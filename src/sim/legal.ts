import type { DivertReason, HtstCommand } from "./types.ts";
import { specNumber } from "./readings.ts";

export interface FddDecision {
  position: "forward" | "divert";
  reasons: DivertReason[];
}

/**
 * Forward flow requires every feed-forward limit in the catalog.
 * The delay reason is reported only after the other limits already hold,
 * because the timer starts once those conditions are met.
 */
export function evaluateFdd(command: HtstCommand): FddDecision {
  const minimumFlow = specNumber("legal-flow-minimum").value;
  const maximumFlow = specNumber("legal-flow-maximum").value;
  const divertTemperature = specNumber("legal-temperature-divert").value;
  const minimumDifferential = specNumber("regen-differential-minimum").value;
  const delaySeconds = specNumber("forward-flow-delay").value;

  const reasons: DivertReason[] = [];
  const temperatureLegal = command.stlrTemperatureF >= divertTemperature;
  const flowLegal = command.requestedFlowGpm >= minimumFlow && command.requestedFlowGpm <= maximumFlow;
  const differentialLegal = command.regenDifferentialPsi >= minimumDifferential;

  if (!temperatureLegal) {
    reasons.push("temperature-below-legal");
  }
  if (command.requestedFlowGpm < minimumFlow) {
    reasons.push("flow-below-minimum");
  }
  if (command.requestedFlowGpm > maximumFlow) {
    reasons.push("flow-above-maximum");
  }
  if (!differentialLegal) {
    reasons.push("differential-below-minimum");
  }
  if (temperatureLegal && flowLegal && differentialLegal && command.legalConditionSeconds < delaySeconds) {
    reasons.push("legal-delay-not-elapsed");
  }

  return {
    position: reasons.length === 0 ? "forward" : "divert",
    reasons,
  };
}

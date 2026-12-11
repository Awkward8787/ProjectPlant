import { describe, expect, it } from "vitest";
import { parameters } from "../src/plant/parameters.ts";
import { tbdSetpoints } from "../src/plant/tbd.ts";
import {
  acknowledgeAlarms,
  createRun,
  fddView,
  recoverForward,
  startStartup,
  stepActive,
  tbdReadings,
  tickTowardTargets,
  triggerUpset,
  type HtstRun,
} from "../src/hmi/htst-run.ts";

function numberParam(id: string): number {
  const found = parameters.find((item) => item.id === id);
  if (!found) throw new Error(id);
  return Number(found.value.value.replace(/,/g, ""));
}

function legalRun(): HtstRun {
  let run = createRun();
  run = startStartup(run);
  for (let i = 0; i < 40; i += 1) run = tickTowardTargets(run);
  return run;
}

describe("HTST run", () => {
  it("diverts when temperature is below the cited divert threshold", () => {
    const run = triggerUpset(legalRun(), "low-temp");
    const fdd = fddView(run);
    expect(fdd.position).toBe("divert");
    expect(fdd.reasons).toContain("temperature-below-legal");
    expect(run.live.stlrF.mark).toBe("upset-stimulus");
    expect(run.live.stlrF.catalogId).toBeNull();
    expect(run.live.stlrF.value).toBeLessThan(numberParam("legal-temperature-divert"));
    expect(run.alarms.some((alarm) => alarm.acknowledged === false)).toBe(true);
  });

  it("diverts when flow is below the cited minimum", () => {
    const run = triggerUpset(legalRun(), "low-flow");
    const fdd = fddView(run);
    expect(fdd.position).toBe("divert");
    expect(fdd.reasons).toContain("flow-below-minimum");
    expect(run.live.flowGpm.value).toBeLessThan(numberParam("legal-flow-minimum"));
    expect(run.live.flowGpm.mark).toBe("upset-stimulus");
  });

  it("diverts when the regen differential is below the cited minimum", () => {
    const run = triggerUpset(legalRun(), "differential-loss");
    const fdd = fddView(run);
    expect(fdd.position).toBe("divert");
    expect(fdd.reasons).toContain("differential-below-minimum");
    expect(run.live.differentialPsi.value).toBeLessThan(numberParam("regen-differential-minimum"));
    expect(run.live.differentialPsi.mark).toBe("upset-stimulus");
  });

  it("diverts on power loss without inventing a temperature", () => {
    const before = legalRun();
    const stlr = before.live.stlrF.value;
    const run = triggerUpset(before, "power-loss");
    const fdd = fddView(run);
    expect(fdd.position).toBe("divert");
    expect(fdd.reasons).toEqual(["power-loss"]);
    expect(fdd.source).toBe("D05 §13.1.1");
    expect(run.sequence.mode.value).toBe("Power Outage");
    expect(run.sequence.forwardFlow).toBe(false);
    expect(run.live.stlrF.value).toBe(stlr);
    expect(run.live.stlrF.mark).not.toBe("upset-stimulus");
  });

  it("keeps every TBD setpoint as TBD", () => {
    const rows = tbdReadings(createRun());
    expect(rows.map((row) => row.id).sort()).toEqual(tbdSetpoints.map((row) => row.id).sort());
    for (const row of rows) expect(row.value).toBe("TBD");
    expect(rows.find((row) => row.id === "d04-11.1.2.10-flush-time")?.value).toBe("TBD");
  });

  it("leaves refused pressures unstated", () => {
    const run = createRun();
    expect(run.refused.some((claim) => claim.id === "homogenizer-pressure-2500")).toBe(true);
    expect(run.refused.some((claim) => claim.id === "design-velocity-7.43")).toBe(true);
    expect(run.homogenizerStagePsi).toBeNull();
  });

  it("acknowledges an alarm without clearing the divert", () => {
    const upset = triggerUpset(legalRun(), "low-temp");
    const acked = acknowledgeAlarms(upset);
    expect(acked.alarms.every((alarm) => alarm.acknowledged)).toBe(true);
    expect(fddView(acked).position).toBe("divert");
  });

  it("returns to forward flow after legal conditions are held for the cited delay", () => {
    const upset = triggerUpset(legalRun(), "low-temp");
    const recovered = recoverForward(upset);
    expect(fddView(recovered).position).toBe("forward");
    expect(recovered.sequence.forwardFlow).toBe(true);
    expect(recovered.live.stlrF.catalogId).toBe("legal-temperature");
    expect(recovered.live.stlrF.value).toBe(numberParam("legal-temperature"));
    expect(recovered.live.flowGpm.value).toBe(numberParam("legal-flow-maximum"));
    expect(recovered.live.differentialPsi.value).toBe(numberParam("regen-differential-minimum"));
    expect(recovered.command.legalConditionSeconds).toBe(numberParam("forward-flow-delay"));
  });

  it("does not invent a recovery from power loss", () => {
    const outage = triggerUpset(legalRun(), "power-loss");
    const recovered = recoverForward(outage);
    expect(fddView(recovered).position).toBe("divert");
    expect(recovered.sequence.mode.value).toBe("Power Outage");
    expect(recovered.blocked).toMatch(/not specified/i);
  });

  it("starts the cited water startup and steps to the next action", () => {
    const started = startStartup(createRun());
    expect(started.sequence.activeSequenceId).toBe("htst-startup-no-sanitizer");
    expect(started.currentStep?.action).toMatch(/water inlet path/i);
    const next = stepActive(started, {});
    expect(next.currentStep?.action).toMatch(/level transmitter/i);
    expect(next.sequence.active?.status).toBe("active");
  });

  it("stays diverted until the sequence permits forward flow", () => {
    let run = startStartup(createRun());
    for (let i = 0; i < 40; i += 1) run = tickTowardTargets(run);
    expect(fddView(run).position).toBe("divert");
    expect(run.sequence.forwardFlow).toBe(false);
    const refused = recoverForward(run);
    expect(refused.sequence.forwardFlow).toBe(false);
    expect(fddView(refused).position).toBe("divert");
  });

  it("keeps divert painted after a rejected startup during power loss", () => {
    const outage = triggerUpset(legalRun(), "power-loss");
    const started = startStartup(outage);
    expect(started.sequence.mode.value).toBe("Power Outage");
    expect(fddView(started).position).toBe("divert");
    expect(tickTowardTargets(started).live.stlrF.value).toBe(started.live.stlrF.value);
  });

  it("moves flow toward the cited legal maximum during startup", () => {
    const started = startStartup(createRun());
    expect(started.live.flowGpm.value).toBe(0);
    expect(started.live.flowGpm.mark).toBe("idle");
    const moved = tickTowardTargets(started);
    expect(moved.live.flowGpm.value).toBeGreaterThan(0);
    expect(moved.live.flowGpm.value).toBeLessThan(numberParam("legal-flow-maximum"));
  });
});

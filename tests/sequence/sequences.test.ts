import { describe, expect, it } from "vitest";
import { citationErrors, parameters, sequences as catalogSequences } from "../../src/plant/index.ts";
import {
  allSequences,
  begin,
  centrifugeRequest,
  cipValvePulseAllowed,
  completeStep,
  divertActions,
  evaluateLegal,
  fillerLineAllowsProduction,
  fillerPlan,
  fillerTransferLine,
  htstToSiloPlan,
  initialHtst,
  pasteurizedSilo,
  pewAllowsProduction,
  rawSilo,
  refusals,
  sendHtst,
  sequenceById,
  valveMatrixRefusals,
  walk,
  type HtstState,
  type LegalReadings,
  type Sequence,
} from "../../src/sequence/index.ts";

function param(id: string): number {
  const found = parameters.find((item) => item.id === id);
  if (!found) {
    throw new Error(`missing catalog parameter ${id}`);
  }
  return Number(found.value.value.replace(/,/g, ""));
}

function factsFor(sequence: Sequence, omit: readonly string[] = []): Record<string, boolean> {
  const facts: Record<string, boolean> = {};
  for (const step of sequence.steps) {
    for (const requirement of step.requires ?? []) {
      if (!omit.includes(requirement.id)) {
        facts[requirement.id] = true;
      }
    }
  }
  return facts;
}

function readings(overrides: Partial<LegalReadings> = {}): LegalReadings {
  return {
    stlrF: param("legal-temperature"),
    regen1DifferentialPsi: param("regen-differential-minimum"),
    regen2DifferentialPsi: param("regen-differential-minimum"),
    coolerDifferentialPsi: param("regen-differential-minimum"),
    heaterDifferentialPsi: param("regen-differential-minimum"),
    flowGpm: param("legal-flow-maximum"),
    flowSignalLost: false,
    steadySeconds: param("forward-flow-delay"),
    ...overrides,
  };
}

function runActive(state: HtstState): HtstState {
  let current = state;
  const sequenceId = current.activeSequenceId;
  if (!sequenceId || !current.active) {
    throw new Error("no active sequence");
  }
  const sequence = sequenceById(sequenceId);
  const facts = factsFor(sequence);
  while (current.active?.status === "active") {
    const step = sequence.steps[current.active.index];
    if (!step) {
      break;
    }
    current = sendHtst(current, {
      type: "step",
      event: step.completesOn.value,
      facts,
    });
  }
  return current;
}

describe("sequence citations", () => {
  it("cites every encoded fact and keeps low or inferred readings doubtful", () => {
    expect(citationErrors({ sequences: allSequences, refusals, divertActions })).toEqual([]);
    for (const sequence of allSequences) {
      expect(sequence.documentId.value).toMatch(/^D0[1-9]$/);
      if (sequence.catalog) {
        expect(catalogSequences.some((item) => item.id === sequence.catalog?.id)).toBe(true);
      }
      for (const step of sequence.steps) {
        expect(step.section.citation.source).toMatch(/D0[1-9] §|D0[1-9] Table/);
        expect(step.action.citation.source).toMatch(/D0[1-9] §|D0[1-9] Table/);
        if (step.action.citation.confidence === "low" || step.action.citation.confidence === "inferred") {
          expect(step.action.citation.doubt?.trim().length ?? 0).toBeGreaterThan(0);
        }
      }
    }
  });

  it("does not encode a refused step", () => {
    const stepIds = new Set(allSequences.flatMap((sequence) => sequence.steps.map((step) => step.id)));
    expect(refusals.length).toBeGreaterThan(0);
    for (const refusal of refusals) {
      expect(stepIds.has(refusal.id)).toBe(false);
      expect(refusal.reason.citation.source.trim().length).toBeGreaterThan(0);
    }
    const stepSections = new Set(
      allSequences.flatMap((sequence) => sequence.steps.map((item) => item.section.value)),
    );
    for (const section of ["5.1.6", "5.9.8", "11.3.1.1.4", "11.3.1.2", "11.3.1.3", "11.3.1.4", "4.3"]) {
      expect(stepSections.has(section)).toBe(false);
    }
    expect(refusals.map((refusal) => refusal.id)).toEqual(
      expect.arrayContaining([
        "D04-5.1.6",
        "D04-5.2.5-trailing",
        "D04-5.9.8",
        "D04-11.3.1.1.4",
        "D04-11.3.1.2",
        "D04-11.3.1.3",
        "D04-11.3.1.4",
        "D04-11.2-recover",
        "D05-table-21",
        "htst-cip-recipe",
        "D02-vitamin-sheet",
        "D09-page-11",
        "D09-2.6-gap",
        "valve-matrices",
      ]),
    );
    expect(valveMatrixRefusals().reason.value.length).toBeGreaterThan(0);
  });
});

describe("sequence engine", () => {
  it("walks a sequence in order and rejects a skip", () => {
    const sequence = sequenceById("htst-feed-forward");
    const run = walk(sequence, factsFor(sequence));
    expect(run.status).toBe("complete");
    expect(run.completedStepIds).toEqual(sequence.steps.map((step) => step.id));
    expect(run.mode).toBe(sequence.completesIn.value);

    const first = sequence.steps[0];
    const third = sequence.steps[2];
    if (!first || !third) {
      throw new Error("feed-forward sequence is shorter than 3 steps");
    }
    const started = completeStep(
      begin(sequence, sequence.fromModes[0]?.value ?? ""),
      sequence,
      first.completesOn.value,
      factsFor(sequence),
    );
    expect(started.index).toBe(1);
    const skipped = completeStep(started, sequence, third.completesOn.value, factsFor(sequence));
    expect(skipped.status).toBe("blocked");
    expect(skipped.index).toBe(1);
  });

  it("blocks feed-forward until the cited legal facts are present", () => {
    const sequence = sequenceById("htst-feed-forward");
    const blocked = walk(sequence, {});
    expect(blocked.status).toBe("blocked");
    expect(sequence.steps[blocked.index]?.section.value).toBe("3.1.1");
  });
});

describe("legal CCP checks", () => {
  it("permits forward flow only at the catalog limits held for the catalog delay", () => {
    const ready = evaluateLegal(readings());
    expect(ready.forwardPermitted).toBe(true);
    expect(ready.upsets).toEqual([]);
    expect(ready.thresholds.temperatureF).toBe(param("legal-temperature"));
    expect(ready.thresholds.flowMinGpm).toBe(param("legal-flow-minimum"));
    expect(ready.thresholds.flowMaxGpm).toBe(param("legal-flow-maximum"));
    expect(ready.thresholds.differentialPsi).toBe(param("regen-differential-minimum"));
    expect(ready.thresholds.delaySeconds).toBe(param("forward-flow-delay"));

    expect(evaluateLegal(readings({ steadySeconds: param("forward-flow-delay") - 1 })).forwardPermitted).toBe(
      false,
    );
    expect(evaluateLegal(readings({ stlrF: param("legal-temperature") - 1 })).forwardPermitted).toBe(false);
    expect(
      evaluateLegal(readings({ stlrF: param("legal-temperature") - 1 })).upsets.some((upset) =>
        upset.citation.source.includes("4.1.1"),
      ),
    ).toBe(true);
    expect(evaluateLegal(readings({ flowGpm: param("legal-flow-maximum") + 1 })).forwardPermitted).toBe(false);
    expect(evaluateLegal(readings({ flowGpm: param("legal-flow-minimum") - 1 })).forwardPermitted).toBe(false);
    expect(evaluateLegal(readings({ flowSignalLost: true, flowGpm: null })).upsets.some((upset) =>
      upset.citation.source.includes("4.1.3"),
    )).toBe(true);
    expect(
      evaluateLegal(readings({ regen2DifferentialPsi: param("regen-differential-minimum") - 0.1 })).upsets.some(
        (upset) => upset.citation.source.includes("4.1.2"),
      ),
    ).toBe(true);
    expect(
      evaluateLegal(readings({ coolerDifferentialPsi: param("regen-differential-minimum") - 0.1 })).upsets.some(
        (upset) => upset.citation.source.includes("4.1.2"),
      ),
    ).toBe(true);
    const missingTemperature = evaluateLegal(readings({ stlrF: null }));
    expect(missingTemperature.forwardPermitted).toBe(false);
    expect(missingTemperature.upsets.some((upset) => upset.citation.source.includes("4.1.1"))).toBe(false);
  });

  it("lists the ten diverted-flow actions and does not resume production by itself", () => {
    expect(divertActions.map((action) => action.section.value)).toEqual([
      "4.2.1",
      "4.2.2",
      "4.2.3",
      "4.2.4",
      "4.2.5",
      "4.2.6",
      "4.2.7",
      "4.2.8",
      "4.2.9",
      "4.2.10",
    ]);
    const seating = divertActions[0];
    expect(seating?.action.citation.doubt ?? "").toMatch(/13\.2|section 12/i);

    let state = initialHtst();
    state = sendHtst(state, { type: "start", sequenceId: "htst-startup-no-sanitizer" });
    state = runActive(state);
    expect(state.mode.value).toBe("Water Recirculation");
    state = sendHtst(state, { type: "upset", readings: readings({ stlrF: param("legal-temperature") - 1 }) });
    expect(state.mode.value).toBe("Diverted Flow");
    expect(state.forwardFlow).toBe(false);
    expect(state.divertActions?.map((action) => action.section.value)).toEqual(
      divertActions.map((action) => action.section.value),
    );
    state = sendHtst(state, { type: "legal-timer", readings: readings() });
    expect(state.forwardFlow).toBe(true);
    expect(state.mode.value).toBe("Diverted Flow");
    const resumed = sendHtst(state, { type: "request", name: "production" });
    expect(resumed.blocked ?? "").toMatch(/§4\.2|section 3/);
    expect(resumed.mode.value).toBe("Diverted Flow");
  });
});

describe("HTST startup, production, chocolate, shutdown, and CIP hand-off", () => {
  it("walks startup without a sanitizer flush into water recirculation", () => {
    const sequence = sequenceById("htst-startup-no-sanitizer");
    expect(sequence.steps.map((step) => step.section.value)).toEqual([
      "5.1.1",
      "5.1.2",
      "5.1.3",
      "5.1.4",
      "5.1.5",
      "5.1.5.1",
      "5.2.1",
      "5.2.2",
      "5.2.3",
      "5.2.4",
      "5.2.5",
      "5.2.6.1",
      "5.2.6.2",
      "5.2.6.3",
      "5.2.6.4",
      "5.2.6.5",
      "5.2.7",
      "5.3.1",
      "5.3.2",
      "5.4.1",
      "5.4.2",
      "5.4.3",
      "5.4.4",
      "5.4.5",
      "5.5.1",
      "5.5.2",
      "5.5.3",
      "5.5.4",
      "5.5.5",
      "5.5.6",
      "5.6.1",
      "5.6.2",
      "5.6.4",
      "5.6.5",
      "5.7.1",
      "5.7.2",
      "5.7.3",
    ]);
    expect(sequence.steps.find((step) => step.section.value === "5.2.7")?.action.citation.doubt ?? "").toMatch(
      /section 4/,
    );
    const flush = sequenceById("htst-startup-sanitizer");
    expect(flush.steps.map((step) => step.section.value)).toContain("5.6.3.1");
    expect(flush.steps.map((step) => step.section.value)).not.toContain("5.6.4");
    const run = walk(sequence, factsFor(sequence));
    expect(run.status).toBe("complete");
    expect(run.mode).toBe("Water Recirculation");
  });

  it("runs water to product only from water recirculation and keeps the 150 and 400 gallon setpoints", () => {
    const rejected = sendHtst(initialHtst(), { type: "start", sequenceId: "htst-water-to-product" });
    expect(rejected.blocked ?? "").toMatch(/Water Recirculation/);
    let state = sendHtst(initialHtst(), { type: "start", sequenceId: "htst-startup-no-sanitizer" });
    state = runActive(state);
    state = sendHtst(state, { type: "start", sequenceId: "htst-water-to-product" });
    state = runActive(state);
    expect(state.mode.value).toBe("Production");
    const push = sequenceById("htst-water-to-product");
    expect(push.steps.map((step) => step.section.value)).toEqual([
      "5.9.1",
      "5.9.2",
      "5.9.3",
      "5.9.4",
      "5.9.5",
      "5.9.6",
      "5.9.7",
      "6.1.1",
      "6.1.2",
      "6.1.3",
      "6.2.1",
      "6.2.2",
      "6.2.3",
      "6.2.4",
      "6.2.5",
      "6.3.1",
      "6.3.2",
      "6.3.3",
      "6.3.4",
      "6.4.1",
      "6.4.2",
    ]);
    expect(push.steps.find((step) => step.section.value === "6.1.2")?.action.value).toMatch(/150/);
    expect(push.steps.find((step) => step.section.value === "6.1.2")?.action.value).toMatch(/400/);
    expect(push.steps.find((step) => step.section.value === "6.2.1")?.action.citation.confidence).toBe("low");
  });

  it("refuses product recirculation during chocolate and flushes a chocolate divert to drain", () => {
    let state = sendHtst(initialHtst(), { type: "start", sequenceId: "htst-startup-no-sanitizer" });
    state = runActive(state);
    state = sendHtst(state, { type: "start", sequenceId: "htst-chocolate-from-water" });
    state = runActive(state);
    expect(state.chocolate).toBe(true);
    expect(state.mode.value).toBe("Production");
    const blocked = sendHtst(state, { type: "request", name: "product-recirc" });
    expect(blocked.mode.value).toBe("Production");
    expect(blocked.blocked ?? "").toMatch(/6\.5\.10/);
    const started = sendHtst(state, { type: "start", sequenceId: "htst-product-to-recirc" });
    expect(started.blocked ?? "").toMatch(/6\.5\.10/);
    expect(started.activeSequenceId).not.toBe("htst-product-to-recirc");
    expect(walk(sequenceById("htst-chocolate-from-product"), factsFor(sequenceById("htst-chocolate-from-product"))).status).toBe(
      "complete",
    );
    const diverted = sendHtst(state, {
      type: "upset",
      readings: readings({ stlrF: param("legal-temperature") - 1 }),
    });
    expect(diverted.activeSequenceId).toBe("htst-chocolate-divert");
    const done = runActive(diverted);
    expect(done.mode.value).toMatch(/Water Recirculation/);
    const divert = sequenceById("htst-chocolate-divert");
    expect(divert.steps.some((step) => step.section.value === "6.5.11")).toBe(true);
    expect(divert.steps.some((step) => step.section.value === "11.3.1.1.4")).toBe(false);
  });

  it("walks cut-out and cut-in back through backpressure and cooling", () => {
    const sequence = sequenceById("htst-cut-out-cut-in");
    expect(sequence.steps.map((step) => step.section.value)).toEqual([
      "5.8.2",
      "5.8.3",
      "5.8.4",
      "5.8.5",
      "5.8.6",
      "5.8.7",
      "5.8.8",
      "5.3.1",
      "5.3.2",
      "5.4.1",
      "5.4.2",
      "5.4.3",
      "5.4.4",
      "5.4.5",
      "5.5.1",
      "5.5.2",
      "5.5.3",
      "5.5.4",
      "5.5.5",
      "5.5.6",
      "5.6.1",
      "5.6.2",
      "5.6.4",
      "5.6.5",
      "5.7.1",
      "5.7.2",
    ]);
    expect(sequence.steps.find((step) => step.section.value === "5.8.4")?.action.value).not.toMatch(/\d+\s*°F/);
    expect(walk(sequence, factsFor(sequence)).mode).toBe("Water Recirculation");
    const drain = sequenceById("htst-water-from-product-recirc");
    expect(drain.steps.map((item) => item.section.value)).toEqual(["11.2.1", "11.2.2", "11.2.3", "11.2.4"]);
    expect(walk(drain, factsFor(drain)).mode).toBe("Water Recirculation");
  });

  it("pushes water out of production and shuts down into a CIP hand-off with no wash recipe", () => {
    let state = sendHtst(initialHtst(), { type: "start", sequenceId: "htst-startup-no-sanitizer" });
    state = runActive(state);
    state = sendHtst(state, { type: "start", sequenceId: "htst-water-to-product" });
    state = runActive(state);
    state = sendHtst(state, { type: "request", name: "water-recirc" });
    expect(state.activeSequenceId).toBe("htst-water-from-production");
    state = runActive(state);
    expect(state.mode.value).toBe("Water Recirculation");
    expect(sequenceById("htst-water-from-production").steps.map((step) => step.section.value)).toContain(
      "11.1.2.10",
    );

    state = sendHtst(state, { type: "request", name: "shutdown" });
    expect(state.activeSequenceId).toBe("htst-shutdown-from-water");
    state = runActive(state);
    expect(state.mode.value).toBe("Shutdown");
    expect(state.cipPermitted).toBe(false);
    const early = sendHtst(state, { type: "request", name: "cip" });
    expect(early.blocked ?? "").toMatch(/10 minutes|12\.2/);
    expect(early.mode.value).toBe("Shutdown");
    state = sendHtst(state, { type: "request", name: "shutdown-timer-elapsed" });
    expect(state.cipPermitted).toBe(true);
    expect(state.mode.value).toBe("Shutdown");
    state = sendHtst(state, { type: "request", name: "cip" });
    expect(state.mode.value).toBe("CIP MODE");
    expect(state.cipHandoff).toBe(true);
    const wash = allSequences.flatMap((sequence) => sequence.steps).filter((step) =>
      /caustic concentration|nitric|chemical strength/i.test(step.action.value),
    );
    expect(wash).toEqual([]);
  });

  it("fails safe on power loss and only runs the FDD fault sequence while diverted", () => {
    let state = sendHtst(initialHtst(), { type: "start", sequenceId: "htst-startup-no-sanitizer" });
    state = runActive(state);
    const powered = sendHtst(state, { type: "request", name: "power-loss" });
    expect(powered.mode.value).toBe("Power Outage");
    expect(sequenceById("htst-power-outage").steps.map((step) => step.section.value)).toEqual([
      "13.1.1",
      "13.1.2",
      "13.1.3",
      "13.1.4",
      "13.1.5",
      "13.1.6",
      "13.1.7",
      "13.1.8",
      "13.1.9",
      "13.1.10",
    ]);
    const notDiverted = sendHtst(state, { type: "request", name: "fdd-fault" });
    expect(notDiverted.blocked ?? "").toMatch(/diverted/);
    state = sendHtst(state, { type: "upset", readings: readings({ flowSignalLost: true, flowGpm: null }) });
    state = sendHtst(state, { type: "request", name: "fdd-fault" });
    expect(state.activeSequenceId).toBe("htst-fdd-fault");
    expect(runActive(state).mode.value).toBe("FDD Fault");
  });
});

describe("homogenizer, centrifuges, and standardizer interlock", () => {
  it("walks homogenizer start, normal stop, and the printed E-Step sequence", () => {
    expect(walk(sequenceById("homogenizer-start"), factsFor(sequenceById("homogenizer-start"))).status).toBe(
      "complete",
    );
    expect(sequenceById("homogenizer-start").steps.map((step) => step.section.value)).toContain("9.1.9");
    expect(sequenceById("homogenizer-start").steps.find((step) => step.section.value === "9.1.9")?.action.value).toMatch(
      /10-30/,
    );
    expect(walk(sequenceById("homogenizer-normal-stop"), {}).status).toBe("complete");
    const eStep = sequenceById("homogenizer-e-step");
    expect(eStep.title.value).toMatch(/E-Step/);
    expect(eStep.title.citation.confidence).toBe("low");
    expect(eStep.steps.map((step) => step.section.value)).toEqual([
      "9.5.1",
      "9.5.2",
      "9.5.3",
      "9.5.4",
      "9.5.5",
      "9.5.6",
    ]);
    expect(sequenceById("homogenizer-low-inlet").steps[0]?.section.value).toBe("9.3.3");
    expect(walk(sequenceById("homogenizer-pressure-loss"), factsFor(sequenceById("homogenizer-pressure-loss"))).mode).toBe(
      "Water Recirculation",
    );
  });

  it("requests centrifuge modes from the HTST medium and holds HTST valve pulses during a CIP flip", () => {
    expect(centrifugeRequest({ started: false, medium: "none" }).mode.value).toMatch(/START/);
    expect(centrifugeRequest({ started: true, medium: "none" }).mode.value).toBe("STANDBY MODE");
    expect(centrifugeRequest({ started: true, medium: "water" }).mode.value).toBe("WATER CIRCULATE MODE");
    expect(centrifugeRequest({ started: true, medium: "milk" }).mode.value).toBe("PRODUCTION MODE");
    expect(centrifugeRequest({ started: true, medium: "cip-chemical" }).mode.value).toBe("CIP CHEMICAL MODE");
    expect(centrifugeRequest({ started: true, medium: "cip-rinse" }).mode.value).toBe("CIP RINSE MODE");
    expect(cipValvePulseAllowed(true)).toBe(false);
    expect(cipValvePulseAllowed(false)).toBe(true);
  });
});

describe("silos, PEW, transfers, and slurry", () => {
  it("applies raw and pasteurized silo limits from their own sections", () => {
    const high = rawSilo({ gallons: param("raw-silo-high-level"), agitatorRunning: true });
    expect(high.levelName?.value).toBe("Level High");
    expect(high.canSelectAsReceivingDestination).toBe(false);
    expect(high.canReceiveWaterPush).toBe(true);
    const highHigh = rawSilo({ gallons: param("raw-silo-volume") });
    expect(highHigh.levelName?.value).toBe("Level High High");
    expect(highHigh.canReceiveWaterPush).toBe("not-stated");
    expect(rawSilo({ gallons: param("raw-agitator-minimum") - 1 }).agitatorAllowed).toBe(false);
    expect(rawSilo({ gallons: param("raw-agitator-minimum"), agitatorRunning: false }).coolingAllowed).toBe(false);
    expect(rawSilo({ gallons: 10000, agitatorRunning: true }).coolingAllowed).toBe(true);
    expect(rawSilo({ gallons: 1000, hoursSinceCaustic: param("raw-silo-clock") + 1 }).statuses.map((item) => item.value)).toContain(
      "CIP Required",
    );
    expect(
      rawSilo({ gallons: 20000, clockHoursRemaining: 0, overrideApproved: false }).transferHold,
    ).toBe(true);
    expect(rawSilo({ gallons: 18000, clockHoursRemaining: 1 }).statuses.map((item) => item.value)).not.toContain(
      "Expiring",
    );
    expect(rawSilo({ gallons: 18001, clockHoursRemaining: 1 }).statuses.map((item) => item.value)).toContain(
      "Expiring",
    );
    expect(rawSilo({ gallons: 18000, clockHoursRemaining: 2 }).statuses.map((item) => item.value)).not.toContain(
      "Expiring",
    );

    const pastHigh = pasteurizedSilo({ gallons: param("pasteurized-silo-high-level") });
    expect(pastHigh.canSelectAsHtstDestination).toBe(false);
    expect(pastHigh.levelName?.value).toBe("Level High");
    const expiring = pasteurizedSilo({ gallons: 40000, clockHoursRemaining: 0.5 });
    expect(expiring.expiring).toBe("gallon-threshold-not-stated");
    expect(expiring.statuses.map((item) => item.value)).not.toContain("Expiring");
    expect(
      pasteurizedSilo({ gallons: 1000, hoursSinceCaustic: param("pasteurized-silo-clock") + 1 }).statuses.map(
        (item) => item.value,
      ),
    ).toContain("CIP Required");
  });

  it("starts PEW only after the UV ready divert volume and the full flush", () => {
    const startup = sequenceById("pew-uv-startup");
    expect(startup.steps.some((step) => step.action.value.includes("100 gallons"))).toBe(true);
    expect(walk(startup, factsFor(startup)).mode).toBe("UV startup complete");
    const flush = sequenceById("pew-full-flush");
    expect(flush.steps.some((step) => step.action.value.includes("350"))).toBe(true);
    expect(walk(flush, factsFor(flush)).mode).toBe("ready for production");
    expect(pewAllowsProduction("Cleaned")).toBe(false);
    expect(pewAllowsProduction("Cleaned and Sanitized")).toBe(true);
    expect(pewAllowsProduction("Offline")).toBe(false);
    expect(sequenceById("pew-feed-forward").steps.some((step) => step.action.value.includes("FV-51001-006"))).toBe(
      true,
    );
  });

  it("plans filler and HTST-to-silo pushes from the prior line state", () => {
    expect(
      fillerPlan({
        originNeedsPush: true,
        destinationNeedsPush: false,
        secondaryDifferentProduct: false,
        pewSiloToValveGroup: false,
        pewValveGroupToFiller: false,
      }),
    ).toEqual(["filler-initial-drain", "filler-push-to-valve-group"]);
    expect(
      fillerPlan({
        originNeedsPush: true,
        destinationNeedsPush: true,
        secondaryDifferentProduct: true,
        pewSiloToValveGroup: true,
        pewValveGroupToFiller: true,
      }),
    ).toEqual([
      "filler-initial-drain",
      "filler-push-to-valve-group",
      "filler-push-to-filler",
      "filler-pew-silo-to-vg",
      "filler-changeover",
      "filler-pew-vg-to-filler",
    ]);
    expect(
      htstToSiloPlan({
        originNeedsPush: true,
        destinationNeedsPush: true,
        productChangeover: true,
        pewToSilo: true,
        htstLeavingProduction: true,
      }),
    ).toEqual([
      "htst-xfer-initial-drain",
      "htst-xfer-push-to-vg",
      "htst-xfer-push-to-silo",
      "htst-xfer-changeover",
      "htst-xfer-pew-htst-to-vg",
      "htst-xfer-pew-vg-to-silo",
    ]);
    expect(walk(sequenceById("filler-push-to-valve-group"), factsFor(sequenceById("filler-push-to-valve-group"))).status).toBe(
      "complete",
    );
    expect(fillerLineAllowsProduction(fillerTransferLine("Cleaned and Sanitized"))).toBe(true);
    expect(fillerLineAllowsProduction(fillerTransferLine("Cleaned"))).toBe(false);
    expect(fillerLineAllowsProduction(fillerTransferLine("Expired"))).toBe(false);
    expect(fillerLineAllowsProduction(fillerTransferLine("Offline"))).toBe(false);
  });

  it("walks slurry batching and the transfer charges that the scan supports", () => {
    for (const id of [
      "slurry-sugar",
      "slurry-powder",
      "slurry-mix",
      "slurry-mixer-flush",
      "slurry-charge-htst",
      "slurry-charge-vg",
      "slurry-hot-water-to-vg",
      "slurry-hot-water-to-htst",
      "slurry-dosing",
    ]) {
      const sequence = sequenceById(id);
      expect(walk(sequence, factsFor(sequence)).status).toBe("complete");
    }
    expect(sequenceById("slurry-sugar").steps.find((step) => step.section.value === "2.2.5")?.action.value).toMatch(
      /15%/,
    );
    expect(sequenceById("slurry-mix").steps.find((step) => step.section.value === "2.4.3")?.action.value).toMatch(
      /140/,
    );
    expect(sequenceById("slurry-hot-water-to-htst").steps.map((step) => step.section.value)).not.toContain("2.6.7");
    expect(sequenceById("slurry-powder").steps.find((step) => step.section.value === "2.3.3.2")?.action.citation.confidence).toBe(
      "low",
    );
  });
});

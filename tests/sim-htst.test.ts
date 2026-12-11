import { describe, expect, it } from "vitest";
import { connectors } from "../src/plant/connectors.ts";
import { htstEquipment } from "../src/plant/htst-equipment.ts";
import { parameters, tags, tbdSetpoints, unresolvedClaims } from "../src/plant/index.ts";
import { simulateHtst, type HtstCommand } from "../src/sim/index.ts";

/** Raw catalog strings. A drift in src/plant/parameters.ts fails this table. */
const SPEC: Record<string, string> = {
  "legal-temperature": "168",
  "legal-temperature-divert": "168",
  "legal-flow-minimum": "101",
  "legal-flow-minimum-velocity": "4.9",
  "legal-flow-maximum": "150",
  "forward-flow-delay": "25",
  "regen-differential-minimum": "1",
  "hold-time": "20",
  "hold-tube-length": "154",
  "hold-tube-diameter": "3",
  "vacuum-breaker-height": "12",
  "balance-tank-capacity": "400",
  "balance-tank-operating-level": "150",
  "balance-tank-freeboard": "250",
  "raw-silo-count": "10",
  "raw-silo-volume": "60,000",
  "raw-silo-high-level": "59,600",
  "raw-silo-temperature": "36",
  "raw-silo-temperature-deadband": "2",
  "raw-agitator-minimum": "3,516",
  "raw-silo-clock": "72",
  "raw-override-default": "2",
  "raw-override-maximum": "4",
  "raw-silo-gallons-per-inch": "69.53",
  "htst-count": "4",
  "pasteurized-silo-volume": "45,000",
  "pasteurized-silo-high-level": "44,000",
  "pasteurized-silo-temperature": "35",
  "pasteurized-silo-temperature-deadband": "2",
  "pasteurized-silo-clock": "24",
  "cooling-outlet-temperature": "35",
  "heating-product-inlet": "153",
  "heating-product-outlet": "168",
  "hot-water-inlet": "173",
  "hot-water-outlet": "153",
  "regen1-raw-inlet": "36",
  "regen1-raw-outlet": "126",
  "regen1-pasteurized-inlet": "130",
  "regen1-pasteurized-outlet": "53",
  "regen2-raw-inlet": "127",
  "regen2-raw-outlet": "153",
  "regen2-pasteurized-inlet": "168",
  "regen2-pasteurized-outlet": "130",
  "glycol-inlet": "27",
  "glycol-outlet": "42",
  "cream-fat": "42.0",
  "standardized-whole": "3.25",
  "standardized-two-percent": "2.0",
  "standardized-one-percent": "1.0",
  "standardized-skim": "0.05",
  "cream-cooling-inlet": "130",
  "cream-cooling-outlet": "36",
  "chill-water-inlet": "33",
  "cream-silo-volume": "18,000",
  "cream-balance-tank": "150",
  "homogenizer-inlet-pressure": "45",
  "booster-pressure-raw-regen": "24",
  "clarifier-stuffing-pressure-raw-regen": "5",
  "chocolate-mass-concentration": "5.31",
  "chocolate-mass-ratio": "5.61",
  "chocolate-injection-scope": "HTST 3 and 4",
  "chocolate-divert": "flush to drain, nothing recovered",
  "pew-startup-divert-volume": "100",
  "pew-full-flush-volume": "350",
  "shutdown-cip-mode-delay": "10",
  "strainer-perforation": "1/8",
};

const NUMERIC = /^-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/;

const idle: HtstCommand = {
  requestedFlowGpm: 0,
  stlrTemperatureF: 40,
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

function legal(overrides: Partial<HtstCommand> = {}): HtstCommand {
  return {
    ...idle,
    requestedFlowGpm: 150,
    stlrTemperatureF: 168,
    regenDifferentialPsi: 1,
    legalConditionSeconds: 25,
    rawRegenEnabled: true,
    clarifierSeparatorEnabled: true,
    productPush: true,
    balanceTankLevelControl: true,
    ...overrides,
  };
}

function parameter(id: string) {
  const found = parameters.find((item) => item.id === id);
  if (!found) {
    throw new Error(`missing parameter ${id}`);
  }
  return found;
}

function collectNumbers(value: unknown, out: number[]): void {
  if (typeof value === "number" && Number.isFinite(value)) {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectNumbers(item, out);
    }
    return;
  }
  if (typeof value === "object" && value !== null) {
    for (const item of Object.values(value)) {
      collectNumbers(item, out);
    }
  }
}

describe("catalog lock", () => {
  it("fails when a specification number drifts from the encoded table", () => {
    expect(parameters.map((item) => item.id).sort()).toEqual(Object.keys(SPEC).sort());
    for (const item of parameters) {
      expect(item.value.value).toBe(SPEC[item.id]);
      expect(item.unit.value.length).toBeGreaterThan(0);
      expect(item.value.citation.source.length).toBeGreaterThan(0);
      expect(["high", "medium", "low", "inferred"]).toContain(item.value.citation.confidence);
    }
  });

  it("keeps every TBD setpoint as TBD and out of the numeric parameters", () => {
    expect(tbdSetpoints).toHaveLength(43);
    for (const setpoint of tbdSetpoints) {
      expect(setpoint.value.value).toBe("TBD");
      expect(SPEC[setpoint.id]).toBeUndefined();
    }
  });
});

describe("HTST process model", () => {
  it("carries every catalog parameter with its citation and does not invent a second value", () => {
    const snapshot = simulateHtst(legal());
    expect(snapshot.parameters.map((item) => item.catalogId).sort()).toEqual(
      parameters.map((item) => item.id).sort(),
    );
    for (const item of parameters) {
      const reading = snapshot.parameters.find((row) => row.catalogId === item.id);
      expect(reading?.unit).toBe(item.unit.value);
      expect(reading?.citation).toEqual(item.value.citation);
      if (NUMERIC.test(item.value.value)) {
        expect(reading?.value).toBe(Number(item.value.value.replace(/,/g, "")));
      } else {
        expect(reading?.value).toBe(item.value.value);
      }
    }
  });

  it("keeps specification TBD setpoints as TBD", () => {
    const snapshot = simulateHtst(legal());
    expect(snapshot.tbd.map((item) => item.id)).toEqual(tbdSetpoints.map((item) => item.id));
    for (const item of snapshot.tbd) {
      expect(item.value).toBe("TBD");
    }
  });

  it("uses the design temperatures, hold, hot water, regen, cooling, and glycol numbers", () => {
    const snapshot = simulateHtst(legal());
    const temperatures = snapshot.temperatures;
    expect(temperatures.legalF.value).toBe(168);
    expect(temperatures.legalF.catalogId).toBe("legal-temperature");
    expect(temperatures.legalF.citation).toEqual(parameter("legal-temperature").value.citation);
    expect(temperatures.divertThresholdF.value).toBe(168);
    expect(temperatures.divertThresholdF.citation).toEqual(
      parameter("legal-temperature-divert").value.citation,
    );
    expect(temperatures.regen1.rawInletF.value).toBe(36);
    expect(temperatures.regen1.rawInletF.catalogId).toBe("regen1-raw-inlet");
    expect(temperatures.regen1.rawOutletF.value).toBe(126);
    expect(temperatures.regen1.rawOutletF.catalogId).toBe("regen1-raw-outlet");
    expect(temperatures.regen1.pasteurizedInletF.value).toBe(130);
    expect(temperatures.regen1.pasteurizedOutletF.value).toBe(53);
    expect(temperatures.regen2.rawInletF.value).toBe(127);
    expect(temperatures.regen2.rawOutletF.value).toBe(153);
    expect(temperatures.regen2.pasteurizedInletF.value).toBe(168);
    expect(temperatures.regen2.pasteurizedOutletF.value).toBe(130);
    expect(temperatures.heating.productInletF.value).toBe(153);
    expect(temperatures.heating.productInletF.catalogId).toBe("heating-product-inlet");
    expect(temperatures.heating.productOutletF.value).toBe(168);
    expect(temperatures.heating.productOutletF.catalogId).toBe("heating-product-outlet");
    expect(temperatures.hotWater.inletF.value).toBe(173);
    expect(temperatures.hotWater.inletF.catalogId).toBe("hot-water-inlet");
    expect(temperatures.hotWater.outletF.value).toBe(153);
    expect(temperatures.hotWater.outletF.catalogId).toBe("hot-water-outlet");
    expect(temperatures.cooling.inletF.catalogId).toBe("regen1-pasteurized-outlet");
    expect(temperatures.cooling.inletF.value).toBe(53);
    expect(temperatures.cooling.outletF.value).toBe(35);
    expect(temperatures.cooling.outletF.catalogId).toBe("cooling-outlet-temperature");
    expect(temperatures.cooling.outletF.citation).toEqual(
      parameter("cooling-outlet-temperature").value.citation,
    );
    expect(temperatures.glycol.inletF.value).toBe(27);
    expect(temperatures.glycol.inletF.catalogId).toBe("glycol-inlet");
    expect(temperatures.glycol.outletF.value).toBe(42);
    expect(temperatures.glycol.outletF.catalogId).toBe("glycol-outlet");
    expect(temperatures.creamCooling.inletF.value).toBe(130);
    expect(temperatures.creamCooling.outletF.value).toBe(36);
    expect(temperatures.creamCooling.chillWaterInletF.value).toBe(33);
    expect(snapshot.hold.timeS.value).toBe(20);
    expect(snapshot.hold.timeS.citation).toEqual(parameter("hold-time").value.citation);
    expect(snapshot.hold.lengthFt.value).toBe(154);
    expect(snapshot.hold.diameterIn.value).toBe(3);
    expect(snapshot.hold.derivedResidenceS).toBeNull();
  });

  it("feeds forward at 150 GPM when every legal condition in the catalog is met", () => {
    const snapshot = simulateHtst(legal());
    expect(snapshot.fdd.position).toBe("forward");
    expect(snapshot.fdd.reasons).toEqual([]);
    expect(snapshot.flows.meterGpm).toBe(150);
    expect(snapshot.flows.forwardGpm).toBe(150);
    expect(snapshot.flows.divertToBalanceTankGpm).toBe(0);
    expect(snapshot.flows.divertToDrainGpm).toBe(0);
    expect(snapshot.flows.legalMinimumGpm.value).toBe(101);
    expect(snapshot.flows.legalMaximumGpm.value).toBe(150);
    expect(snapshot.flows.legalMinimumVelocityFps.value).toBe(4.9);
    expect(snapshot.flows.legalMinimumVelocityFps.citation).toEqual(
      parameter("legal-flow-minimum-velocity").value.citation,
    );
    expect(snapshot.levels.balanceTankGallons?.value).toBe(150);
    expect(snapshot.levels.balanceTankGallons?.citation).toEqual(
      parameter("balance-tank-operating-level").value.citation,
    );
    expect(snapshot.levels.capacityGallons.value).toBe(400);
    expect(snapshot.levels.operatingGallons.value).toBe(150);
    expect(snapshot.levels.freeboardGallons.value).toBe(250);
    expect(
      snapshot.levels.operatingGallons.value + snapshot.levels.freeboardGallons.value,
    ).toBe(snapshot.levels.capacityGallons.value);
  });

  it("diverts below 101 GPM, above 150 GPM, below 168 F, below 1 psi, and before 25 s", () => {
    const belowFlow = simulateHtst(legal({ requestedFlowGpm: 100.999 }));
    expect(belowFlow.fdd.position).toBe("divert");
    expect(belowFlow.fdd.reasons).toEqual(["flow-below-minimum"]);
    expect(belowFlow.flows.forwardGpm).toBe(0);
    expect(belowFlow.flows.divertToBalanceTankGpm).toBe(100.999);
    expect(belowFlow.flows.divertToDrainGpm).toBe(0);

    const aboveFlow = simulateHtst(legal({ requestedFlowGpm: 150.001 }));
    expect(aboveFlow.fdd.reasons).toEqual(["flow-above-maximum"]);

    const cold = simulateHtst(legal({ stlrTemperatureF: 167.999 }));
    expect(cold.fdd.reasons).toEqual(["temperature-below-legal"]);

    const lowDifferential = simulateHtst(legal({ regenDifferentialPsi: 0.999 }));
    expect(lowDifferential.fdd.reasons).toEqual(["differential-below-minimum"]);

    const early = simulateHtst(legal({ legalConditionSeconds: 24.999 }));
    expect(early.fdd.position).toBe("divert");
    expect(early.fdd.reasons).toEqual(["legal-delay-not-elapsed"]);

    const atLimits = simulateHtst(
      legal({ requestedFlowGpm: 101, stlrTemperatureF: 168, regenDifferentialPsi: 1, legalConditionSeconds: 25 }),
    );
    expect(atLimits.fdd.position).toBe("forward");
    expect(atLimits.flows.forwardGpm).toBe(101);

    const several = simulateHtst(
      legal({
        requestedFlowGpm: 50,
        stlrTemperatureF: 160,
        regenDifferentialPsi: 0,
        legalConditionSeconds: 0,
      }),
    );
    expect(several.fdd.reasons).toEqual([
      "temperature-below-legal",
      "flow-below-minimum",
      "differential-below-minimum",
    ]);
  });

  it("sends diverted chocolate to drain and white milk back to the balance tank", () => {
    const chocolate = simulateHtst(legal({ requestedFlowGpm: 50, product: "chocolate" }));
    expect(chocolate.flows.divertToDrainGpm).toBe(50);
    expect(chocolate.flows.divertToBalanceTankGpm).toBe(0);
    expect(chocolate.flows.chocolateDivertPath.value).toBe("flush to drain, nothing recovered");
    expect(chocolate.flows.chocolateDivertPath.citation).toEqual(
      parameter("chocolate-divert").value.citation,
    );

    const white = simulateHtst(legal({ requestedFlowGpm: 50, product: "white-milk" }));
    expect(white.flows.divertToBalanceTankGpm).toBe(50);
    expect(white.flows.divertToDrainGpm).toBe(0);
    const balanceTankDivert = connectors.find((connector) => connector.id === "P15");
    expect(white.flows.whiteMilkDivertPath.catalogId).toBe("P15");
    expect(white.flows.whiteMilkDivertPath.value).toBe(balanceTankDivert?.to.value);
    expect(white.flows.whiteMilkDivertPath.citation).toEqual(balanceTankDivert?.to.citation);
  });

  it("applies cited pump pressures and does not choose a clarifier mode the catalog left open", () => {
    const producing = simulateHtst(legal());
    const booster = producing.pumps.find((pump) => pump.tag === "SIY-40404-001");
    const clarifier = producing.pumps.find((pump) => pump.tag === "SIY-40404-002");
    const separator = producing.pumps.find((pump) => pump.tag === "SIY-40404-004");
    const homogenizerStuffing = producing.pumps.find((pump) => pump.tag === "SIY-40404-006");

    expect(booster?.state).toBe("energized");
    expect(booster?.pressurePsi?.value).toBe(24);
    expect(booster?.pressurePsi?.citation).toEqual(
      parameter("booster-pressure-raw-regen").value.citation,
    );

    expect(clarifier?.state).toBe("energized");
    expect(clarifier?.pressurePsi?.value).toBe(5);
    expect(clarifier?.pressurePsi?.citation.doubt).toMatch(/2 psi and 45 psi/);
    expect(clarifier?.catalogPressuresPsi.map((reading) => reading.value)).toEqual([2, 5, 45]);
    const clarifierTag = tags.find((tag) => tag.id === "SIY-40404-002");
    expect(clarifier?.catalogPressuresPsi[0]?.citation).toEqual(clarifierTag?.function.citation);

    expect(separator?.state).toBe("energized");
    expect(separator?.pressurePsi?.value).toBe(45);
    expect(separator?.pressurePsi?.citation).toEqual(
      tags.find((tag) => tag.id === "SIY-40404-004")?.function.citation,
    );

    expect(homogenizerStuffing?.state).toBe("energized");
    expect(homogenizerStuffing?.pressurePsi?.value).toBe(45);
    expect(homogenizerStuffing?.pressurePsi?.citation).toEqual(
      parameter("homogenizer-inlet-pressure").value.citation,
    );

    const separatorOnly = simulateHtst(
      legal({ rawRegenEnabled: false, clarifierSeparatorEnabled: true }),
    );
    const separatorOnlyClarifier = separatorOnly.pumps.find((pump) => pump.tag === "SIY-40404-002");
    expect(separatorOnlyClarifier?.state).toBe("energized");
    expect(separatorOnlyClarifier?.pressurePsi).toBeNull();
    expect(separatorOnlyClarifier?.catalogPressuresPsi.map((reading) => reading.value)).toEqual([
      2, 5, 45,
    ]);

    const flush = simulateHtst({ ...idle, initialFlush: true, onWater: true, requestedFlowGpm: 150 });
    const flushClarifier = flush.pumps.find((pump) => pump.tag === "SIY-40404-002");
    expect(flushClarifier?.state).toBe("energized");
    expect(flushClarifier?.pressurePsi).toBeNull();
    expect(flushClarifier?.catalogPressuresPsi.map((reading) => reading.value)).toEqual([2, 5, 45]);
    expect(flush.doubts.some((doubt) => doubt.id === "clarifier-stuffing-mode")).toBe(true);

    const stopped = simulateHtst(idle);
    expect(stopped.pumps.find((pump) => pump.tag === "SIY-40404-001")?.state).toBe("de-energized");
    expect(stopped.pumps.find((pump) => pump.tag === "SIY-40404-001")?.pressurePsi).toBeNull();
    expect(stopped.levels.balanceTankGallons).toBeNull();
  });

  it("records a 2-stage homogenizer and refuses the unconfirmed 2,500 psi setpoint", () => {
    const snapshot = simulateHtst(legal());
    const equipment = htstEquipment.find((row) => row.id === "h-40404-007");
    expect(snapshot.homogenizer.stageCount.value).toBe(2);
    expect(snapshot.homogenizer.stageCount.citation).toEqual(equipment?.name.citation);
    expect(snapshot.homogenizer.stagePressurePsi).toBeNull();
    expect(snapshot.homogenizer.stageTags).toEqual(["PCV-40404-011", "PCV-40404-012"]);
    const refused = snapshot.refused.find((claim) => claim.id === "homogenizer-pressure-2500");
    expect(refused?.topic).toMatch(/2,500 psi/);
    expect(refused?.reason).toMatch(/not encoded/);

    const numbers: number[] = [];
    collectNumbers(snapshot.parameters, numbers);
    collectNumbers(snapshot.temperatures, numbers);
    collectNumbers(snapshot.flows, numbers);
    collectNumbers(snapshot.pressures, numbers);
    collectNumbers(snapshot.levels, numbers);
    collectNumbers(snapshot.pumps, numbers);
    collectNumbers(snapshot.hold, numbers);
    collectNumbers(snapshot.homogenizer, numbers);
    expect(numbers).not.toContain(2500);
    expect(numbers).not.toContain(7.43);
    expect(numbers).not.toContain(185);
    expect(numbers).not.toContain(13.5);
    expect(numbers).not.toContain(12.5);
    expect(numbers).not.toContain(0.005);
    expect(numbers).not.toContain(0.5);
    expect(numbers).not.toContain(6);
    expect(snapshot.refused.map((claim) => claim.id)).toEqual(unresolvedClaims.map((claim) => claim.id));
    expect(snapshot.doubts.some((doubt) => doubt.id === "hold-time-not-derived")).toBe(true);
    expect(snapshot.doubts.some((doubt) => doubt.id === "drt-agreement-not-in-catalog")).toBe(true);
    expect(snapshot.doubts.some((doubt) => doubt.id === "fv-40404-042-conflict")).toBe(true);
    expect(snapshot.doubts.some((doubt) => doubt.id === "glycol-high-pressure-trip")).toBe(true);
  });

  it("sets valve states only from catalog path words", () => {
    const producing = simulateHtst(legal());
    const valve = (tag: string) => producing.valves.find((item) => item.tag === tag);
    expect(valve("FV-40404-026")?.state).toBe("de-energized");
    expect(valve("LCV-40404-002")?.state).toBe("modulating");
    expect(valve("FV-40404-005")?.state).toBe("energized");
    expect(valve("FV-40404-006")?.state).toBe("energized");
    expect(valve("FV-40404-017")?.state).toBe("energized");
    expect(valve("FV-40404-018")?.state).toBe("energized");
    expect(valve("FV-40404-025")?.state).toBe("energized");
    expect(valve("FV-40404-022")?.state).toBe("energized");
    expect(valve("MPV-40404-061")?.state).toBe("de-energized");
    expect(valve("PCV-40404-024")?.state).toBe("modulating");
    expect(valve("FV-40404-041")).toBeUndefined();
    expect(valve("FCV-40404-043")).toBeUndefined();

    const water = simulateHtst({ ...idle, onWater: true, initialFlush: true });
    expect(water.valves.find((item) => item.tag === "FV-40404-026")?.state).toBe("energized");
    expect(water.valves.find((item) => item.tag === "FV-40404-022")?.state).toBe("de-energized");
    expect(water.valves.find((item) => item.tag === "FV-40404-005")?.state).toBe("de-energized");
    expect(water.valves.find((item) => item.tag === "MPV-40404-061")?.state).toBe("energized");
    expect(water.valves.find((item) => item.tag === "FV-40404-025")?.state).toBe("energized");

    const fillOnly = simulateHtst({ ...idle, onWater: true, balanceTankLevelControl: true });
    expect(fillOnly.valves.find((item) => item.tag === "FV-40404-026")?.state).toBe("energized");
    expect(fillOnly.valves.find((item) => item.tag === "LCV-40404-002")?.state).toBe("modulating");
    expect(fillOnly.valves.find((item) => item.tag === "FV-40404-025")?.state).toBe("de-energized");
    expect(fillOnly.valves.find((item) => item.tag === "FV-40404-021")?.state).toBe("de-energized");
    expect(fillOnly.valves.find((item) => item.tag === "MPV-40404-073")?.state).toBe("de-energized");

    const backpressure = simulateHtst({ ...idle, backpressureEnabled: true });
    expect(backpressure.valves.find((item) => item.tag === "FV-40404-022")?.state).toBe("energized");
    expect(backpressure.valves.find((item) => item.tag === "FV-40404-023")?.state).toBe("energized");
    expect(backpressure.valves.find((item) => item.tag === "MPV-40404-053")?.state).toBe("energized");
    expect(backpressure.valves.find((item) => item.tag === "PCV-40404-024")?.state).toBe("modulating");
    expect(backpressure.valves.find((item) => item.tag === "FV-40404-005")?.state).toBe("de-energized");

    const productPush = simulateHtst({ ...legal(), onWater: true });
    expect(productPush.valves.find((item) => item.tag === "MPV-40404-061")?.state).toBe("de-energized");

    const divert = simulateHtst(legal({ requestedFlowGpm: 50 }));
    expect(divert.uncommanded.some((item) => item.tag === "FV-40404-041")).toBe(true);
    expect(divert.uncommanded.some((item) => item.tag === "FCV-40404-043")).toBe(true);

    const commanded = [...producing.valves, ...producing.pumps, ...producing.uncommanded];
    expect(commanded.map((item) => item.tag).sort()).toEqual(tags.map((tag) => tag.tag.value).sort());
    expect(producing.uncommanded.some((item) => item.tag === "FV-40404-041")).toBe(true);
    expect(producing.uncommanded.some((item) => item.tag === "FCV-40404-043")).toBe(true);
    expect(producing.uncommanded.some((item) => item.tag === "FV-40404-042")).toBe(true);
    expect(producing.uncommanded.some((item) => item.tag === "PIT-40404-013")).toBe(true);
  });

  it("is deterministic and rejects a flow the catalog does not describe", () => {
    const command = legal({ requestedFlowGpm: 120, legalConditionSeconds: 30 });
    expect(simulateHtst(command)).toEqual(simulateHtst(command));
    expect(() => simulateHtst(legal({ requestedFlowGpm: -1 }))).toThrow(/requestedFlowGpm/);
    expect(() => simulateHtst(legal({ requestedFlowGpm: Number.NaN }))).toThrow(/requestedFlowGpm/);
    expect(() => simulateHtst(legal({ legalConditionSeconds: -1 }))).toThrow(/legalConditionSeconds/);
  });
});

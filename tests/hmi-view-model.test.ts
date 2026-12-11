import { describe, expect, it } from "vitest";
import { areas } from "../src/plant/areas.ts";
import { plantCatalog } from "../src/plant/index.ts";
import { tbdSetpoints } from "../src/plant/tbd.ts";
import { htstScreen, isAbnormal, overviewScreen } from "../src/hmi/view-model.ts";
import type { HmiReading } from "../src/hmi/types.ts";

const PROCESS_AREAS = ["RCV", "RAW", "HTST", "CHOC", "CRM", "PAST", "FIL", "PEW"];

const STATION_ORDER = [
  "balance-tank",
  "booster-pump",
  "regen-1",
  "clarifier",
  "separator",
  "standardizing",
  "vitamin-dosing",
  "chocolate-injection",
  "homogenizer",
  "legal-flow-meter",
  "heater",
  "hold-tube",
  "flow-diversion",
  "regen-return",
  "glycol-cooling",
  "back-pressure",
  "discharge",
];

function citedLeaves(): Array<{ value: string; source: string; confidence: string }> {
  const found: Array<{ value: string; source: string; confidence: string }> = [];
  const seen = new Set<unknown>();

  const visit = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    const record = node as Record<string, unknown>;
    const citation = record.citation;
    if (citation && typeof citation === "object" && "value" in record) {
      const source = (citation as { source?: unknown }).source;
      const confidence = (citation as { confidence?: unknown }).confidence;
      if (typeof source === "string" && typeof confidence === "string") {
        found.push({ value: String(record.value), source, confidence });
      }
    }
    for (const value of Object.values(record)) visit(value);
  };

  visit(plantCatalog);
  return found;
}

const leaves = citedLeaves();

function expectLeaf(value: string, source: string, confidence: string) {
  expect(
    leaves.some(
      (leaf) => leaf.value === value && leaf.source === source && leaf.confidence === confidence,
    ),
  ).toBe(true);
}

function expectReadingCited(reading: HmiReading) {
  expectLeaf(reading.label, reading.labelSource, reading.labelConfidence);
  expectLeaf(reading.value, reading.source, reading.confidence);
  if (reading.unit) {
    expect(reading.unitConfidence).not.toBeNull();
    expectLeaf(reading.unit, reading.unitSource, reading.unitConfidence ?? "");
  }
  expect(["high", "medium", "low", "inferred"]).toContain(reading.confidence);
  expect(["high", "medium", "low", "inferred"]).toContain(reading.labelConfidence);
}

describe("HMI view model", () => {
  it("lists the plant areas from the catalog, process path first", () => {
    const screen = overviewScreen();
    expect(screen.areas.map((area) => area.id).slice(0, PROCESS_AREAS.length)).toEqual(PROCESS_AREAS);
    expect(new Set(screen.areas.map((area) => area.id))).toEqual(new Set(areas.map((area) => area.id)));
    for (const area of screen.areas) {
      const source = areas.find((item) => item.id === area.id);
      expect(source).toBeTruthy();
      expect(area.title).toBe(source?.name.value);
      expect(area.summary).toBe(source?.summary.value);
      expectLeaf(area.title, area.titleSource, area.titleConfidence);
      expectLeaf(area.summary, area.summarySource, area.summaryConfidence);
      for (const reading of area.readings) expectReadingCited(reading);
    }
  });

  it("walks HTST #4 in process order using only catalog values", () => {
    const screen = htstScreen();
    expect(screen.stations.map((station) => station.id)).toEqual(STATION_ORDER);
    expectLeaf(screen.systemTag.value, screen.systemTag.source, screen.systemTag.confidence);
    expectReadingCited(screen.order);
    for (const station of screen.stations) {
      expectLeaf(station.title, station.titleSource, station.titleConfidence);
      expect(station.readings.length).toBeGreaterThan(0);
      for (const reading of station.readings) expectReadingCited(reading);
    }
  });

  it("shows the hold tube as 154 ft by 3 in at 20 seconds", () => {
    const hold = htstScreen().stations.find((station) => station.id === "hold-tube");
    expect(hold).toBeTruthy();
    const values = new Map(hold?.readings.map((reading) => [reading.id, reading]));
    expect(values.get("hold-tube-length")?.value).toBe("154");
    expect(values.get("hold-tube-length")?.unit).toBe("ft");
    expect(values.get("hold-tube-diameter")?.value).toBe("3");
    expect(values.get("hold-tube-diameter")?.unit).toBe("in");
    expect(values.get("hold-time")?.value).toBe("20");
    expect(values.get("hold-time")?.unit).toBe("seconds");
  });

  it("places back-pressure on PCV-40404-024 and keeps TBD as TBD", () => {
    const backPressure = htstScreen().stations.find((station) => station.id === "back-pressure");
    expect(backPressure?.readings.some((reading) => reading.id === "PCV-40404-024")).toBe(true);
    expect(backPressure?.readings.find((reading) => reading.id === "PCV-40404-024")?.label).toBe(
      "PCV-40404-024",
    );

    const shown = [
      ...overviewScreen().areas.flatMap((area) => area.readings),
      ...htstScreen().stations.flatMap((station) => station.readings),
      htstScreen().order,
      htstScreen().systemTag,
    ];
    const tbdShown = shown.filter((reading) => tbdSetpoints.some((row) => row.id === reading.id));
    expect(new Set(tbdShown.map((reading) => reading.id))).toEqual(
      new Set(tbdSetpoints.map((row) => row.id)),
    );
    for (const reading of tbdShown) expect(reading.value).toBe("TBD");
  });

  it("marks low and inferred readings and does not encode refused numbers", () => {
    const shown = [
      ...overviewScreen().areas.flatMap((area) => area.readings),
      ...htstScreen().stations.flatMap((station) => station.readings),
    ];
    expect(shown.some((reading) => reading.confidence === "low" || reading.labelConfidence === "low")).toBe(
      true,
    );
    expect(
      shown.some(
        (reading) => reading.confidence === "inferred" || reading.labelConfidence === "inferred",
      ),
    ).toBe(true);
    expect(shown.some((reading) => isAbnormal(reading.confidence) || isAbnormal(reading.labelConfidence))).toBe(
      true,
    );
    expect(isAbnormal("low")).toBe(true);
    expect(isAbnormal("inferred")).toBe(true);
    expect(isAbnormal("high")).toBe(false);
    expect(isAbnormal("medium")).toBe(false);
    for (const reading of shown) {
      expect(reading.value).not.toBe("7.43");
      expect(reading.value).not.toBe("2500");
      expect(reading.value).not.toBe("2,500");
    }
  });

  it("repeats silo and HTST vessels from the catalog count", () => {
    const raw = overviewScreen().areas.find((area) => area.id === "RAW");
    const past = overviewScreen().areas.find((area) => area.id === "PAST");
    const htst = overviewScreen().areas.find((area) => area.id === "HTST");
    expect(raw?.vessels).toEqual({ count: 10, readingId: "raw-silo-temperature" });
    expect(past?.vessels).toEqual({ count: 10, readingId: "pasteurized-silo-temperature" });
    expect(htst?.vessels).toEqual({ count: 4, readingId: "legal-temperature" });
  });
});

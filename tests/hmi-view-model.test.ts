import { describe, expect, it } from "vitest";
import { areas } from "../src/plant/areas.ts";
import { connectors } from "../src/plant/connectors.ts";
import { htstEquipment } from "../src/plant/htst-equipment.ts";
import { plantCatalog } from "../src/plant/index.ts";
import { plantEquipment } from "../src/plant/plant-equipment.ts";
import { streams } from "../src/plant/streams.ts";
import { tbdSetpoints } from "../src/plant/tbd.ts";
import { htstGraphic, htstScreen, isAbnormal, overviewGraphic, overviewScreen } from "../src/hmi/view-model.ts";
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

  it("draws one block per catalog equipment item and only catalog pipes", () => {
    const plant = overviewGraphic();
    const htst = htstGraphic();
    expect(plant.nodes.map((node) => node.id)).toEqual(
      expect.arrayContaining(plantEquipment.map((item) => item.id)),
    );
    expect(new Set(plant.nodes.map((node) => node.id)).size).toBe(plantEquipment.length);
    expect(new Set(htst.nodes.map((node) => node.id)).size).toBe(htstEquipment.length);

    for (const node of plant.nodes) {
      const equipment = plantEquipment.find((item) => item.id === node.id);
      expect(equipment).toBeTruthy();
      expect(node.label).toBe(equipment?.name.value);
      expectLeaf(node.label, node.source, node.confidence);
    }
    for (const node of htst.nodes) {
      const equipment = htstEquipment.find((item) => item.id === node.id);
      expect(equipment).toBeTruthy();
      expect(node.label).toBe(equipment?.name.value);
      expectLeaf(node.label, node.source, node.confidence);
    }

    for (const edge of plant.edges) {
      const connector = connectors.find((item) => item.id === edge.id);
      expect(connector).toBeTruthy();
      expect(edge.material).toBe(connector?.material.value);
      expect(edge.lineTag).toBe(connector?.tagsOnPath.value);
      expect(edge.from.id).not.toBe(edge.to.id);
      expectLeaf(edge.material, edge.materialSource, edge.materialConfidence);
      expectLeaf(edge.lineTag, edge.lineTagSource, edge.lineTagConfidence);
    }
    for (const edge of htst.edges) {
      const stream = streams.find((item) => item.id === edge.id);
      expect(stream).toBeTruthy();
      expect(edge.material).toBe(stream?.medium.value);
      expect(edge.lineTag).toBe(stream?.lineTagAsRead.value);
      expect(edge.from.id).not.toBe(edge.to.id);
      expectLeaf(edge.material, edge.materialSource, edge.materialConfidence);
      expectLeaf(edge.lineTag, edge.lineTagSource, edge.lineTagConfidence);
    }

    const receiving = plant.edges.find((edge) => edge.id === "P01");
    expect(receiving?.from.id).toBe("receiving-bays-1-4");
    expect(receiving?.to.id).toBe("raw-silos-1-10");
    expect(receiving?.from.targetId).toBe("RCV");
    expect(receiving?.to.targetId).toBe("RAW");

    const booster = htst.edges.find((edge) => edge.id === "S04");
    expect(booster?.from.id).toBe("tx-40404-001");
    expect(booster?.to.id).toBe("pc-40404-001");
    expect(booster?.from.targetId).toBe("balance-tank");
    expect(booster?.to.targetId).toBe("booster-pump");
    const cream = htst.edges.find((edge) => edge.id === "S17");
    if (cream) expect(isAbnormal(cream.confidence)).toBe(true);

    const plantIndex = new Map(plant.nodes.map((node, index) => [node.id, index]));
    expect(plantIndex.get("receiving-bays-1-4")).toBeLessThan(plantIndex.get("raw-silos-1-10") ?? 0);
    const htstIndex = new Map(htst.nodes.map((node, index) => [node.id, index]));
    expect(htstIndex.get("tx-40404-001")).toBeLessThan(htstIndex.get("pc-40404-001") ?? 0);
    expect(htstIndex.get("pc-40404-002")).toBeLessThan(htstIndex.get("cent-40404-003") ?? 0);
    expect(htstIndex.get("cent-40404-003")).toBeLessThan(htstIndex.get("h-40404-007") ?? 0);
    expect(htstIndex.get("hold-tube")).toBeLessThan(htstIndex.get("fdv") ?? 0);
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

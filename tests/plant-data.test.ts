import { describe, expect, it } from "vitest";
import {
  answeredQuestions,
  areas,
  citationErrors,
  connectors,
  documents,
  errata,
  htstEquipment,
  identity,
  openQuestions,
  parameters,
  pidInstruments,
  plantCatalog,
  plantEquipment,
  sequences,
  streams,
  tags,
  tbdSetpoints,
  unresolvedClaims,
} from "../src/plant/index.ts";
import type { Cited } from "../src/plant/types.ts";

const REQUIRED_DOCUMENT_IDS = [
  "D00",
  "D00-dup",
  "D01",
  "D02",
  "D03",
  "D04",
  "D05",
  "D06",
  "D07",
  "D08",
  "D09",
];

const REQUIRED_AREA_IDS = [
  "RCV",
  "RAW",
  "HTST",
  "CRM",
  "CHOC",
  "PVG",
  "PAST",
  "FVG",
  "FIL",
  "PEW",
  "UTIL",
  "CIP",
];

function cited<T>(value: T, source: string, confidence: Cited<T>["citation"]["confidence"]): Cited<T> {
  return { value, citation: { source, confidence } };
}

describe("citation contract", () => {
  it("rejects a value that has no citation", () => {
    const errors = citationErrors({ value: "168" });
    expect(errors.some((error) => /source/i.test(error))).toBe(true);
  });

  it("rejects a confidence outside the four allowed levels", () => {
    const errors = citationErrors({
      value: "168",
      citation: { source: "D04 §3.1.1", confidence: "guess" },
    });
    expect(errors.some((error) => /confidence/i.test(error))).toBe(true);
  });

  it("rejects a bare string that is not wrapped in a citation", () => {
    const errors = citationErrors({ note: "filled in later" });
    expect(errors.some((error) => /uncited/i.test(error))).toBe(true);
  });

  it("accepts an id plus a cited field", () => {
    const errors = citationErrors({
      id: "legal-temperature",
      name: cited("Legal pasteurization temperature", "D04 §3.1.1", "high"),
    });
    expect(errors).toEqual([]);
  });

  it("rejects an empty citation source", () => {
    const errors = citationErrors({
      value: "168",
      citation: { source: "   ", confidence: "high" },
    });
    expect(errors.some((error) => /source/i.test(error))).toBe(true);
  });

  it("reports every catalog value as cited", () => {
    expect(citationErrors(plantCatalog)).toEqual([]);
  });
});

describe("spec numbers", () => {
  it("keeps project 7209 and every supplied document id", () => {
    expect(identity.projectNumber.value).toBe("7209");
    expect(identity.projectNumber.citation.confidence).toBe("high");
    expect(identity.drawingNumber.value).toBe("PID404");
    expect(documents.map((document) => document.id)).toEqual(REQUIRED_DOCUMENT_IDS);
    for (const document of documents) {
      expect(document.projectNumber.value).toBe("7209");
      expect(document.projectNumber.citation.source.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("plant tables", () => {
  it("keeps the twelve areas", () => {
    expect(areas.map((area) => area.id)).toEqual(REQUIRED_AREA_IDS);
  });

  it("keeps 21 plant-equipment rows and 34 PID404 equipment rows", () => {
    expect(plantEquipment).toHaveLength(21);
    expect(htstEquipment).toHaveLength(34);
  });

  it("keeps all 75 HTST #4 spec tags, fully numbered", () => {
    expect(tags).toHaveLength(75);
    for (const tag of tags) {
      expect(tag.tag.value).toMatch(/^[A-Z]+-40404-\d{3}$/);
      expect(tag.tag.citation.source.trim().length).toBeGreaterThan(0);
      expect(["high", "medium", "low", "inferred"]).toContain(tag.tag.citation.confidence);
    }
    const waterInlet = tags.find((tag) => tag.tag.value === "FV-40404-026");
    expect(waterInlet?.function.value).toMatch(/water inlet/i);
    expect(waterInlet?.specTable.value).toContain("D05 T1");
    expect(waterInlet?.tag.citation.confidence).toBe("high");
  });

  it("keeps streams S01–S37 and connectors P01–P17", () => {
    expect(streams.map((stream) => stream.id)).toEqual(
      Array.from({ length: 37 }, (_, index) => `S${String(index + 1).padStart(2, "0")}`),
    );
    expect(connectors.map((connector) => connector.id)).toEqual(
      Array.from({ length: 17 }, (_, index) => `P${String(index + 1).padStart(2, "0")}`),
    );
  });

  it("keeps PID404 instrument reads, including unreadable digits", () => {
    expect(pidInstruments).toHaveLength(130);
    const uncertain = pidInstruments.filter((row) => row.tagAsRead.value.includes("?"));
    expect(uncertain).toHaveLength(105);
    expect(pidInstruments.some((row) => row.tagAsRead.value === "PI-40404-00?")).toBe(true);
  });
});

describe("errata and questions", () => {
  it("keeps errata E01 through E35", () => {
    expect(errata.map((item) => item.id)).toEqual(
      Array.from({ length: 35 }, (_, index) => `E${String(index + 1).padStart(2, "0")}`),
    );
    const airGap = errata.find((item) => item.id === "E20");
    expect(airGap?.finding.value).toMatch(/air gap/i);
    expect(airGap?.severity.value).toBe("medium");
  });

  it("keeps the open HX-40404-001 question unresolved", () => {
    expect(openQuestions.length).toBeGreaterThanOrEqual(9);
    expect(openQuestions.some((question) => question.prompt.value.includes("HX-40404-001"))).toBe(
      true,
    );
    expect(answeredQuestions.some((question) => question.prompt.value.includes("HX-40404-001"))).toBe(
      false,
    );
  });
});

describe("parameters, TBD, and refused numbers", () => {
  it("cites the legal temperature from the HTST narrative, not from an illegible table", () => {
    const legal = parameters.find((parameter) => parameter.id === "legal-temperature");
    expect(legal?.value.value).toBe("168");
    expect(legal?.unit.value).toBe("°F");
    expect(legal?.value.citation.confidence).toBe("high");
    expect(legal?.value.citation.source).toContain("D04");
    expect(legal?.value.citation.source).toContain("3.1.1");
  });

  it("keeps confirmed flow limits and does not invent 7.43 fps or 2,500 psi", () => {
    const lowFlow = parameters.find((parameter) => parameter.id === "legal-flow-minimum");
    expect(lowFlow?.value.value).toBe("101");
    expect(lowFlow?.unit.value).toBe("GPM");
    const velocity = parameters.find((parameter) => parameter.id === "legal-flow-minimum-velocity");
    expect(velocity?.value.value).toBe("4.9");
    expect(velocity?.unit.value).toBe("fps");
    const design = parameters.find((parameter) => parameter.id === "legal-flow-maximum");
    expect(design?.value.value).toBe("150");
    expect(design?.unit.value).toBe("GPM");

    const encoded = parameters.map((parameter) => parameter.value.value).join(" ");
    expect(encoded).not.toContain("7.43");
    expect(encoded).not.toMatch(/2,?500/);
    expect(unresolvedClaims.some((claim) => claim.topic.value.toLowerCase().includes("7.43"))).toBe(
      true,
    );
    expect(unresolvedClaims.some((claim) => /2,?500|homogenizer pressure setpoint/i.test(claim.topic.value))).toBe(
      true,
    );
  });

  it("does not pick one balance-tank air gap", () => {
    expect(parameters.find((parameter) => parameter.id === "balance-tank-air-gap")).toBeUndefined();
    expect(unresolvedClaims.some((claim) => /air gap/i.test(claim.topic.value))).toBe(true);
  });

  it("leaves specification TBD setpoints as TBD", () => {
    expect(tbdSetpoints).toHaveLength(43);
    for (const setpoint of tbdSetpoints) {
      expect(setpoint.value.value).toBe("TBD");
      expect(parameters.find((parameter) => parameter.id === setpoint.id)).toBeUndefined();
    }
    for (const id of [
      "d01-2.2-transfer-pump-pressure",
      "d02-2.5.4.1-cip-hours",
      "d03-2.3.2.2-cip-complete",
      "d04-11.1.2.10-flush-time",
      "d05-12.1-shutdown-flush",
      "d08-2.4-mix-temperature",
      "d09-2.4.4-line-charge-flow",
    ]) {
      expect(tbdSetpoints.some((setpoint) => setpoint.id === id)).toBe(true);
    }
  });
});

describe("sequence citations", () => {
  it("cites readable sequence headings and keeps a garbled title garbled", () => {
    const byId = new Map(sequences.map((sequence) => [sequence.id, sequence]));
    expect(byId.get("D04-5.4")?.title.value).toBe("Enable Raw Regen");
    expect(byId.get("D04-6.5")?.title.value).toBe("Chocolate Slurry Injection");
    expect(byId.get("D04-9.4")?.title.value).toBe("Normal Stop Sequence");
    expect(byId.get("D04-11.3")?.title.value).toBe("Water Recirc from Diversion Event");
    expect(byId.get("D05-12.1")?.title.value).toBe("Normal Shutdown (From Production)");

    const eStep = byId.get("D04-9.5");
    expect(eStep?.title.value).toBe("E-Step Sequence");
    expect(eStep?.title.citation.confidence).not.toBe("high");
    expect(eStep?.title.citation.doubt).toBeTruthy();
  });
});

describe("overconfident readings", () => {
  const citedValues: { path: string; value: string; confidence: string; doubt?: string }[] = [];

  function walk(node: unknown, path: string): void {
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`));
      return;
    }
    if (typeof node === "object" && node !== null && "value" in node && "citation" in node) {
      const citedValue = node as {
        value: unknown;
        citation: { confidence: string; doubt?: string };
      };
      if (typeof citedValue.value === "string") {
        citedValues.push({
          path,
          value: citedValue.value,
          confidence: citedValue.citation.confidence,
          doubt: citedValue.citation.doubt,
        });
      }
      return;
    }
    if (typeof node === "object" && node !== null) {
      for (const [key, value] of Object.entries(node)) {
        if (key !== "id") {
          walk(value, `${path}.${key}`);
        }
      }
    }
  }

  walk(plantCatalog, "$");

  it("does not confirm an illegible table or complete an unread digit at high confidence", () => {
    const offenders = citedValues.filter(
      (item) =>
        item.confidence === "high" &&
        (/confirmed \(HTST FS T21\)/.test(item.value) ||
          /→\s+\d{3}/.test(item.value) ||
          /corrected to\s+\d+/.test(item.value) ||
          /\?{2,}|\(\?|HP\?/.test(item.value) ||
          (item.value.includes("?") && /confirmed/i.test(item.value))),
    );
    expect(offenders).toEqual([]);
  });

  it("marks inferred tie-ins as inferred", () => {
    const offenders = citedValues.filter(
      (item) =>
        /— inferred|tie-in inferred|spec-inferred|lines are inferred|tag inferred/i.test(item.value) &&
        item.confidence !== "inferred",
    );
    expect(offenders).toEqual([]);
  });

  it("doubts the air gap and the partly legible CIP flow on the drawing rows", () => {
    const tank = htstEquipment.find((row) => row.id === "tx-40404-001");
    expect(tank?.dataOnDrawing.citation.doubt).toMatch(/air gap/i);
    const skid = htstEquipment.find((row) => row.id === "htst-40404-010");
    expect(skid?.dataOnDrawing.citation.doubt).toMatch(/185/);
    expect(htstEquipment.filter((row) => row.tag.value === "HX-40404-001")).toHaveLength(0);
  });
});

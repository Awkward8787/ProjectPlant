import { describe, expect, it } from "vitest";
import { areas, answeredQuestions, connectors, plantEquipment } from "../src/plant/index.ts";

describe("accuracy audit citations", () => {
  it("cites the legal mag meter after the homogenizer from D04 §2.3", () => {
    const plate = answeredQuestions.find((question) => question.id === "q-answered-1");
    expect(plate?.answer.citation.source).toMatch(/D04 §2\.3/);
    expect(plate?.answer.citation.source).not.toMatch(/5\.5\.4/);
    expect(plate?.answer.citation.source).not.toMatch(/T21/);
    expect(plate?.answer.citation.doubt ?? "").toMatch(/§2\.3/);
    expect(plate?.answer.citation.doubt ?? "").not.toMatch(/order above is the §16 narrative/i);
    expect(plate?.answer.value).toMatch(/legal mag meter/);
  });

  it("does not take 140 °F or heat tracing from D09 Table 3 or D05 Table 19", () => {
    const slurry = connectors.find((connector) => connector.id === "P11");
    expect(slurry?.material.value).toContain("140");
    expect(slurry?.material.citation.source).toMatch(/D08 §2\.4/);
    expect(slurry?.material.citation.source).toMatch(/PID404/);
    expect(slurry?.material.citation.source).not.toBe("D09 T3; D05 T19");
    expect(slurry?.material.citation.confidence).not.toBe("high");
    expect(slurry?.material.citation.doubt ?? "").toMatch(/Table 19/);
    expect(slurry?.tagsOnPath.citation.source).toBe("D09 T3; D05 T19");
  });

  it("cites glycol 27 to 42 °F from the cooling narrative, not Table 18", () => {
    const glycol = connectors.find((connector) => connector.id === "P17");
    expect(glycol?.material.value).toContain("27");
    expect(glycol?.material.value).toContain("42");
    expect(glycol?.material.citation.source).toMatch(/16\.1\.4/);
    for (const field of [glycol?.from, glycol?.to, glycol?.material, glycol?.tagsOnPath]) {
      expect(field?.citation.source ?? "").not.toMatch(/T18/);
      expect(field?.citation.source ?? "").not.toMatch(/T21/);
    }
    expect(glycol?.tagsOnPath.citation.source).toMatch(/T12/);
    expect(glycol?.tagsOnPath.citation.doubt ?? "").toMatch(/\(DE\)/);
  });

  it("cites pasteurized discharge at 35 °F from the cooling and discharge sections", () => {
    const discharge = connectors.find((connector) => connector.id === "P03");
    expect(discharge?.material.value).toContain("35");
    expect(discharge?.material.citation.source).toMatch(/2\.10\.1/);
    expect(discharge?.material.citation.source).toMatch(/16\.1\.10/);
    expect(discharge?.material.citation.source).not.toBe("D07 T2–T3; D06 T5");
    expect(discharge?.tagsOnPath.citation.source).toBe("D07 T2–T3; D06 T5");
  });

  it("cites cream fat from §16.1.6 and cream inlet temperature from §16.1.11", () => {
    const cream = connectors.find((connector) => connector.id === "P07");
    expect(cream?.material.value).toMatch(/42/);
    expect(cream?.material.value).toMatch(/130/);
    expect(cream?.material.citation.source).toMatch(/16\.1\.6/);
    expect(cream?.material.citation.source).toMatch(/16\.1\.11/);
    expect(cream?.material.citation.source).not.toMatch(/T14/);
    expect(cream?.tagsOnPath.citation.source).toBe("D05 T14, T20, 16.1.11");
  });

  it("cites the slurry mixer 140 °F target from D08 §2.4", () => {
    const mixers = plantEquipment.find((row) => row.id === "slurry-mixers-1-2");
    expect(mixers?.keyData.value).toContain("140");
    expect(mixers?.keyData.citation.source).toMatch(/D08 §2\.4/);
    expect(mixers?.name.citation.source).toBe("D08 T2–T6");
    const chocolate = areas.find((area) => area.id === "CHOC");
    expect(chocolate?.summary.value).toContain("140");
    expect(chocolate?.summary.citation.source).toMatch(/D08 §2\.4/);
  });
});

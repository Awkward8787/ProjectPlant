import { describe, expect, it } from "vitest";
import { errata, openQuestions, parameters } from "../src/plant/index.ts";
import { buildUpsetDrills } from "../src/training/drills.ts";
import { listErrata } from "../src/training/errata-view.ts";
import { lookupTag } from "../src/training/lookup.ts";
import { catalogReadPort } from "../src/training/port.ts";
import { buildQuizBank, sourceIsUsable } from "../src/training/questions.ts";
import { scoreChoice, scoreDrillSet } from "../src/training/scoring.ts";
import { buildStudyGuides } from "../src/training/study.ts";
import { areas } from "../src/plant/areas.ts";

const port = catalogReadPort();

describe("drill scoring", () => {
  it("scores a matching choice as one point", () => {
    expect(scoreChoice({ correctChoiceId: "divert", selectedChoiceId: "divert" })).toEqual({
      correct: true,
      points: 1,
      maxPoints: 1,
    });
  });

  it("scores a wrong choice as zero", () => {
    const score = scoreChoice({ correctChoiceId: "divert", selectedChoiceId: "forward" });
    expect(score.correct).toBe(false);
    expect(score.points).toBe(0);
    expect(score.maxPoints).toBe(1);
  });

  it("scores a blank choice as zero", () => {
    expect(scoreChoice({ correctChoiceId: "divert", selectedChoiceId: "" }).points).toBe(0);
  });

  it("totals a set of drill scores", () => {
    const total = scoreDrillSet([
      scoreChoice({ correctChoiceId: "a", selectedChoiceId: "a" }),
      scoreChoice({ correctChoiceId: "b", selectedChoiceId: "no" }),
    ]);
    expect(total).toEqual({ points: 1, maxPoints: 2, fraction: 0.5 });
  });

  it("scores the cited upset drills from the catalog", () => {
    const drills = buildUpsetDrills(port);
    expect(drills.map((drill) => drill.id)).toEqual([
      "temperature-divert",
      "pump-trip",
      "low-balance-tank",
      "overspeed-flow",
      "hot-water-steam-loss",
      "glycol-loss",
      "chocolate-divert-drain",
      "low-flow",
      "differential-loss",
      "power-loss",
    ]);

    const scores = drills.map((drill) =>
      scoreChoice({ correctChoiceId: drill.correctChoiceId, selectedChoiceId: drill.correctChoiceId }),
    );
    expect(scoreDrillSet(scores)).toEqual({ points: 10, maxPoints: 10, fraction: 1 });

    for (const drill of drills) {
      expect(drill.choices.some((choice) => choice.id === drill.correctChoiceId)).toBe(true);
      expect(new Set(drill.choices.map((choice) => choice.id)).size).toBe(drill.choices.length);
      expect(drill.explanation.source.trim().length).toBeGreaterThan(0);
      expect(drill.explanation.text.length).toBeGreaterThan(0);
      expect(drill.facts.length).toBeGreaterThan(0);
      for (const fact of drill.facts) {
        expect(sourceIsUsable(fact.source)).toBe(true);
        expect(["high", "medium", "low", "inferred"]).toContain(fact.confidence);
      }
    }
  });

  it("cites the 25 second forward-flow delay, not the 20 second hold", () => {
    const drill = buildUpsetDrills(port).find((item) => item.id === "temperature-divert");
    const fact = drill?.facts.find((item) => item.id === "forward-flow-delay");
    const delay = port.parameter("forward-flow-delay");
    const hold = port.parameter("hold-time");
    expect(delay?.name.value).toBe("Minimum steady legal condition before forward flow");
    expect(delay?.value.value).toBe("25");
    expect(delay?.unit.value).toBe("seconds");
    expect(delay?.value.citation.source).toBe("D04 §3.1.4");
    expect(fact?.label).toBe(delay?.name.value);
    expect(fact?.value).toBe("25 seconds");
    expect(fact?.source).toBe("D04 §3.1.4");
    expect(hold?.name.value).toBe("Hold tube time");
    expect(hold?.value.value).toBe("20");
    expect(hold?.value.citation.source).toBe("D05 §16.1.8");
    expect(fact?.source).not.toBe(hold?.value.citation.source);
  });

  it("cites the divert threshold and does not invent a live temperature", () => {
    const drill = buildUpsetDrills(port).find((item) => item.id === "temperature-divert");
    expect(drill).toBeTruthy();
    const text = `${drill?.situation} ${drill?.explanation.text}`;
    expect(text).toContain("168");
    expect(drill?.explanation.source).toContain("D04 §4.1.1");
    expect(text).not.toMatch(/\b16[0-7]\b/);
    expect(drill?.situation.toLowerCase()).not.toContain("currently");
  });

  it("refuses an unconfirmed overspeed divert and the 7.43 fps figure", () => {
    const drill = buildUpsetDrills(port).find((item) => item.id === "overspeed-flow");
    expect(drill?.explanation.source).toContain("D04 §3.1.3");
    expect(drill?.explanation.text).toContain("150");
    expect(drill?.explanation.text).toContain("101");
    expect(drill?.explanation.text).toContain("7.43");
    expect(drill?.explanation.text.toLowerCase()).toContain("not confirmed");
    const correct = drill?.choices.find((choice) => choice.id === drill.correctChoiceId);
    expect(correct?.label.toLowerCase()).not.toContain("confirmed divert");
  });

  it("sends diverted chocolate to drain and keeps 2,500 psi out of the drills", () => {
    const drills = buildUpsetDrills(port);
    const chocolate = drills.find((item) => item.id === "chocolate-divert-drain");
    expect(chocolate?.explanation.source).toContain("D04 §6.5.11");
    expect(chocolate?.explanation.text.toLowerCase()).toContain("drain");
    const blob = drills
      .map((drill) => `${drill.situation} ${drill.explanation.text} ${drill.choices.map((c) => c.label).join(" ")}`)
      .join("\n");
    expect(blob).not.toContain("2,500");
    expect(blob).not.toContain("2500");
  });
});

describe("no question without a source", () => {
  it("rejects a blank source and an em dash", () => {
    expect(sourceIsUsable("D04 §3.1.1")).toBe(true);
    expect(sourceIsUsable("")).toBe(false);
    expect(sourceIsUsable("   ")).toBe(false);
    expect(sourceIsUsable("—")).toBe(false);
    expect(sourceIsUsable(undefined)).toBe(false);
  });

  it("drops unsourced question-file rows and keeps only sourced quiz items", () => {
    const { questions, dropped, cards } = buildQuizBank();
    expect(questions.length).toBeGreaterThan(0);
    expect(cards.length).toBeGreaterThan(0);

    for (const question of questions) {
      expect(sourceIsUsable(question.source)).toBe(true);
      expect(question.choices.some((choice) => choice.id === question.correctChoiceId)).toBe(true);
    }
    for (const card of cards) {
      expect(sourceIsUsable(card.source)).toBe(true);
    }

    const droppedIds = dropped.map((item) => item.id);
    expect(droppedIds).toContain("qfile-duplicate-hx");
    expect(droppedIds).toContain("qfile-cream-colour");
    for (const open of openQuestions) {
      expect(droppedIds).toContain(open.id);
    }
    for (const item of dropped) {
      expect(item.reason).toBe("no source");
    }

    const correctLabels = questions.map(
      (question) => question.choices.find((choice) => choice.id === question.correctChoiceId)?.label ?? "",
    );
    expect(correctLabels.join("\n")).not.toMatch(/2,500 psi is the homogenizer setpoint/);
    expect(questions.length).toBeGreaterThanOrEqual(parameters.length);
  });
});

describe("tag lookup and study guides", () => {
  it("returns tag, function, interlock, source, and confidence", () => {
    const hit = lookupTag(port, "fv-40404-041");
    expect(hit?.tag).toBe("FV-40404-041");
    expect(hit?.function.toLowerCase()).toContain("glycol");
    expect(hit?.source).toBe("D05 T12, T18");
    expect(hit?.confidence).toBe("high");
    expect(hit?.interlocks.some((item) => item.text.toLowerCase().includes("de-energiz"))).toBe(true);
    expect(hit?.interlocks.every((item) => sourceIsUsable(item.source))).toBe(true);
  });

  it("records no interlock sentence when the catalog has none", () => {
    const hit = lookupTag(port, "FV-40404-026");
    expect(hit?.interlocks).toEqual([]);
    expect(lookupTag(port, "NO-SUCH-TAG")).toBeUndefined();
  });

  it("builds one study guide per plant area from cited rows", () => {
    const guides = buildStudyGuides(port);
    expect(guides.map((guide) => guide.areaId)).toEqual(areas.map((area) => area.id));
    const htst = guides.find((guide) => guide.areaId === "HTST");
    expect(htst?.summary).toContain("168");
    expect(sourceIsUsable(htst?.summarySource ?? "")).toBe(true);
    expect(htst?.equipment.length).toBeGreaterThan(0);
    const util = guides.find((guide) => guide.areaId === "UTIL");
    expect(util?.equipment).toEqual([]);
  });

  it("lists all 35 errata with sources", () => {
    const rows = listErrata();
    expect(rows).toHaveLength(35);
    expect(rows).toHaveLength(errata.length);
    expect(rows[0]?.id).toBe("E01");
    expect(rows[34]?.id).toBe("E35");
    for (const row of rows) {
      expect(sourceIsUsable(row.findingSource)).toBe(true);
      expect(sourceIsUsable(row.correctionSource)).toBe(true);
    }
  });
});

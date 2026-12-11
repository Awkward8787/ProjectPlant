import { describe, expect, it } from "vitest";
import { tbdSetpoints } from "../src/plant/tbd.ts";
import { catalogReadPort } from "../src/training/port.ts";
import { buildUpsetDrills } from "../src/training/drills.ts";
import { engineUpsets } from "../src/training/live-upset.ts";

describe("drills wired to the process model and sequences", () => {
  it("diverts the engine on low temperature, low flow, differential loss, and power loss", () => {
    const engine = engineUpsets();
    expect(engine.lowTemp.position).toBe("divert");
    expect(engine.lowTemp.reasons).toContain("temperature-below-legal");
    expect(engine.lowFlow.position).toBe("divert");
    expect(engine.lowFlow.reasons).toContain("flow-below-minimum");
    expect(engine.differential.position).toBe("divert");
    expect(engine.differential.reasons).toContain("differential-below-minimum");
    expect(engine.power.position).toBe("divert");
    expect(engine.power.reasons).toEqual(["power-loss"]);
    expect(engine.power.mode).toBe("Power Outage");
  });

  it("keeps TBD values as TBD inside the engine", () => {
    const rows = engineUpsets().tbd;
    expect(rows.map((row) => row.id).sort()).toEqual(tbdSetpoints.map((row) => row.id).sort());
    for (const row of rows) expect(row.value).toBe("TBD");
  });

  it("shows the engine result on the temperature, flow, differential, and power drills", () => {
    const drills = buildUpsetDrills(catalogReadPort());
    for (const id of ["temperature-divert", "low-flow", "differential-loss", "power-loss"]) {
      const drill = drills.find((item) => item.id === id);
      expect(drill?.engine?.position).toBe("divert");
    }
    expect(drills.find((item) => item.id === "temperature-divert")?.engine?.reasons).toContain(
      "temperature-below-legal",
    );
    expect(drills.find((item) => item.id === "power-loss")?.engine?.source).toBe("D05 §13.1.1");
  });
});

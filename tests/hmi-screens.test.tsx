import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App.tsx";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.pushState({}, "", "/");
});

describe("HMI screens", () => {
  it("shows catalog areas with a confidence badge on every reading", () => {
    render(<App />);
    expect(screen.getByText(/not a substitute for plant SOPs or qualified training/i)).toBeTruthy();
    expect(screen.getByText("7209")).toBeTruthy();
    for (const name of [
      "Raw receiving",
      "Raw silos",
      "HTST #1–#4",
      "Chocolate slurry",
      "Cream cooling",
      "Pasteurized silos",
      "Fillers",
      "PEW system",
    ]) {
      expect(screen.getAllByRole("button", { name }).length).toBeGreaterThan(0);
    }
    expect(screen.getByText("P01")).toBeTruthy();
    expect(screen.getAllByText("Raw milk").length).toBeGreaterThan(0);

    const readings = screen.getAllByRole("group");
    expect(readings.length).toBeGreaterThan(0);
    for (const reading of readings) {
      expect(within(reading).getAllByText(/^(high|medium|low|inferred)$/).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText("TBD").length).toBeGreaterThan(0);
    const abnormal = document.querySelectorAll("[data-confidence='low'], [data-confidence='inferred']");
    expect(abnormal.length).toBeGreaterThan(0);
    for (const badge of abnormal) {
      expect(badge.className).toContain("badge-abnormal");
    }
  });

  it("opens HTST #4 as one process graphic and a faceplate", () => {
    render(<App />);
    const htst = screen.getAllByRole("button", { name: "HTST #1–#4" });
    const area = htst[0];
    if (!area) throw new Error("HTST control missing");
    fireEvent.click(area);

    const graphic = screen.getByRole("region", { name: "HTST #4 process graphic" });
    expect(document.querySelector(".station-list")).toBeNull();
    expect(within(graphic).getByText("S04")).toBeTruthy();
    expect(within(graphic).getByText("S09")).toBeTruthy();
    expect(within(graphic).getByText("S11")).toBeTruthy();
    expect(within(graphic).getByText("S25")).toBeTruthy();
    expect(within(graphic).getByText("S27")).toBeTruthy();
    expect(within(graphic).getByRole("button", { name: /clarifier/i }).textContent).toMatch(/S10 from PC-40404-002/);
    expect(within(graphic).getByRole("button", { name: /separator/i }).textContent).toMatch(/S14 to standardizer/);
    expect(within(graphic).getByRole("button", { name: /Regen 2/i }).textContent).toMatch(/S18 from standardizer/);
    expect(within(graphic).getByText("HX-40404-001 owner unresolved")).toBeTruthy();
    expect(within(graphic).getByText("126")).toBeTruthy();
    expect(within(graphic).getByText("53")).toBeTruthy();
    expect(within(graphic).getByText("153")).toBeTruthy();
    expect(within(graphic).getByText("130")).toBeTruthy();
    expect(within(graphic).getByText("35")).toBeTruthy();
    expect(within(graphic).getByText("24")).toBeTruthy();
    expect(within(graphic).getByText(/pasteurized absolute not stated/i)).toBeTruthy();
    expect(graphic.textContent).toMatch(/catalog setpoint/);
    expect(graphic.textContent).not.toMatch(/°F raw out/);
    expect(graphic.textContent).not.toMatch(/°F out/);
    expect(within(graphic).getByRole("button", { name: /Legal flow/i }).textContent).toMatch(/GPM/);
    expect(within(graphic).getByRole("button", { name: /Flow diversion/i }).textContent).toMatch(/FDV/);

    const balance = within(graphic).getByRole("button", { name: /Balance tank/i });
    fireEvent.click(balance);
    expect(balance.getAttribute("aria-pressed")).toBe("true");
    const face = screen.getByRole("dialog", { name: /Balance tank/i });
    expect(face.id).toBe("balance-tank");
    expect(within(face).getByText("FV-40404-026")).toBeTruthy();
    fireEvent.keyDown(face, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(within(graphic).getByRole("button", { name: /hold tube/i }));
    const hold = screen.getByRole("dialog", { name: /20-second hold tube/i });
    expect(within(hold).getByText("154")).toBeTruthy();
    expect(within(hold).getByText("168")).toBeTruthy();
    fireEvent.keyDown(hold, { key: "Escape" });

    fireEvent.click(within(graphic).getByRole("button", { name: /PCV-40404-024/i }));
    expect(screen.getByRole("dialog", { name: /PCV-40404-024/i })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "TBD setpoints" }));
    const tbd = screen.getByRole("dialog", { name: /TBD setpoints/i });
    const marks = within(tbd).getAllByText("TBD");
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) expect(mark.textContent).toBe("TBD");
    expect(within(tbd).queryByText("2500")).toBeNull();
    expect(within(tbd).queryByText("7.43")).toBeNull();

    expect(screen.getByRole("button", { name: "Zoom in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeTruthy();

    const main = screen.getByRole("main");
    expect(main.scrollWidth).toBeLessThanOrEqual(main.clientWidth + 1);

    fireEvent.click(screen.getByRole("button", { name: /PROJECT MOCKINGBIRD - PLANT 1/i }));
    expect(screen.getByRole("button", { name: /Raw receiving/i })).toBeTruthy();
  });

  it("runs startup, diverts on a low temperature, acknowledges, and recovers", () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole("button", { name: "HTST #1–#4" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Start startup" }));
    expect(screen.getByText(/water inlet path/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Complete step" }));
    expect(screen.getByText(/level transmitter/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Low temperature" }));
    const graphic = screen.getByRole("region", { name: "HTST #4 process graphic" });
    expect(graphic.getAttribute("data-fdd")).toBe("divert");
    const alarms = screen.getByRole("list", { name: "Alarms" });
    const row = within(alarms).getAllByRole("listitem")[0];
    if (!row) throw new Error("alarm row missing");
    const stamp = within(row).getByRole("time").textContent ?? "";
    expect(stamp.length).toBeGreaterThan(0);
    expect(row.textContent).toMatch(/unacknowledged/);
    expect(row.textContent).toMatch(/Hold-tube outlet, tag unread/);
    expect(row.textContent).not.toMatch(/TIT-40404-\d/);
    expect(row.textContent).toMatch(/below the cited divert threshold/i);
    const alarm = screen.getByRole("status", { name: "Alarm" });
    expect(alarm.getAttribute("data-acknowledged")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Acknowledge alarm" }));
    const acked = within(screen.getByRole("list", { name: "Alarms" })).getAllByRole("listitem")[0];
    if (!acked) throw new Error("acknowledged alarm missing");
    expect(within(acked).getByRole("time").textContent).toBe(stamp);
    expect(acked.textContent).toMatch(/acknowledged/);
    expect(screen.getByRole("status", { name: "Alarm" }).getAttribute("data-acknowledged")).toBe("true");
    expect(graphic.getAttribute("data-fdd")).toBe("divert");

    fireEvent.click(screen.getByRole("button", { name: "Recover forward flow" }));
    expect(screen.getByRole("region", { name: "HTST #4 process graphic" }).getAttribute("data-fdd")).toBe(
      "forward",
    );
  });
});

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
    expect(screen.getByRole("button", { name: /Raw receiving/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Raw silos/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /HTST #1–#4/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Chocolate slurry/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Cream cooling/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Pasteurized silos/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Fillers/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /PEW system/i })).toBeTruthy();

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

  it("opens HTST #4 with catalog temperatures, the hold tube, and PCV-40404-024", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /HTST #1–#4/i }));
    expect(screen.getByRole("heading", { name: /Balance tank/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /20-second hold tube/i })).toBeTruthy();
    expect(screen.getByText("154")).toBeTruthy();
    expect(screen.getAllByText("PCV-40404-024").length).toBeGreaterThan(0);
    expect(screen.getByText("FV-40404-026")).toBeTruthy();
    expect(screen.getAllByText("168").length).toBeGreaterThan(0);
    expect(screen.getAllByText("TBD").length).toBeGreaterThan(0);

    const main = screen.getByRole("main");
    expect(main.scrollWidth).toBeLessThanOrEqual(main.clientWidth + 1);

    fireEvent.click(screen.getByRole("button", { name: /PROJECT MOCKINGBIRD - PLANT 1/i }));
    expect(screen.getByRole("button", { name: /Raw receiving/i })).toBeTruthy();
  });
});

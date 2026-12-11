import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App.tsx";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.pushState({}, "", "/");
});

describe("training shell", () => {
  it("shows the training disclaimer and a real cited tag", async () => {
    render(<App />);
    expect(
      screen.getByText(/not a substitute for plant SOPs or qualified training/i),
    ).toBeTruthy();
    expect(screen.getByText("7209")).toBeTruthy();
    const htst = screen.getAllByRole("button", { name: "HTST #1–#4" });
    const area = htst[0];
    if (!area) throw new Error("HTST control missing");
    fireEvent.click(area);
    const graphic = screen.getByRole("region", { name: "HTST #4 process graphic" });
    expect(within(graphic).getAllByText("168").length).toBeGreaterThan(0);
    fireEvent.click(within(graphic).getByRole("button", { name: /Balance tank/i }));
    expect(within(screen.getByRole("dialog", { name: /Balance tank/i })).getByText("FV-40404-026")).toBeTruthy();
  });
});

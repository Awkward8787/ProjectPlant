import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    const htst = screen.getByRole("button", { name: /HTST #1–#4/i });
    fireEvent.click(htst);
    expect(screen.getByText("FV-40404-026")).toBeTruthy();
    expect(screen.getAllByText("168").length).toBeGreaterThan(0);
  });
});

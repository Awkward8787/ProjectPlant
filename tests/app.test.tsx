import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App.tsx";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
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
    expect(screen.getByText("168")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Chocolate slurry/i }));
    expect(screen.getByText(/D08 §2\.4/)).toBeTruthy();
    expect(screen.getByText(/140 °F/)).toBeTruthy();
  });
});

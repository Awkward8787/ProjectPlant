import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App.tsx";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.location.hash = "";
});

describe("training screens", () => {
  it("keeps the plant reference on the default route", () => {
    window.location.hash = "";
    render(<App />);
    expect(screen.getAllByRole("button", { name: /HTST #1–#4/i }).length).toBeGreaterThan(0);
  });

  it("marks a wrong divert choice and cites the spec", () => {
    window.location.hash = "#/train/drills/temperature-divert";
    render(<App />);
    expect(screen.getByRole("heading", { name: /temperature drop forces a divert/i })).toBeTruthy();
    const wrong = screen.getByRole("button", { name: /stay in forward flow/i });
    fireEvent.click(wrong);
    expect(wrong.className).toContain("is-incorrect");
    expect(screen.getAllByText(/D04 §4.1.1/).length).toBeGreaterThan(0);
    expect(screen.getByText(/does not match the cited answer/i)).toBeTruthy();
  });

  it("looks up a tag with its interlock", () => {
    window.location.hash = "#/train/tags";
    render(<App />);
    fireEvent.change(screen.getByLabelText(/tag or function/i), {
      target: { value: "FV-40404-041" },
    });
    expect(screen.getAllByText(/de-energizes on high PIT-020/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/No interlock sentence is recorded/i)).toBeNull();
  });

  it("asks a sourced quiz question and lists unsourced drops", () => {
    window.location.hash = "#/train/quiz";
    render(<App />);
    expect(screen.getAllByText(/D04 §3.1.1/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Left out, no source \(11\)/i)).toBeTruthy();
    const wrong = screen.getByRole("button", { name: /101 GPM/i });
    fireEvent.click(wrong);
    expect(wrong.className).toContain("is-incorrect");
    expect(screen.getByText(/does not match the cited answer/i)).toBeTruthy();
  });

  it("shows all 35 errata", () => {
    window.location.hash = "#/train/errata";
    render(<App />);
    expect(screen.getByRole("heading", { name: /document discrepancies/i })).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(35);
    expect(screen.getByText("E35")).toBeTruthy();
    for (const article of screen.getAllByRole("article")) {
      expect(article.querySelectorAll(".badge")).toHaveLength(1);
    }
  });
});

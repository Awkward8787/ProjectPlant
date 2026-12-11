import { describe, expect, it } from "vitest";
import { loadSession, saveSession } from "../src/plant/session.ts";
import { SESSION_STORAGE_KEY } from "../src/plant/types.ts";

function memoryStore() {
  const items = new Map<string, string>();
  return {
    getItem(key: string) {
      return items.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      items.set(key, value);
    },
  };
}

describe("training session", () => {
  it("starts with no area selected and the disclaimer unacknowledged", () => {
    const state = loadSession(memoryStore());
    expect(state).toEqual({
      version: 1,
      selectedAreaId: null,
      disclaimerAcknowledged: false,
    });
  });

  it("round-trips through the localStorage key", () => {
    const store = memoryStore();
    saveSession(store, {
      version: 1,
      selectedAreaId: "HTST",
      disclaimerAcknowledged: true,
    });
    expect(store.getItem(SESSION_STORAGE_KEY)).toContain("HTST");
    expect(loadSession(store).selectedAreaId).toBe("HTST");
    expect(loadSession(store).disclaimerAcknowledged).toBe(true);
  });

  it("drops a stored payload with the wrong version", () => {
    const store = memoryStore();
    store.setItem(SESSION_STORAGE_KEY, JSON.stringify({ version: 0, selectedAreaId: "HTST" }));
    expect(loadSession(store).selectedAreaId).toBeNull();
  });

  it("drops malformed JSON", () => {
    const store = memoryStore();
    store.setItem(SESSION_STORAGE_KEY, "{");
    expect(loadSession(store).disclaimerAcknowledged).toBe(false);
  });

  it("persists only the three session fields", () => {
    const store = memoryStore();
    saveSession(store, {
      version: 1,
      selectedAreaId: "HTST",
      disclaimerAcknowledged: true,
      token: "secret",
    } as unknown as Parameters<typeof saveSession>[1]);
    const stored = JSON.parse(store.getItem(SESSION_STORAGE_KEY) ?? "{}") as Record<string, unknown>;
    expect(Object.keys(stored).sort()).toEqual([
      "disclaimerAcknowledged",
      "selectedAreaId",
      "version",
    ]);
    expect(stored).not.toHaveProperty("token");
  });

  it("drops extra stored keys and unknown area ids", () => {
    const store = memoryStore();
    store.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        selectedAreaId: "Bearer secret-token",
        disclaimerAcknowledged: false,
        password: "nope",
      }),
    );
    expect(loadSession(store)).toEqual({
      version: 1,
      selectedAreaId: null,
      disclaimerAcknowledged: false,
    });
  });
});

import { SESSION_STORAGE_KEY, type TrainingSessionState } from "./types.ts";

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function initialSession(): TrainingSessionState {
  return {
    version: 1,
    selectedAreaId: null,
    disclaimerAcknowledged: false,
  };
}

export function loadSession(store: KeyValueStore): TrainingSessionState {
  const raw = store.getItem(SESSION_STORAGE_KEY);
  if (!raw) {
    return initialSession();
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isSession(parsed)) {
      return initialSession();
    }
    return parsed;
  } catch {
    return initialSession();
  }
}

export function saveSession(store: KeyValueStore, state: TrainingSessionState): void {
  store.setItem(SESSION_STORAGE_KEY, JSON.stringify(state));
}

function isSession(value: unknown): value is TrainingSessionState {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    record.version === 1 &&
    (record.selectedAreaId === null || typeof record.selectedAreaId === "string") &&
    typeof record.disclaimerAcknowledged === "boolean"
  );
}

import { areas } from "./areas.ts";
import { SESSION_STORAGE_KEY, type TrainingSessionState } from "./types.ts";

const AREA_IDS = new Set(areas.map((area) => area.id));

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
    return {
      version: 1,
      selectedAreaId: knownArea(parsed.selectedAreaId),
      disclaimerAcknowledged: parsed.disclaimerAcknowledged,
    };
  } catch {
    return initialSession();
  }
}

export function saveSession(store: KeyValueStore, state: TrainingSessionState): void {
  const payload: TrainingSessionState = {
    version: 1,
    selectedAreaId: knownArea(state.selectedAreaId),
    disclaimerAcknowledged: state.disclaimerAcknowledged === true,
  };
  store.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
}

function knownArea(value: string | null): string | null {
  return value !== null && AREA_IDS.has(value) ? value : null;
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

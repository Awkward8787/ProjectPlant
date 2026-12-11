import { areaSequences } from "./areas.ts";
import { htstSequences } from "./htst.ts";
import type { Sequence } from "./types.ts";

export const allSequences: Sequence[] = [...htstSequences, ...areaSequences];

const byId = new Map(allSequences.map((sequence) => [sequence.id, sequence]));

export function sequenceById(id: string): Sequence {
  const found = byId.get(id);
  if (!found) {
    throw new Error(`unknown sequence ${id}`);
  }
  return found;
}

import type { Citation, Cited, Confidence } from "./types.ts";

export function c<T>(
  value: T,
  source: string,
  confidence: Confidence,
  doubt?: string,
): Cited<T> {
  const citation: Citation = { source, confidence };
  if (doubt !== undefined && doubt.trim().length > 0) {
    citation.doubt = doubt;
  }
  return { value, citation };
}

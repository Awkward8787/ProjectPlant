import { CONFIDENCE_LEVELS, type Confidence } from "./types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCitedShape(node: Record<string, unknown>): boolean {
  const keys = Object.keys(node);
  return (
    keys.includes("value") &&
    keys.includes("citation") &&
    keys.every((key) => key === "value" || key === "citation")
  );
}

function isBrokenCited(node: Record<string, unknown>): boolean {
  const keys = Object.keys(node);
  return keys.includes("value") && !keys.includes("citation") && keys.every((key) => key === "value");
}

function isConfidence(value: unknown): value is Confidence {
  return typeof value === "string" && (CONFIDENCE_LEVELS as readonly string[]).includes(value);
}

/**
 * Walk a catalog. Every leaf must sit inside `{ value, citation }`.
 * `id` strings are structural keys, not plant facts.
 */
export function citationErrors(root: unknown): string[] {
  const errors: string[] = [];
  walk(root, "$", errors);
  return errors;
}

function walk(node: unknown, path: string, errors: string[]): void {
  if (Array.isArray(node)) {
    node.forEach((item, index) => {
      walk(item, `${path}[${index}]`, errors);
    });
    return;
  }

  if (isRecord(node) && isBrokenCited(node)) {
    errors.push(`${path} source missing`);
    errors.push(`${path} confidence invalid`);
    return;
  }

  if (isRecord(node) && isCitedShape(node)) {
    checkCitation(node.citation, path, errors);
    if (Array.isArray(node.value) || isRecord(node.value)) {
      walk(node.value, `${path}.value`, errors);
    }
    return;
  }

  if (isRecord(node)) {
    for (const [key, value] of Object.entries(node)) {
      if (key === "id") {
        if (typeof value !== "string" || value.trim().length === 0) {
          errors.push(`${path}.id must be a non-empty string`);
        }
        continue;
      }
      walk(value, `${path}.${key}`, errors);
    }
    return;
  }

  errors.push(`${path} is an uncited ${node === null ? "null" : typeof node}`);
}

function checkCitation(citation: unknown, path: string, errors: string[]): void {
  if (!isRecord(citation)) {
    errors.push(`${path} source missing`);
    errors.push(`${path} confidence invalid`);
    return;
  }
  const source = citation.source;
  if (typeof source !== "string" || source.trim().length === 0) {
    errors.push(`${path} source missing`);
  }
  if (!isConfidence(citation.confidence)) {
    errors.push(`${path} confidence invalid`);
  }
  if ("doubt" in citation && citation.doubt !== undefined) {
    if (typeof citation.doubt !== "string" || citation.doubt.trim().length === 0) {
      errors.push(`${path} doubt must be a non-empty string when present`);
    }
  }
}

import { parameters, tbdSetpoints, unresolvedClaims } from "../plant/index.ts";
import type { HtstTag } from "../plant/types.ts";
import { tags } from "../plant/tags.ts";
import type { RefusedClaim, SpecReading, TbdReading } from "./types.ts";

const NUMERIC = /^-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/;

export function parameterReading(id: string): SpecReading<number | string> {
  const parameter = parameters.find((item) => item.id === id);
  if (!parameter) {
    throw new Error(`catalog parameter ${id} is missing`);
  }
  const raw = parameter.value.value.trim();
  return {
    catalogId: id,
    value: NUMERIC.test(raw) ? Number(raw.replace(/,/g, "")) : raw,
    unit: parameter.unit.value,
    citation: parameter.value.citation,
  };
}

export function specNumber(id: string): SpecReading<number> {
  const reading = parameterReading(id);
  if (typeof reading.value !== "number") {
    throw new Error(`catalog parameter ${id} is not a number`);
  }
  return { ...reading, value: reading.value };
}

export function specText(id: string): SpecReading<string> {
  const reading = parameterReading(id);
  if (typeof reading.value !== "string") {
    throw new Error(`catalog parameter ${id} is not text`);
  }
  return { ...reading, value: reading.value };
}

export function allParameterReadings(): SpecReading<number | string>[] {
  return parameters.map((parameter) => parameterReading(parameter.id));
}

export function allTbdReadings(): TbdReading[] {
  return tbdSetpoints.map((setpoint) => ({
    id: setpoint.id,
    name: setpoint.name.value,
    value: setpoint.value.value,
    citation: setpoint.value.citation,
  }));
}

export function allRefusedClaims(): RefusedClaim[] {
  return unresolvedClaims.map((claim) => ({
    id: claim.id,
    topic: claim.topic.value,
    reason: claim.reason.value,
    citation: claim.reason.citation,
  }));
}

export function requireTag(id: string): HtstTag {
  const tag = tags.find((item) => item.id === id);
  if (!tag) {
    throw new Error(`catalog tag ${id} is missing`);
  }
  return tag;
}

/** Pressures written inside a tag function. The citation stays on that function. */
export function pressuresNamedOnTag(id: string, pattern: RegExp): SpecReading<number>[] {
  const tag = requireTag(id);
  const match = tag.function.value.match(pattern);
  if (!match) {
    throw new Error(`tag ${id} function does not state the expected pressures`);
  }
  return match.slice(1).map((raw) => ({
    catalogId: id,
    value: Number(raw),
    unit: "psi",
    citation: tag.function.citation,
  }));
}

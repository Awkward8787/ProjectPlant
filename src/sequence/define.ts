import { c } from "../plant/cite.ts";
import type { Cited, Confidence, Requirement, Sequence, SequenceStep } from "./types.ts";

export function cited(
  value: string,
  source: string,
  confidence: Confidence = "high",
  doubt?: string,
): Cited<string> {
  return c(value, source, confidence, doubt);
}

export function req(id: string, condition: string, source: string): Requirement {
  return { id, condition: c(condition, source, "high") };
}

export function step(
  id: string,
  section: string,
  action: string,
  source: string,
  completesOn: string,
  confidence: Confidence = "high",
  doubt?: string,
  requires?: Requirement[],
): SequenceStep {
  const built: SequenceStep = {
    id,
    section: c(section, source, confidence, doubt),
    action: c(action, source, confidence, doubt),
    completesOn: c(completesOn, source, confidence, doubt),
  };
  if (requires && requires.length > 0) {
    built.requires = requires;
  }
  return built;
}

export function sequence(input: {
  id: string;
  catalogId?: string;
  documentId: string;
  title: string;
  titleSource: string;
  titleConfidence?: Confidence;
  titleDoubt?: string;
  from: readonly string[];
  fromSource: string;
  fromConfidence?: Confidence;
  fromDoubt?: string;
  completesIn: string;
  completesSource: string;
  completesConfidence?: Confidence;
  completesDoubt?: string;
  steps: SequenceStep[];
}): Sequence {
  const confidence = input.fromConfidence ?? "high";
  const built: Sequence = {
    id: input.id,
    documentId: c(input.documentId, input.titleSource, "high"),
    title: c(input.title, input.titleSource, input.titleConfidence ?? "high", input.titleDoubt),
    fromModes: input.from.map((mode) => c(mode, input.fromSource, confidence, input.fromDoubt)),
    completesIn: c(
      input.completesIn,
      input.completesSource,
      input.completesConfidence ?? "high",
      input.completesDoubt,
    ),
    steps: input.steps,
  };
  if (input.catalogId) {
    built.catalog = { id: input.catalogId };
  }
  return built;
}

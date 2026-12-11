import type { Sequence, SequenceRun } from "./types.ts";

export function begin(sequence: Sequence, mode: string): SequenceRun {
  const allowed = sequence.fromModes.map((item) => item.value);
  if (!allowed.includes(mode)) {
    return {
      sequenceId: sequence.id,
      index: 0,
      mode,
      completedStepIds: [],
      blocked: `${sequence.id} starts from ${allowed.join(" or ")}. Current mode is ${mode}.`,
      status: "rejected",
    };
  }
  return {
    sequenceId: sequence.id,
    index: 0,
    mode,
    completedStepIds: [],
    blocked: null,
    status: "active",
  };
}

export function completeStep(
  run: SequenceRun,
  sequence: Sequence,
  event: string,
  facts: Record<string, boolean>,
): SequenceRun {
  if (run.status !== "active") {
    return { ...run, status: "blocked", blocked: run.blocked ?? "sequence is not active" };
  }
  const current = sequence.steps[run.index];
  if (!current) {
    return { ...run, status: "blocked", blocked: "no current step" };
  }
  if (event !== current.completesOn.value) {
    return { ...run, status: "blocked", blocked: "unexpected event" };
  }
  const missing = (current.requires ?? []).filter((requirement) => facts[requirement.id] !== true);
  const firstMissing = missing[0];
  if (firstMissing) {
    return {
      ...run,
      status: "blocked",
      blocked: `${firstMissing.condition.value} (${firstMissing.condition.citation.source})`,
    };
  }
  const completedStepIds = [...run.completedStepIds, current.id];
  const nextIndex = run.index + 1;
  if (nextIndex >= sequence.steps.length) {
    return {
      sequenceId: sequence.id,
      index: nextIndex,
      mode: sequence.completesIn.value,
      completedStepIds,
      blocked: null,
      status: "complete",
    };
  }
  return {
    sequenceId: sequence.id,
    index: nextIndex,
    mode: run.mode,
    completedStepIds,
    blocked: null,
    status: "active",
  };
}

export function walk(sequence: Sequence, facts: Record<string, boolean>): SequenceRun {
  const startMode = sequence.fromModes[0]?.value ?? "";
  let run = begin(sequence, startMode);
  while (run.status === "active") {
    const current = sequence.steps[run.index];
    if (!current) {
      return { ...run, status: "blocked", blocked: "no current step" };
    }
    const next = completeStep(run, sequence, current.completesOn.value, facts);
    if (next.status === "blocked" || next.status === "rejected") {
      return next;
    }
    run = next;
  }
  return run;
}

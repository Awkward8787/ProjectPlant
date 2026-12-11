import {
  createRun,
  fddView,
  startStartup,
  tbdReadings,
  tickTowardTargets,
  triggerUpset,
  type FddView,
  type TbdShown,
} from "../hmi/htst-run.ts";

export interface EngineUpset extends FddView {
  mode?: string;
}

export interface EngineUpsets {
  lowTemp: EngineUpset;
  lowFlow: EngineUpset;
  differential: EngineUpset;
  power: EngineUpset;
  tbd: TbdShown[];
}

function settled() {
  let run = startStartup(createRun());
  for (let i = 0; i < 40; i += 1) run = tickTowardTargets(run);
  return run;
}

/** Same divert decisions the HTST screen uses. */
export function engineUpsets(): EngineUpsets {
  const base = settled();
  const power = triggerUpset(base, "power-loss");
  return {
    lowTemp: fddView(triggerUpset(base, "low-temp")),
    lowFlow: fddView(triggerUpset(base, "low-flow")),
    differential: fddView(triggerUpset(base, "differential-loss")),
    power: { ...fddView(power), mode: power.sequence.mode.value },
    tbd: tbdReadings(base),
  };
}

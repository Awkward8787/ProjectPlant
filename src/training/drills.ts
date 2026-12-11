import type { Confidence } from "../plant/types.ts";
import type { PlantReadPort } from "./port.ts";
import { sourceIsUsable } from "./questions.ts";
import { engineUpsets } from "./live-upset.ts";

export interface CitedFact {
  id: string;
  label: string;
  value: string;
  source: string;
  confidence: Confidence;
  doubt?: string;
}

export interface DrillChoice {
  id: string;
  label: string;
}

export interface DrillEngine {
  position: "forward" | "divert";
  reasons: string[];
  source: string;
}

export interface UpsetDrill {
  id: string;
  title: string;
  situation: string;
  prompt: string;
  facts: CitedFact[];
  choices: DrillChoice[];
  correctChoiceId: string;
  engine?: DrillEngine;
  explanation: {
    text: string;
    source: string;
    confidence: Confidence;
    doubt?: string;
  };
}

const RANK: Record<Confidence, number> = { high: 0, medium: 1, low: 2, inferred: 3 };

function weakest(levels: Confidence[]): Confidence {
  return levels.reduce((current, level) => (RANK[level] > RANK[current] ? level : current));
}

function joinSources(sources: string[]): string {
  return [...new Set(sources.filter((source) => sourceIsUsable(source)))].join("; ");
}

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new Error(`catalog record missing: ${label}`);
  }
  return value;
}

function parameterFact(port: PlantReadPort, id: string): CitedFact {
  const param = must(port.parameter(id), id);
  return {
    id,
    label: param.name.value,
    value: `${param.value.value} ${param.unit.value}`,
    source: param.value.citation.source,
    confidence: param.value.citation.confidence,
    doubt: param.value.citation.doubt,
  };
}

function tagFact(port: PlantReadPort, id: string): CitedFact {
  const tag = must(port.tag(id), id);
  return {
    id,
    label: tag.tag.value,
    value: tag.function.value,
    source: tag.function.citation.source,
    confidence: tag.function.citation.confidence,
    doubt: tag.function.citation.doubt,
  };
}

export function buildUpsetDrills(port: PlantReadPort): UpsetDrill[] {
  const engine = engineUpsets();
  const wired: Record<string, DrillEngine> = {
    "temperature-divert": engine.lowTemp,
    "low-flow": engine.lowFlow,
    "differential-loss": engine.differential,
    "power-loss": engine.power,
  };
  return [
    temperatureDivert(port),
    pumpTrip(port),
    lowBalanceTank(port),
    overspeedFlow(port),
    hotWaterSteamLoss(port),
    glycolLoss(port),
    chocolateDivert(port),
    lowFlow(port),
    differentialLoss(port),
    powerLoss(port),
  ].map((drill) => {
    const live = wired[drill.id];
    return live ? { ...drill, engine: live } : drill;
  });
}

function finish(
  id: string,
  title: string,
  situation: string,
  prompt: string,
  facts: CitedFact[],
  choices: DrillChoice[],
  correctChoiceId: string,
  text: string,
): UpsetDrill {
  return {
    id,
    title,
    situation,
    prompt,
    facts,
    choices,
    correctChoiceId,
    explanation: {
      text,
      source: joinSources(facts.map((fact) => fact.source)),
      confidence: weakest(facts.map((fact) => fact.confidence)),
    },
  };
}

function temperatureDivert(port: PlantReadPort): UpsetDrill {
  const divert = parameterFact(port, "legal-temperature-divert");
  const legal = parameterFact(port, "legal-temperature");
  const delay = parameterFact(port, "forward-flow-delay");
  const fdv = must(port.htstEquipment("fdv"), "fdv");
  const sequence = must(port.sequence("D04-11.3"), "D04-11.3");
  const facts: CitedFact[] = [
    divert,
    legal,
    delay,
    {
      id: "fdv-divert-path",
      label: "Flow diversion device, divert path",
      value: fdv.outputs.value,
      source: fdv.outputs.citation.source,
      confidence: fdv.outputs.citation.confidence,
      doubt: fdv.outputs.citation.doubt,
    },
    {
      id: "diversion-section",
      label: "Section title after a diversion",
      value: sequence.title.value,
      source: sequence.title.citation.source,
      confidence: sequence.title.citation.confidence,
      doubt: sequence.title.citation.doubt,
    },
  ];
  return finish(
    "temperature-divert",
    "Temperature drop forces a divert",
    "Product temperature is below the divert threshold. The process model on this drill reports the flow diversion device. The stimulus is not a catalog setpoint.",
    "What does the specification require?",
    facts,
    [
      {
        id: "divert",
        label: "Divert. Temperature below the threshold is not forward flow.",
      },
      {
        id: "forward",
        label: "Stay in forward flow and send product to cooling.",
      },
      {
        id: "chocolate-drain",
        label: "Send this divert to the chocolate drain.",
      },
      {
        id: "retune",
        label: "Change the legal temperature and remain in forward flow.",
      },
    ],
    "divert",
    `The divert threshold is ${divert.value}. The legal pasteurization temperature is ${legal.value}. Divert and leak-detect go back to the balance tank. Forward flow waits for ${delay.value} of steady legal condition. The catalog cites the section title "${sequence.title.value}" and does not include the step text.`,
  );
}

function pumpTrip(port: PlantReadPort): UpsetDrill {
  const booster = tagFact(port, "SIY-40404-001");
  const clarifier = tagFact(port, "SIY-40404-002");
  const regenPressure = parameterFact(port, "booster-pressure-raw-regen");
  const inlet = parameterFact(port, "homogenizer-inlet-pressure");
  const erratum = must(port.erratum("E01"), "E01");
  const facts: CitedFact[] = [
    booster,
    clarifier,
    regenPressure,
    inlet,
    {
      id: "E01",
      label: "Errata E01 finding",
      value: erratum.finding.value,
      source: erratum.finding.citation.source,
      confidence: erratum.finding.citation.confidence,
    },
  ];
  return finish(
    "pump-trip",
    "Booster pump trip",
    "The raw milk booster has tripped. The catalog names the pump and a raw-regen pressure. It does not name a trip setpoint.",
    "Which statement matches the catalog?",
    facts,
    [
      {
        id: "name-booster",
        label: "Name the pump SIY-40404-001. Do not call it PC-4040X-002. Do not invent a trip setpoint.",
      },
      { id: "wrong-tag", label: "The booster tag is SIY-40404-002." },
      { id: "trip-24", label: "Use 24 psi as the trip setpoint." },
      { id: "trip-45", label: "Use 45 psi as the booster trip setpoint." },
    ],
    "name-booster",
    `${booster.label} is the raw milk booster: ${booster.value}. Errata E01: ${erratum.finding.value} ${erratum.correction.value} The raw-regen pressure is ${regenPressure.value}. That is not a trip setpoint. ${inlet.label} is ${inlet.value}, for the homogenizer, not the booster. No booster trip setpoint is in the catalog.`,
  );
}

function lowBalanceTank(port: PlantReadPort): UpsetDrill {
  const capacity = parameterFact(port, "balance-tank-capacity");
  const operating = parameterFact(port, "balance-tank-operating-level");
  const freeboard = parameterFact(port, "balance-tank-freeboard");
  const level = tagFact(port, "LIT-40404-001");
  const levelSwitch = tagFact(port, "LSH-40404-001");
  const inletValve = tagFact(port, "LCV-40404-002");
  const airGap = must(port.unresolved("balance-tank-air-gap"), "balance-tank-air-gap");
  const facts: CitedFact[] = [
    capacity,
    operating,
    freeboard,
    level,
    levelSwitch,
    inletValve,
    {
      id: airGap.id,
      label: "Balance tank air gap",
      value: airGap.topic.value,
      source: airGap.reason.citation.source,
      confidence: airGap.topic.citation.confidence,
      doubt: airGap.reason.value,
    },
  ];
  return finish(
    "low-balance-tank",
    "Low balance tank",
    "Balance tank level is below the cited operating level. This screen does not show a live level.",
    "What can you cite, and what must you leave alone?",
    facts,
    [
      {
        id: "cite-level",
        label:
          "Use the cited operating level and the level instruments. Do not invent a low-level trip. The air gap is unresolved, so it is not a fill target.",
      },
      { id: "capacity-trip", label: "Treat tank capacity as the low-level setpoint." },
      { id: "switch-modulates", label: "The level switch is the modulating inlet controller." },
      {
        id: "air-gap-target",
        label: "Fill until the air gap is satisfied. The catalog settled that distance.",
      },
    ],
    "cite-level",
    `Operating level is ${operating.value} in a ${capacity.value} tank, with ${freeboard.value} freeboard. ${level.label} transmits level. ${inletValve.label} modulates the raw inlet. ${levelSwitch.label} is a level switch, not the modulating controller. The air gap is unresolved, so it is not a fill target. No low-level trip setpoint is in the catalog.`,
  );
}

function overspeedFlow(port: PlantReadPort): UpsetDrill {
  const minimum = parameterFact(port, "legal-flow-minimum");
  const maximum = parameterFact(port, "legal-flow-maximum");
  const velocity = parameterFact(port, "legal-flow-minimum-velocity");
  const unresolved = must(port.unresolved("design-velocity-7.43"), "design-velocity-7.43");
  const facts: CitedFact[] = [
    minimum,
    maximum,
    velocity,
    {
      id: unresolved.id,
      label: "Unconfirmed velocity",
      value: "7.43 fps is not confirmed",
      source: unresolved.reason.citation.source,
      confidence: unresolved.topic.citation.confidence,
      doubt: unresolved.reason.value,
    },
  ];
  return finish(
    "overspeed-flow",
    "Overspeed flow",
    "Flow is above the cited legal maximum. This screen does not show a live flow.",
    "Which flow statement is confirmed?",
    facts,
    [
      {
        id: "cited-band",
        label:
          "Cite 101 GPM minimum and 150 GPM maximum. 7.43 fps is not a confirmed velocity. No overspeed divert is cited in D04 §3.1.3.",
      },
      { id: "use-7-43", label: "Use 7.43 fps as the design velocity and keep the flow legal." },
      { id: "max-is-min", label: "The maximum legal flow is 101 GPM." },
      {
        id: "confirmed-divert",
        label: "D04 §3.1.3 states a confirmed divert above 150 GPM.",
      },
    ],
    "cited-band",
    `D04 §3.1.3 states ${maximum.value} maximum and ${minimum.value} minimum at ${velocity.value}. 7.43 fps is not confirmed. The catalog does not confirm an overspeed divert.`,
  );
}

function hotWaterSteamLoss(port: PlantReadPort): UpsetDrill {
  const inlet = parameterFact(port, "hot-water-inlet");
  const outlet = parameterFact(port, "hot-water-outlet");
  const productIn = parameterFact(port, "heating-product-inlet");
  const productOut = parameterFact(port, "heating-product-outlet");
  const divert = parameterFact(port, "legal-temperature-divert");
  const startupShut = tagFact(port, "FV-40404-035");
  const startupMod = tagFact(port, "TCV-40404-036");
  const prodShut = tagFact(port, "FV-40404-038");
  const prodMod = tagFact(port, "TCV-40404-039");
  const unresolved = must(port.unresolved("hx-40404-001-owner"), "hx-40404-001-owner");
  const facts: CitedFact[] = [
    inlet,
    outlet,
    productIn,
    productOut,
    divert,
    startupShut,
    startupMod,
    prodShut,
    prodMod,
    {
      id: unresolved.id,
      label: "Steam exchanger tag",
      value: unresolved.topic.value,
      source: unresolved.reason.citation.source,
      confidence: unresolved.topic.citation.confidence,
      doubt: unresolved.reason.value,
    },
  ];
  return finish(
    "hot-water-steam-loss",
    "Loss of hot water or steam",
    "Steam supply to the hot water set is lost. This screen does not show a live temperature.",
    "Which valves are the production steam train, and what heat is cited?",
    facts,
    [
      {
        id: "production-train",
        label:
          "Production steam uses FV-40404-038 and TCV-40404-039. Cited heating still ends at the divert threshold. Do not assign HX-40404-001.",
      },
      {
        id: "startup-train",
        label: "The production steam valves are FV-40404-035 and TCV-40404-036.",
      },
      { id: "inlet-153", label: "The hot water inlet is 153 °F." },
      { id: "hx-confirmed", label: "HX-40404-001 is the confirmed steam exchanger." },
    ],
    "production-train",
    `Production steam shut-off is ${prodShut.label}. Production steam modulation is ${prodMod.label}. Start-up steam is ${startupShut.label} and ${startupMod.label}. Hot water is ${inlet.value} in and ${outlet.value} out. Heating takes product from ${productIn.value} to ${productOut.value}. The divert threshold is ${divert.value}. Which exchanger carries HX-40404-001 is unresolved.`,
  );
}

function glycolLoss(port: PlantReadPort): UpsetDrill {
  const glycolIn = parameterFact(port, "glycol-inlet");
  const glycolOut = parameterFact(port, "glycol-outlet");
  const cooling = parameterFact(port, "cooling-outlet-temperature");
  const deenergize = tagFact(port, "FV-40404-041");
  const otherValve = tagFact(port, "FV-40404-042");
  const trip = tagFact(port, "PIT-40404-020");
  const regenOut = parameterFact(port, "regen1-pasteurized-outlet");
  const facts: CitedFact[] = [glycolIn, glycolOut, cooling, deenergize, otherValve, trip, regenOut];
  return finish(
    "glycol-loss",
    "Glycol loss",
    "Glycol supply to the cooling section is lost. This screen does not show a live temperature.",
    "What cooling facts are cited?",
    facts,
    [
      {
        id: "cited-glycol",
        label:
          "Glycol is 27 °F in and 42 °F out. Cooling outlet is 35 °F. FV-40404-041 de-energizes on high PIT-40404-020. No glycol-loss setpoint is cited.",
      },
      { id: "reversed", label: "Glycol inlet is 42 °F and the outlet is 27 °F." },
      { id: "wrong-valve", label: "FV-40404-042 de-energizes on high cooler pressure." },
      { id: "fifty-three", label: "The cooling outlet target is 53 °F." },
    ],
    "cited-glycol",
    `Glycol runs from ${glycolIn.value} to ${glycolOut.value}. Cooling outlet is ${cooling.value}. ${deenergize.label}: ${deenergize.value}. ${trip.label}: ${trip.value}. ${otherValve.label} is ${otherValve.value}. ${regenOut.label} is ${regenOut.value}, which is not the cooling outlet. No glycol-loss setpoint is in the catalog.`,
  );
}

function chocolateDivert(port: PlantReadPort): UpsetDrill {
  const divert = parameterFact(port, "chocolate-divert");
  const scope = parameterFact(port, "chocolate-injection-scope");
  const connector = must(port.connector("P15"), "P15");
  const dischargeDrain = tagFact(port, "MPV-40404-060");
  const mixproofDrain = tagFact(port, "MPV-40404-072");
  const slurryDrain = tagFact(port, "FV-40404-067");
  const facts: CitedFact[] = [
    divert,
    scope,
    {
      id: "P15",
      label: "Divert path",
      value: connector.to.value,
      source: connector.to.citation.source,
      confidence: connector.to.citation.confidence,
    },
    dischargeDrain,
    mixproofDrain,
    slurryDrain,
  ];
  return finish(
    "chocolate-divert-drain",
    "Chocolate divert to drain",
    "Chocolate milk is in diversion. White milk uses a different return path.",
    "Where does diverted chocolate go?",
    facts,
    [
      {
        id: "drain",
        label:
          "Flush the chocolate to drain. Recover nothing. Do not use product recirc. White milk returns to the balance tank. Chocolate injection is HTST 3 and 4 only.",
      },
      { id: "balance", label: "Return the chocolate to the balance tank, the same path as white milk." },
      { id: "recirc", label: "Send the chocolate to product recirc." },
      { id: "all-htst", label: "Chocolate runs on all four HTST systems." },
    ],
    "drain",
    `Diverted chocolate is ${divert.value}. The path is ${connector.to.value}. Chocolate injection scope is ${scope.value}. Drain tags include ${dischargeDrain.label}, ${mixproofDrain.label}, and ${slurryDrain.label}. Nothing is recovered on chocolate.`,
  );
}

function lowFlow(port: PlantReadPort): UpsetDrill {
  const minimum = parameterFact(port, "legal-flow-minimum");
  const maximum = parameterFact(port, "legal-flow-maximum");
  return finish(
    "low-flow",
    "Flow below the legal minimum",
    "The legal meter is below the cited minimum. The process model decides the flow diversion device.",
    "What does the specification require?",
    [minimum, maximum],
    [
      { id: "divert", label: "Divert. Flow below the cited minimum is not forward flow." },
      { id: "forward", label: "Stay in forward flow." },
      { id: "raise-max", label: "Treat the maximum as the minimum and stay forward." },
    ],
    "divert",
    `Legal flow is ${minimum.value} to ${maximum.value}. Flow below the minimum is not forward flow.`,
  );
}

function differentialLoss(port: PlantReadPort): UpsetDrill {
  const minimum = parameterFact(port, "regen-differential-minimum");
  return finish(
    "differential-loss",
    "Regen differential below the minimum",
    "Pasteurized-over-raw differential is below the cited minimum. The process model decides the flow diversion device.",
    "What does the specification require?",
    [minimum],
    [
      { id: "divert", label: "Divert. Differential below the cited minimum is not forward flow." },
      { id: "forward", label: "Stay in forward flow." },
      { id: "ignore", label: "Ignore the differential and keep cooling in forward flow." },
    ],
    "divert",
    `The cited minimum pasteurized-over-raw differential is ${minimum.value}. Below that is not forward flow.`,
  );
}

function powerLoss(port: PlantReadPort): UpsetDrill {
  const sequence = must(port.sequence("D05-13.1"), "D05-13.1");
  return finish(
    "power-loss",
    "Power loss",
    "Power is lost. The sequence machine removes forward flow. No power-loss temperature is in the catalog.",
    "What does the specification require?",
    [
      {
        id: "D05-13.1",
        label: "Section title",
        value: sequence.title.value,
        source: sequence.title.citation.source,
        confidence: sequence.title.citation.confidence,
        doubt: sequence.title.citation.doubt,
      },
    ],
    [
      { id: "divert", label: "Remove forward flow. Do not invent a power-loss temperature." },
      { id: "forward", label: "Keep forward flow and hold the last legal temperature." },
      { id: "guess", label: "Show 0 °F because the instruments went dark." },
    ],
    "divert",
    `The cited section is "${sequence.title.value}". Forward flow is removed. A power-loss temperature is not in the catalog.`,
  );
}

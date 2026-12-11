import { answeredQuestions } from "../plant/questions.ts";
import { areas } from "../plant/areas.ts";
import { connectors } from "../plant/connectors.ts";
import { htstEquipment } from "../plant/htst-equipment.ts";
import { identity } from "../plant/identity.ts";
import { parameters } from "../plant/parameters.ts";
import { pidInstruments } from "../plant/pid-instruments.ts";
import { plantEquipment } from "../plant/plant-equipment.ts";
import { streams } from "../plant/streams.ts";
import { tags } from "../plant/tags.ts";
import { tbdSetpoints } from "../plant/tbd.ts";
import { unresolvedClaims } from "../plant/unresolved.ts";
import type { Cited, Confidence } from "../plant/types.ts";
import type {
  HmiArea,
  HmiReading,
  HmiStation,
  HtstScreenModel,
  HmiVessels,
  OverviewScreenModel,
  ProcessEdge,
  ProcessGraphicModel,
  ProcessNode,
} from "./types.ts";

const PROCESS_THEN_REST = [
  "RCV",
  "RAW",
  "HTST",
  "CHOC",
  "CRM",
  "PAST",
  "FIL",
  "PEW",
  "PVG",
  "FVG",
  "UTIL",
  "CIP",
];

const AREA_EQUIPMENT: Record<string, string[]> = {
  RCV: ["receiving-bays-1-4"],
  RAW: ["raw-silos-1-10", "raw-silo-transfer-pumps", "raw-distribution-mixproof-vg"],
  HTST: ["htst-1-4", "htst-balance-tanks"],
  CHOC: [
    "sugar-silo",
    "bulk-bag-unloader",
    "slurry-mixers-1-2",
    "slurry-pumps",
    "vg-30551",
    "vg-30552",
  ],
  CRM: ["cream-cooling-systems-1-2", "cream-silos-1-3"],
  PVG: ["vg-50151"],
  PAST: ["pasteurized-silos-1-10"],
  FVG: ["vg-50752"],
  FIL: ["fillers-1-4"],
  PEW: ["pew-surge-tank", "pew-pump-uv-system", "pew-strainers"],
};

const AREA_PARAMETERS: Record<string, string[]> = {
  RAW: [
    "raw-silo-count",
    "raw-silo-volume",
    "raw-silo-high-level",
    "raw-silo-temperature",
    "raw-silo-temperature-deadband",
    "raw-agitator-minimum",
    "raw-silo-clock",
    "raw-override-default",
    "raw-override-maximum",
    "raw-silo-gallons-per-inch",
  ],
  HTST: [
    "htst-count",
    "legal-temperature",
    "legal-flow-minimum",
    "legal-flow-maximum",
    "hold-time",
    "hold-tube-length",
    "hold-tube-diameter",
  ],
  CHOC: ["chocolate-injection-scope", "chocolate-mass-concentration", "chocolate-mass-ratio"],
  CRM: [
    "cream-cooling-inlet",
    "cream-cooling-outlet",
    "chill-water-inlet",
    "cream-silo-volume",
    "cream-balance-tank",
  ],
  PAST: [
    "pasteurized-silo-volume",
    "pasteurized-silo-high-level",
    "pasteurized-silo-temperature",
    "pasteurized-silo-temperature-deadband",
    "pasteurized-silo-clock",
  ],
  PEW: ["pew-startup-divert-volume", "pew-full-flush-volume"],
};

const AREA_TBDS: Record<string, string[]> = {
  RAW: ["d03-2.1-level-unchanged-time", "d03-agitator-setpoints", "d03-2.3.2.2-cip-complete"],
  CHOC: [
    "d08-2.2-sugar-transmitter",
    "d08-2.3-no-change-alarm",
    "d08-2.4-mix-temperature",
    "d08-2.4-second-tbd",
    "d08-2.6-inlet-flush",
    "d08-2.6-second-flush",
    "d08-2.8.5.1-batch-hold",
    "d09-2.2-minimum-weight",
    "d09-2.3.5-mass-amount",
    "d09-2.4-decreased-value",
    "d09-2.4.4-line-charge-flow",
    "d09-2.4.7-discharged-mass",
    "d09-2.5.5-water-push-pressure",
    "d09-2.6.4-water-push-pressure",
  ],
  PAST: [
    "d06-2.1-level-unchanged-time",
    "d06-unreadable-setpoint",
    "d06-agitator-setpoints",
    "d06-2.3.2.2-cip-complete",
  ],
  FIL: [
    "d01-2.2-transfer-pump-pressure",
    "d01-2.2-pump-ramp-limit",
    "d01-2.3-initial-drain-timer",
    "d01-2.3-drain-pressure",
    "d01-2.6-pew-flow-amount",
    "d01-2.7.3-pew-push-pressure",
    "d01-2.7-pew-mass",
    "d01-2.7-flush-timer",
    "d01-2.8-changeover-mass",
    "d01-2.10-line-flush-timer",
  ],
  PEW: ["d02-2.5.4.1-cip-hours"],
};

const AREA_CLAIMS: Record<string, string[]> = {
  CHOC: ["slurry-mixproof-mixer-1"],
  CRM: ["cream-cooling-pair-htst-1-2", "cream-pen-color"],
  CIP: ["cip-flow-185"],
};

const DISCHARGE_TBDS = [
  "d04-11.1.2.10-flush-time",
  "d04-11.1.2.11-post-drain",
  "d04-11.2-flush-time",
  "d05-12.1-shutdown-flush",
  "d07-2.4-discharge-mass",
  "d07-2.4-follow-on-mass",
  "d07-2.5-product-mass",
  "d07-2.5-flush-timer",
  "d07-2.6-remaining-mass",
  "d07-2.6-drain-timer",
  "d07-line-flush-timer",
];

export function isAbnormal(confidence: Confidence): boolean {
  return confidence === "low" || confidence === "inferred";
}

function must<T extends { id: string }>(rows: readonly T[], id: string): T {
  const row = rows.find((item) => item.id === id);
  if (!row) {
    throw new Error(`Missing catalog id ${id}`);
  }
  return row;
}

function reading(id: string, label: Cited<string>, value: Cited<string>, unit?: Cited<string>): HmiReading {
  const next: HmiReading = {
    id,
    label: label.value,
    labelConfidence: label.citation.confidence,
    labelSource: label.citation.source,
    value: value.value,
    unit: unit?.value ?? "",
    unitConfidence: unit ? unit.citation.confidence : null,
    unitSource: unit?.citation.source ?? "",
    confidence: value.citation.confidence,
    source: value.citation.source,
  };
  if (value.citation.doubt) {
    next.doubt = value.citation.doubt;
  }
  return next;
}

function parameterReading(id: string): HmiReading {
  const parameter = must(parameters, id);
  return reading(id, parameter.name, parameter.value, parameter.unit);
}

function tagReading(id: string): HmiReading {
  const tag = must(tags, id);
  return reading(id, tag.tag, tag.function);
}

function tbdReading(id: string): HmiReading {
  const row = must(tbdSetpoints, id);
  return reading(id, row.name, row.value);
}

function claimReading(id: string): HmiReading {
  const claim = must(unresolvedClaims, id);
  return reading(id, claim.topic, claim.reason);
}

function instrumentReading(id: string): HmiReading {
  const instrument = must(pidInstruments, id);
  return reading(id, instrument.description, instrument.tagAsRead);
}

function plantReadings(id: string): HmiReading[] {
  const item = must(plantEquipment, id);
  return [
    reading(`${id}:count`, item.name, item.count),
    reading(`${id}:data`, item.name, item.keyData),
    reading(`${id}:description`, item.name, item.description),
  ].filter((itemReading) => itemReading.value.trim().length > 0);
}

function equipmentReadings(id: string): HmiReading[] {
  const item = must(htstEquipment, id);
  const rows = [reading(`${id}:tag`, item.name, item.tag)];
  if (item.dataOnDrawing.value.trim()) {
    rows.push(reading(`${id}:data`, item.name, item.dataOnDrawing));
  }
  if (isAbnormal(item.outputs.citation.confidence) && item.outputs.value.trim()) {
    rows.push(reading(`${id}:outputs`, item.name, item.outputs));
  }
  if (isAbnormal(item.notes.citation.confidence) && item.notes.value.trim()) {
    rows.push(reading(`${id}:notes`, item.name, item.notes));
  }
  return rows;
}

function station(id: string, title: Cited<string>, readings: HmiReading[]): HmiStation {
  return {
    id,
    title: title.value,
    titleConfidence: title.citation.confidence,
    titleSource: title.citation.source,
    readings: readings.filter((item) => item.value.trim().length > 0),
  };
}

function vesselCount(equipmentId: string): number | null {
  const item = must(plantEquipment, equipmentId);
  const count = Number(item.count.value);
  if (!Number.isInteger(count) || count < 1 || count > 12) {
    return null;
  }
  return count;
}

function vessels(equipmentId: string, readingId: string, readings: HmiReading[]): HmiVessels | null {
  const count = vesselCount(equipmentId);
  if (count === null || !readings.some((item) => item.id === readingId)) {
    return null;
  }
  return { count, readingId };
}

export function overviewScreen(): OverviewScreenModel {
  const known = new Set(areas.map((area) => area.id));
  const ordered = [
    ...PROCESS_THEN_REST.filter((id) => known.has(id)),
    ...areas.map((area) => area.id).filter((id) => !PROCESS_THEN_REST.includes(id)),
  ];

  return {
    areas: ordered.map((id) => {
      const area = must(areas, id);
      const readings = [
        ...(AREA_EQUIPMENT[id] ?? []).flatMap((equipmentId) => plantReadings(equipmentId)),
        ...(AREA_PARAMETERS[id] ?? []).map((parameterId) => parameterReading(parameterId)),
        ...(AREA_TBDS[id] ?? []).map((tbdId) => tbdReading(tbdId)),
        ...(AREA_CLAIMS[id] ?? []).map((claimId) => claimReading(claimId)),
      ];
      let areaVessels: HmiVessels | null = null;
      if (id === "RAW") areaVessels = vessels("raw-silos-1-10", "raw-silo-temperature", readings);
      if (id === "PAST") areaVessels = vessels("pasteurized-silos-1-10", "pasteurized-silo-temperature", readings);
      if (id === "HTST") areaVessels = vessels("htst-1-4", "legal-temperature", readings);
      if (id === "CRM") areaVessels = vessels("cream-silos-1-3", "cream-silo-volume", readings);

      const card: HmiArea = {
        id: area.id,
        title: area.name.value,
        titleConfidence: area.name.citation.confidence,
        titleSource: area.name.citation.source,
        summary: area.summary.value,
        summaryConfidence: area.summary.citation.confidence,
        summarySource: area.summary.citation.source,
        readings,
        vessels: areaVessels,
      };
      if (area.summary.citation.doubt) {
        card.summaryDoubt = area.summary.citation.doubt;
      }
      return card;
    }),
  };
}

export function htstScreen(): HtstScreenModel {
  const balance = must(htstEquipment, "tx-40404-001");
  const booster = must(htstEquipment, "pc-40404-001");
  const clarifier = must(htstEquipment, "cent-40404-003");
  const separator = must(htstEquipment, "cent-40404-005");
  const standardizer = must(htstEquipment, "standardizer");
  const vitamins = must(htstEquipment, "vitamin-panel");
  const chocolate = must(htstEquipment, "chocolate-injection-station");
  const homogenizer = must(htstEquipment, "h-40404-007");
  const heater = must(htstEquipment, "hx-40404-00-steam-hot-water-exchanger");
  const hold = must(htstEquipment, "hold-tube");
  const diversion = must(htstEquipment, "fdv");
  const backPressure = must(tags, "PCV-40404-024");
  const discharge = must(tags, "MPV-40404-059");
  const order = must(answeredQuestions, "q-answered-1");

  return {
    systemTag: reading("htst-system", identity.projectName, identity.htstSystemTag),
    order: reading("process-order", order.prompt, order.answer),
    stations: [
      station("balance-tank", balance.name, [
        ...equipmentReadings("tx-40404-001"),
        parameterReading("balance-tank-capacity"),
        parameterReading("balance-tank-operating-level"),
        parameterReading("balance-tank-freeboard"),
        tagReading("FV-40404-026"),
        tagReading("LCV-40404-002"),
        tagReading("LIT-40404-001"),
        tagReading("LSH-40404-001"),
        claimReading("balance-tank-air-gap"),
      ]),
      station("booster-pump", booster.name, [
        ...equipmentReadings("pc-40404-001"),
        parameterReading("booster-pressure-raw-regen"),
        tagReading("SIY-40404-001"),
        tagReading("FV-40404-005"),
        tagReading("PIT-40404-003"),
      ]),
      station("regen-1", must(parameters, "regen1-raw-inlet").name, [
        parameterReading("regen1-raw-inlet"),
        parameterReading("regen1-raw-outlet"),
        ...equipmentReadings("plate-heat-exchanger"),
      ]),
      station("clarifier", clarifier.name, [
        ...equipmentReadings("pc-40404-002"),
        ...equipmentReadings("cent-40404-003"),
        ...equipmentReadings("clarifier-sludge-receiver"),
        parameterReading("clarifier-stuffing-pressure-raw-regen"),
        tagReading("SIY-40404-002"),
        tagReading("PIT-40404-009"),
        tagReading("FV-40404-006"),
        tagReading("FV-40404-017"),
      ]),
      station("separator", separator.name, [
        ...equipmentReadings("pc-40404-004"),
        ...equipmentReadings("cent-40404-005"),
        ...equipmentReadings("separator-sludge-receiver"),
        parameterReading("cream-fat"),
        tagReading("SIY-40404-004"),
        tagReading("PIT-40404-005"),
      ]),
      station("standardizing", standardizer.name, [
        ...equipmentReadings("standardizer"),
        parameterReading("standardized-whole"),
        parameterReading("standardized-two-percent"),
        parameterReading("standardized-one-percent"),
        parameterReading("standardized-skim"),
        claimReading("skim-fat-table-21"),
      ]),
      station("vitamin-dosing", vitamins.name, [
        ...equipmentReadings("vitamin-panel"),
        tagReading("SIY-40404-013"),
        tagReading("FIT-40404-007"),
        tagReading("SIY-40404-012"),
        tagReading("FIT-40404-008"),
      ]),
      station("chocolate-injection", chocolate.name, [
        ...equipmentReadings("chocolate-injection-station"),
        parameterReading("chocolate-mass-concentration"),
        parameterReading("chocolate-mass-ratio"),
        parameterReading("chocolate-injection-scope"),
        parameterReading("chocolate-divert"),
        tagReading("FIT-40404-066"),
        tagReading("FV-40404-067"),
        tagReading("MPV-40404-068"),
        tbdReading("d09-2.3.5-mass-amount"),
        tbdReading("d09-2.6.4-water-push-pressure"),
      ]),
      station("homogenizer", homogenizer.name, [
        ...equipmentReadings("pc-40404-006"),
        ...equipmentReadings("h-40404-007"),
        parameterReading("homogenizer-inlet-pressure"),
        tagReading("SIY-40404-006"),
        tagReading("SIY-40404-007"),
        tagReading("PIT-40404-011"),
        tagReading("PCV-40404-011"),
        tagReading("PCV-40404-012"),
        claimReading("homogenizer-pressure-2500"),
        claimReading("pit-40404-013-function"),
      ]),
      station("legal-flow-meter", must(parameters, "legal-flow-minimum").name, [
        parameterReading("legal-flow-minimum"),
        parameterReading("legal-flow-maximum"),
        parameterReading("legal-flow-minimum-velocity"),
        parameterReading("forward-flow-delay"),
        instrumentReading("pid-117"),
        claimReading("design-velocity-7.43"),
      ]),
      station("heater", heater.name, [
        ...equipmentReadings("hx-40404-00-steam-hot-water-exchanger"),
        ...equipmentReadings("pc-40404-011"),
        parameterReading("heating-product-inlet"),
        parameterReading("heating-product-outlet"),
        parameterReading("hot-water-inlet"),
        parameterReading("hot-water-outlet"),
        parameterReading("legal-temperature"),
        tagReading("TIT-40404-039"),
        tagReading("TIT-40404-007"),
        tagReading("SIY-40404-011"),
        tagReading("FV-40404-035"),
        tagReading("TCV-40404-036"),
        tagReading("FV-40404-038"),
        tagReading("TCV-40404-039"),
        tagReading("PIT-40404-012"),
        tagReading("PIT-40404-018"),
        claimReading("hx-40404-001-owner"),
      ]),
      station("hold-tube", hold.name, [
        ...equipmentReadings("hold-tube"),
        parameterReading("hold-time"),
        parameterReading("hold-tube-length"),
        parameterReading("hold-tube-diameter"),
        parameterReading("vacuum-breaker-height"),
        parameterReading("legal-temperature"),
      ]),
      station("flow-diversion", diversion.name, [
        ...equipmentReadings("fdv"),
        parameterReading("legal-temperature-divert"),
      ]),
      station("regen-return", must(parameters, "regen2-pasteurized-inlet").name, [
        parameterReading("regen2-raw-inlet"),
        parameterReading("regen2-raw-outlet"),
        parameterReading("regen2-pasteurized-inlet"),
        parameterReading("regen2-pasteurized-outlet"),
        parameterReading("regen1-pasteurized-inlet"),
        parameterReading("regen1-pasteurized-outlet"),
        tagReading("PIT-40404-010"),
      ]),
      station("glycol-cooling", must(parameters, "glycol-inlet").name, [
        parameterReading("glycol-inlet"),
        parameterReading("glycol-outlet"),
        parameterReading("cooling-outlet-temperature"),
        tagReading("FV-40404-041"),
        tagReading("FV-40404-042"),
        tagReading("FCV-40404-043"),
        tagReading("TIT-40404-009"),
        tagReading("PIT-40404-020"),
      ]),
      station("back-pressure", backPressure.tag, [
        tagReading("PCV-40404-024"),
        tagReading("PIT-40404-014"),
        parameterReading("regen-differential-minimum"),
      ]),
      station("discharge", discharge.function, [
        tagReading("MPV-40404-059"),
        tagReading("MPV-40404-060"),
        tagReading("FIT-40404-009"),
        tagReading("TURB-40404-003"),
        tagReading("FIT-40404-005"),
        ...DISCHARGE_TBDS.map((id) => tbdReading(id)),
        claimReading("d07-missing-step-titles"),
      ]),
    ],
  };
}

const CONFIDENCE_RANK: Record<Confidence, number> = {
  high: 0,
  medium: 1,
  low: 2,
  inferred: 3,
};

function worstConfidence(levels: Confidence[]): Confidence {
  return levels.reduce((lowest, level) =>
    CONFIDENCE_RANK[level] > CONFIDENCE_RANK[lowest] ? level : lowest,
  );
}

function prefer(
  best: { id: string; score: number } | null,
  id: string,
  score: number,
): { id: string; score: number } {
  if (!best || score > best.score) return { id, score };
  return best;
}

interface FlowEquipment {
  id: string;
  name: Cited<string>;
  tag?: Cited<string>;
  targetId: string | null;
}

interface FlowRecord {
  id: string;
  from: Cited<string>;
  to: Cited<string>;
  material: Cited<string>;
  lineTag: Cited<string>;
}

function matchEquipment(label: string, items: FlowEquipment[]): string | null {
  let best: { id: string; score: number } | null = null;
  for (const item of items) {
    const tag = item.tag?.value ?? "";
    if (tag.length >= 3 && label.includes(tag)) {
      best = prefer(best, item.id, tag.length + 100);
    }
    const name = item.name.value;
    if (name.length >= 6 && label.includes(name)) {
      best = prefer(best, item.id, name.length + 40);
    }
    if (label.length >= 10 && name.includes(label)) {
      best = prefer(best, item.id, label.length + 20);
    }
  }
  return best?.id ?? null;
}

function buildSchematic(
  items: FlowEquipment[],
  records: FlowRecord[],
  preferredIds: string[] = [],
): ProcessGraphicModel {
  const byId = new Map(items.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const order: string[] = [];
  const add = (id: string | null) => {
    if (!id || seen.has(id) || !byId.has(id)) return;
    seen.add(id);
    order.push(id);
  };
  for (const id of preferredIds) add(id);
  for (const record of records) {
    add(matchEquipment(record.from.value, items));
    add(matchEquipment(record.to.value, items));
  }
  for (const item of items) add(item.id);

  const nodes: ProcessNode[] = order.map((id) => {
    const item = byId.get(id);
    if (!item) throw new Error(id);
    return {
      id: item.id,
      label: item.name.value,
      confidence: item.name.citation.confidence,
      source: item.name.citation.source,
      targetId: item.targetId,
    };
  });
  const nodeById = new Map(nodes.map((node) => [node.id, node]));

  const edges: ProcessEdge[] = [];
  for (const record of records) {
    const fromId = matchEquipment(record.from.value, items);
    const toId = matchEquipment(record.to.value, items);
    if (!fromId || !toId || fromId === toId) continue;
    const from = nodeById.get(fromId);
    const to = nodeById.get(toId);
    if (!from || !to) continue;
    edges.push({
      id: record.id,
      from,
      to,
      material: record.material.value,
      materialConfidence: record.material.citation.confidence,
      materialSource: record.material.citation.source,
      lineTag: record.lineTag.value,
      lineTagConfidence: record.lineTag.citation.confidence,
      lineTagSource: record.lineTag.citation.source,
      confidence: worstConfidence([
        record.from.citation.confidence,
        record.to.citation.confidence,
        record.material.citation.confidence,
        record.lineTag.citation.confidence,
      ]),
    });
  }
  return { nodes, edges };
}

export function overviewGraphic(): ProcessGraphicModel {
  return buildSchematic(
    plantEquipment.map((item) => ({
      id: item.id,
      name: item.name,
      targetId: item.areaId.value,
    })),
    connectors.map((connector) => ({
      id: connector.id,
      from: connector.from,
      to: connector.to,
      material: connector.material,
      lineTag: connector.tagsOnPath,
    })),
  );
}

export function htstGraphic(): ProcessGraphicModel {
  const stations = htstScreen().stations;
  const preferred: string[] = [];
  for (const station of stations) {
    for (const reading of station.readings) {
      const equipmentId = reading.id.split(":")[0] ?? "";
      if (htstEquipment.some((item) => item.id === equipmentId)) preferred.push(equipmentId);
    }
  }
  return buildSchematic(
    htstEquipment.map((item) => ({
      id: item.id,
      name: item.name,
      tag: item.tag,
      targetId: stations.find((station) => station.readings.some((reading) => reading.id.startsWith(`${item.id}:`)))
        ?.id ?? null,
    })),
    streams.map((stream) => ({
      id: stream.id,
      from: stream.from,
      to: stream.to,
      material: stream.medium,
      lineTag: stream.lineTagAsRead,
    })),
    preferred,
  );
}

import { parameters } from "../plant/parameters.ts";
import { streams } from "../plant/streams.ts";
import type { Confidence } from "../plant/types.ts";
import { isAbnormal } from "./view-model.ts";
import type { HtstScreenModel } from "./types.ts";
import type { FddView, HtstRun } from "./htst-run.ts";

interface Block {
  stationId: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  note?: string;
}

/** One-screen PID404 arrangement. Positions are layout, not new equipment. */
const BLOCKS: Block[] = [
  { stationId: "balance-tank", label: "Balance tank", x: 2, y: 8, w: 16, h: 14, note: "Air gap unresolved" },
  { stationId: "booster-pump", label: "Booster", x: 2, y: 26, w: 16, h: 12 },
  { stationId: "clarifier", label: "Clarifier", x: 2, y: 42, w: 16, h: 12, note: "S10 from PC-40404-002" },
  { stationId: "separator", label: "Separator", x: 2, y: 60, w: 16, h: 11, note: "S14 to standardizer" },
  { stationId: "regen-1", label: "Regen 1", x: 24, y: 16, w: 15, h: 24 },
  { stationId: "regen-return", label: "Regen 2", x: 41, y: 16, w: 15, h: 20, note: "S18 from standardizer" },
  { stationId: "heater", label: "Heating", x: 24, y: 42, w: 15, h: 16 },
  { stationId: "glycol-cooling", label: "Cooling", x: 41, y: 42, w: 15, h: 16 },
  { stationId: "homogenizer", label: "Homogenizer", x: 58, y: 8, w: 18, h: 16, note: "Stage pressure not stated" },
  { stationId: "legal-flow-meter", label: "Legal flow", x: 58, y: 28, w: 16, h: 12 },
  { stationId: "hold-tube", label: "Hold tube", x: 78, y: 8, w: 20, h: 14 },
  { stationId: "flow-diversion", label: "Flow diversion", x: 78, y: 26, w: 20, h: 16 },
  { stationId: "back-pressure", label: "PCV-40404-024", x: 78, y: 46, w: 20, h: 12 },
  { stationId: "discharge", label: "Discharge", x: 78, y: 62, w: 20, h: 12 },
];

const PIPES: { id: string; d: string; x: number; y: number }[] = [
  { id: "S04", d: "M 10 22 L 10 26", x: 11, y: 23 },
  { id: "S07", d: "M 18 31 L 24 29", x: 19.2, y: 11.2 },
  { id: "S08", d: "M 6 38 L 6 42", x: 7.2, y: 38.6 },
  { id: "S09", d: "M 24 38 L 19 38 L 19 44 L 18 44", x: 19.4, y: 48.5 },
  { id: "S11", d: "M 10 54 L 10 60", x: 18.4, y: 55.6 },
  { id: "S22", d: "M 67 24 L 67 50 L 38 50", x: 58, y: 48 },
  { id: "S23", d: "M 39 50 L 57 50 L 57 18 L 78 18", x: 57.4, y: 26 },
  { id: "S24", d: "M 88 22 L 88 26", x: 89, y: 23 },
  { id: "S25", d: "M 78 38 L 56 38 L 56 64 L 42 64", x: 57, y: 64 },
  { id: "S27", d: "M 98 26 L 98 3 L 10 3 L 10 8", x: 42, y: 4 },
  { id: "S32", d: "M 30 60 L 44 60", x: 36, y: 60.4 },
];

function worst(levels: Confidence[]): Confidence {
  const rank: Record<Confidence, number> = { high: 0, medium: 1, low: 2, inferred: 3 };
  return levels.reduce((lowest, level) => (rank[level] > rank[lowest] ? level : lowest));
}

function pipeConfidence(id: string): Confidence {
  const stream = streams.find((item) => item.id === id);
  if (!stream) throw new Error(`catalog stream ${id} is missing`);
  return worst([
    stream.from.citation.confidence,
    stream.to.citation.confidence,
    stream.medium.citation.confidence,
    stream.lineTagAsRead.citation.confidence,
  ]);
}

function catalogFigure(id: string): string {
  const found = parameters.find((item) => item.id === id);
  if (!found) throw new Error(`catalog parameter ${id} is missing`);
  return found.value.value;
}

function markText(mark: HtstRun["live"]["stlrF"]["mark"]): string {
  if (mark === "catalog") return "catalog";
  if (mark === "idle") return "not a catalog setpoint";
  if (mark === "approaching") return "moving toward cited setpoint";
  return "training stimulus, not a catalog setpoint";
}

export function HtstPid({
  model,
  run,
  fdd,
  selectedStationId,
  onPick,
}: {
  model: HtstScreenModel;
  run: HtstRun;
  fdd: FddView;
  selectedStationId: string | null;
  onPick: (stationId: string) => void;
}) {
  const title = new Map(model.stations.map((station) => [station.id, station.title]));
  return (
    <div className="process-board" role="region" aria-label="HTST #4 process graphic" data-fdd={fdd.position}>
      <svg className="pid-pipes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {PIPES.map((pipe) => {
          const confidence = pipeConfidence(pipe.id);
          const divertPath = pipe.id === "S27" && fdd.position === "divert";
          const marked = isAbnormal(confidence) || divertPath;
          return (
            <path key={pipe.id} d={pipe.d} className={marked ? "is-abnormal" : undefined} />
          );
        })}
      </svg>
      <p className="pid-hx">HX-40404-001 owner unresolved</p>
      <div className="pid-frame" aria-hidden="true" />
      {PIPES.map((pipe) => {
        const confidence = pipeConfidence(pipe.id);
        const divertPath = pipe.id === "S27" && fdd.position === "divert";
        const marked = isAbnormal(confidence) || divertPath;
        return (
          <span
            key={pipe.id}
            className={marked ? "pid-tag is-abnormal" : "pid-tag"}
            style={{ left: `${pipe.x}%`, top: `${pipe.y}%` }}
          >
            {pipe.id}
          </span>
        );
      })}
      {BLOCKS.map((block) => {
        const stationTitle = title.get(block.stationId) ?? block.label;
        const diverting = block.stationId === "flow-diversion" && fdd.position === "divert";
        return (
          <button
            key={block.stationId}
            type="button"
            className={diverting ? "pid-block is-divert" : "pid-block"}
            style={{ left: `${block.x}%`, top: `${block.y}%`, width: `${block.w}%`, height: `${block.h}%` }}
            aria-label={stationTitle}
            aria-pressed={selectedStationId === block.stationId}
            onClick={() => onPick(block.stationId)}
          >
            <span className="pid-label">{block.label}</span>
            <BlockReadout stationId={block.stationId} run={run} fdd={fdd} />
            {block.note ? <span className="pid-note">{block.note}</span> : null}
          </button>
        );
      })}
      <div className="pid-live">
        <LiveFigure label="STLR" instrument={run.live.stlrF} />
        <p className="pid-figure">
          Limit <span className="reading-figure">{catalogFigure("legal-temperature")}</span> °F catalog
        </p>
        <LiveFigure label="Flow" instrument={run.live.flowGpm} />
        <p className="pid-figure">
          <span className="reading-figure">{catalogFigure("legal-flow-minimum")}</span>–
          <span className="reading-figure">{catalogFigure("legal-flow-maximum")}</span> GPM catalog
        </p>
        <LiveFigure label="Differential" instrument={run.live.differentialPsi} />
        <p className="pid-figure">
          Minimum <span className="reading-figure">{catalogFigure("regen-differential-minimum")}</span> psi catalog
        </p>
      </div>
    </div>
  );
}

function BlockReadout({
  stationId,
  run,
  fdd,
}: {
  stationId: string;
  run: HtstRun;
  fdd: FddView;
}) {
  if (stationId === "regen-1") {
    return (
      <>
        <span className="pid-note">
          <span className="reading-figure">{catalogFigure("regen1-raw-outlet")}</span> °F raw catalog setpoint
        </span>
        <span className="pid-note">
          <span className="reading-figure">{catalogFigure("regen1-pasteurized-outlet")}</span> °F past. catalog setpoint
        </span>
        <span className="pid-note">
          <span className="reading-figure">{catalogFigure("booster-pressure-raw-regen")}</span> psi raw catalog setpoint
        </span>
        <span className={run.live.differentialPsi.mark === "upset-stimulus" ? "pid-note is-abnormal" : "pid-note"}>
          <span className="reading-figure">{run.live.differentialPsi.value}</span> psi past−raw
        </span>
        <span className="pid-note">pasteurized absolute not stated</span>
      </>
    );
  }
  if (stationId === "regen-return") {
    return (
      <>
        <span className="pid-note">
          <span className="reading-figure">{catalogFigure("regen2-raw-outlet")}</span> °F raw catalog setpoint
        </span>
        <span className="pid-note">
          <span className="reading-figure">{catalogFigure("regen2-pasteurized-outlet")}</span> °F past. catalog setpoint
        </span>
      </>
    );
  }
  if (stationId === "heater") {
    return (
      <span className="pid-note">
        <span className="reading-figure">{catalogFigure("heating-product-outlet")}</span> °F catalog setpoint
      </span>
    );
  }
  if (stationId === "glycol-cooling") {
    return (
      <span className="pid-note">
        <span className="reading-figure">{catalogFigure("cooling-outlet-temperature")}</span> °F catalog setpoint
      </span>
    );
  }
  if (stationId === "legal-flow-meter") {
    return (
      <span className={run.live.flowGpm.mark === "upset-stimulus" ? "pid-note is-abnormal" : "pid-note"}>
        {run.live.flowGpm.value} GPM
      </span>
    );
  }
  if (stationId === "hold-tube") {
    return (
      <span className={run.live.stlrF.mark === "upset-stimulus" ? "pid-note is-abnormal" : "pid-note"}>
        STLR {run.live.stlrF.value} °F
      </span>
    );
  }
  if (stationId === "flow-diversion") {
    return <span className="pid-note">FDV {fdd.position}</span>;
  }
  return null;
}

function LiveFigure({
  label,
  instrument,
}: {
  label: string;
  instrument: HtstRun["live"]["stlrF"];
}) {
  const marked = instrument.mark === "upset-stimulus" || instrument.mark === "approaching" || instrument.mark === "idle";
  return (
    <p className={marked && instrument.mark === "upset-stimulus" ? "pid-figure is-abnormal" : "pid-figure"}>
      <span>{label}</span>{" "}
      <span className="reading-figure">{instrument.value}</span> {instrument.unit}{" "}
      <span className="pid-note">{markText(instrument.mark)}</span>
    </p>
  );
}

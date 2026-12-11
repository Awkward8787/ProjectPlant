import { Button } from "@astryxdesign/core/Button";
import { useEffect, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ReadingList } from "./Reading.tsx";
import { HtstPid } from "./HtstPid.tsx";
import { htstScreen } from "./view-model.ts";
import {
  acknowledgeAlarms,
  createRun,
  fddView,
  recoverForward,
  startStartup,
  stepActive,
  tbdReadings,
  tickTowardTargets,
  triggerUpset,
  type HtstRun,
  type UpsetName,
} from "./htst-run.ts";

const ON_GRAPHIC = new Set([
  "balance-tank",
  "booster-pump",
  "clarifier",
  "separator",
  "regen-1",
  "regen-return",
  "heater",
  "glycol-cooling",
  "homogenizer",
  "legal-flow-meter",
  "hold-tube",
  "flow-diversion",
  "back-pressure",
  "discharge",
]);

type Panel = { kind: "station"; id: string } | { kind: "tbd" } | { kind: "refused" } | { kind: "other" } | null;

export function HtstScreen() {
  const model = htstScreen();
  const [run, setRun] = useState<HtstRun>(() => createRun());
  const [panel, setPanel] = useState<Panel>(null);
  const [zoom, setZoom] = useState(1);
  const [facts, setFacts] = useState<Record<string, boolean>>({});
  const fdd = fddView(run);
  const station = panel?.kind === "station" ? model.stations.find((item) => item.id === panel.id) : null;
  const alarm = run.alarms[0] ?? null;
  const targetKey = `${run.targets.stlrF}:${run.targets.flowGpm}:${run.targets.differentialPsi}:${run.targets.stlrMark}`;

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setRun((current) => tickTowardTargets(current, true));
      return;
    }
    const id = window.setInterval(() => {
      setRun((current) => tickTowardTargets(current));
    }, 400);
    return () => window.clearInterval(id);
  }, [targetKey]);

  const close = () => setPanel(null);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") close();
  };

  const upset = (name: UpsetName) => {
    setRun((current) => triggerUpset(current, name));
  };

  return (
    <div className="htst-screen">
      <div className="htst-toolbar">
        <p className="pid-mode">
          {run.sequence.forwardFlow
            ? `Forward flow · D04 §4.3 (${run.sequence.mode.value})`
            : `${run.sequence.mode.value} · ${run.sequence.mode.citation.source}`}
        </p>
        {run.currentStep ? <p className="pid-step">{run.currentStep.action}</p> : null}
        {run.blocked ? <p className="pid-step">{run.blocked}</p> : null}
        {run.currentStep?.requires.map((requirement) => (
          <label key={requirement.id} className="pid-check">
            <input
              type="checkbox"
              checked={facts[requirement.id] === true}
              onChange={(event) =>
                setFacts((current) => ({ ...current, [requirement.id]: event.target.checked }))
              }
            />
            {requirement.condition}
          </label>
        ))}
        <div className="alarm-panel">
          <h2 className="pid-mode">Alarms</h2>
          {run.alarms.length === 0 ? <p className="pid-step">No alarms</p> : null}
          <ul className="alarm-list" aria-label="Alarms">
            {run.alarms.map((item) => (
              <li key={item.id} data-acknowledged={item.acknowledged ? "true" : "false"}>
                <time dateTime={item.at}>{item.at}</time>
                <span className="alarm-tag">{item.tag}</span>
                <span
                  className="pid-alarm"
                  role="status"
                  aria-label="Alarm"
                  data-acknowledged={item.acknowledged ? "true" : "false"}
                >
                  {item.text}
                </span>
                <span>{item.acknowledged ? "acknowledged" : "unacknowledged"}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="htst-actions">
          <Button type="button" variant="secondary" size="lg" label="Start startup" onClick={() => setRun((current) => startStartup(current))} />
          <Button
            type="button"
            variant="secondary"
            size="lg"
            label="Complete step"
            onClick={() => setRun((current) => stepActive(current, facts))}
          />
          <Button type="button" variant="secondary" size="lg" label="Low temperature" onClick={() => upset("low-temp")} />
          <Button type="button" variant="secondary" size="lg" label="Low flow" onClick={() => upset("low-flow")} />
          <Button type="button" variant="secondary" size="lg" label="Differential loss" onClick={() => upset("differential-loss")} />
          <Button type="button" variant="secondary" size="lg" label="Power loss" onClick={() => upset("power-loss")} />
          <Button
            type="button"
            variant="secondary"
            size="lg"
            label="Acknowledge alarm"
            onClick={() => setRun((current) => acknowledgeAlarms(current))}
          />
          <Button
            type="button"
            variant="secondary"
            size="lg"
            label="Recover forward flow"
            onClick={() => setRun((current) => recoverForward(current))}
          />
          <Button type="button" variant="secondary" size="lg" label="Zoom in" onClick={() => setZoom((value) => Math.min(2.5, Math.round((value + 0.25) * 100) / 100))} />
          <Button type="button" variant="secondary" size="lg" label="Zoom out" onClick={() => setZoom((value) => Math.max(0.75, Math.round((value - 0.25) * 100) / 100))} />
          <Button type="button" variant="secondary" size="lg" label="TBD setpoints" onClick={() => setPanel({ kind: "tbd" })} />
          <Button type="button" variant="secondary" size="lg" label="Not drawn" onClick={() => setPanel({ kind: "refused" })} />
          <Button type="button" variant="secondary" size="lg" label="Other equipment" onClick={() => setPanel({ kind: "other" })} />
        </div>
      </div>
      <div
        className="process-stage"
        data-zoomed={zoom === 1 ? "false" : "true"}
        style={{ "--pid-zoom": String(zoom) } as CSSProperties}
      >
        <HtstPid
          model={model}
          run={run}
          fdd={fdd}
          selectedStationId={panel?.kind === "station" ? panel.id : null}
          onPick={(id) => setPanel({ kind: "station", id })}
        />
      </div>
      {station ? (
        <div
          className="faceplate"
          role="dialog"
          id={station.id}
          aria-labelledby={`${station.id}-title`}
          onKeyDown={onKeyDown}
        >
          <button type="button" className="pid-close" autoFocus onClick={close}>
            Close
          </button>
          <h2 id={`${station.id}-title`}>{station.title}</h2>
          <ReadingList readings={station.readings} />
        </div>
      ) : null}
      {panel?.kind === "tbd" ? (
        <div className="faceplate" role="dialog" aria-labelledby="tbd-title" onKeyDown={onKeyDown}>
          <button type="button" className="pid-close" autoFocus onClick={close}>
            Close
          </button>
          <h2 id="tbd-title">Catalog TBD setpoints</h2>
          <ul className="tbd-list">
            {tbdReadings(run).map((row) => (
              <li key={row.id}>
                <span>{row.name}</span> <span className="reading-figure">{row.value}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {panel?.kind === "refused" ? (
        <div className="faceplate" role="dialog" aria-labelledby="refused-title" onKeyDown={onKeyDown}>
          <button type="button" className="pid-close" autoFocus onClick={close}>
            Close
          </button>
          <h2 id="refused-title">Not drawn</h2>
          <p>These claims are not drawn as numbers. Homogenizer stage pressure is not stated.</p>
          <ul className="tbd-list">
            {run.refused.map((claim) => (
              <li key={claim.id}>
                <span>{claim.topic}</span> <span>{claim.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {panel?.kind === "other" ? (
        <div className="faceplate" role="dialog" aria-labelledby="other-title" onKeyDown={onKeyDown}>
          <button type="button" className="pid-close" autoFocus onClick={close}>
            Close
          </button>
          <h2 id="other-title">Other equipment</h2>
          <div className="htst-actions">
            {model.stations
              .filter((item) => !ON_GRAPHIC.has(item.id))
              .map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  variant="secondary"
                  size="lg"
                  label={item.title}
                  onClick={() => setPanel({ kind: "station", id: item.id })}
                />
              ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

import { useState } from "react";
import type { ProcessNode } from "./types.ts";
import { htstGraphic, htstScreen, isAbnormal } from "./view-model.ts";
import { ConfidenceBadge } from "./ConfidenceBadge.tsx";
import { ProcessGraphic } from "./ProcessGraphic.tsx";
import { ReadingList, ReadingRow } from "./Reading.tsx";

export function HtstScreen() {
  const model = htstScreen();
  const graphic = htstGraphic();
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const pick = (node: ProcessNode) => {
    if (!node.targetId) return;
    setSelectedStationId(node.targetId);
    document.getElementById(node.targetId)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="htst">
      <h1>
        <span className={isAbnormal(model.systemTag.confidence) ? "abnormal" : undefined}>
          {model.systemTag.value}
        </span>
        <ConfidenceBadge confidence={model.systemTag.confidence} />
      </h1>
      <ProcessGraphic model={graphic} selectedTargetId={selectedStationId} onPick={pick} />
      <ReadingRow reading={model.order} />
      <div className="station-list">
        {model.stations.map((station) => (
          <section
            key={station.id}
            id={station.id}
            className={station.id === selectedStationId ? "station station-selected" : "station"}
            aria-labelledby={`${station.id}-title`}
          >
            <h2 id={`${station.id}-title`}>
              <span className={isAbnormal(station.titleConfidence) ? "abnormal" : undefined}>
                {station.title}
              </span>
              <ConfidenceBadge confidence={station.titleConfidence} />
            </h2>
            <ReadingList readings={station.readings} />
          </section>
        ))}
      </div>
    </div>
  );
}

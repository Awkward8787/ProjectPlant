import { Button } from "@astryxdesign/core/Button";
import type { HmiArea, ProcessNode } from "./types.ts";
import { isAbnormal, overviewGraphic, overviewScreen } from "./view-model.ts";
import { ConfidenceBadge } from "./ConfidenceBadge.tsx";
import { ProcessGraphic } from "./ProcessGraphic.tsx";
import { ReadingList, ReadingRow } from "./Reading.tsx";

export function Overview({
  selectedAreaId,
  onSelectArea,
  onOpenHtst,
}: {
  selectedAreaId: string | null;
  onSelectArea: (areaId: string) => void;
  onOpenHtst: () => void;
}) {
  const model = overviewScreen();
  const graphic = overviewGraphic();
  const pick = (node: ProcessNode) => {
    if (!node.targetId) return;
    if (node.targetId === "HTST") {
      onOpenHtst();
      return;
    }
    onSelectArea(node.targetId);
    document.getElementById(`area-panel-${node.targetId}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="overview">
      <ProcessGraphic model={graphic} selectedTargetId={selectedAreaId} onPick={pick} />
      {model.areas.map((area) => (
        <section
          key={area.id}
          id={`area-panel-${area.id}`}
          className="area-card"
          aria-labelledby={`area-${area.id}`}
        >
          <h2 id={`area-${area.id}`}>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              label={area.title}
              aria-pressed={selectedAreaId === area.id}
              onClick={() => {
                if (area.id === "HTST") {
                  onOpenHtst();
                  return;
                }
                onSelectArea(area.id);
              }}
            />
            <ConfidenceBadge confidence={area.titleConfidence} />
          </h2>
          <p className={isAbnormal(area.summaryConfidence) ? "abnormal" : undefined}>
            {area.summary}
            <ConfidenceBadge confidence={area.summaryConfidence} />
          </p>
          {area.summaryDoubt ? <p className="cite">{area.summaryDoubt}</p> : null}
          <Vessels area={area} />
          <ReadingList readings={area.readings} />
        </section>
      ))}
    </div>
  );
}

function Vessels({ area }: { area: HmiArea }) {
  if (!area.vessels) return null;
  const reading = area.readings.find((item) => item.id === area.vessels?.readingId);
  if (!reading) return null;
  return (
    <ol className="vessel-row" aria-label={area.title}>
      {Array.from({ length: area.vessels.count }, (_, index) => (
        <li key={`${reading.id}-${index}`}>
          <ReadingRow reading={{ ...reading, id: `${reading.id}-${index}` }} compact />
        </li>
      ))}
    </ol>
  );
}

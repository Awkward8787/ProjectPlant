import { htstScreen, isAbnormal } from "./view-model.ts";
import { ConfidenceBadge } from "./ConfidenceBadge.tsx";
import { ReadingList, ReadingRow } from "./Reading.tsx";

export function HtstScreen() {
  const model = htstScreen();

  return (
    <div className="htst">
      <h1>
        <span className={isAbnormal(model.systemTag.confidence) ? "abnormal" : undefined}>
          {model.systemTag.value}
        </span>
        <ConfidenceBadge confidence={model.systemTag.confidence} />
      </h1>
      <ReadingRow reading={model.order} />
      <div className="station-list">
        {model.stations.map((station) => (
          <section key={station.id} className="station" aria-labelledby={`${station.id}-title`}>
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

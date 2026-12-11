import type { Cited } from "../plant/types.ts";
import type { HmiReading } from "./types.ts";
import { isAbnormal } from "./view-model.ts";
import { ConfidenceBadge } from "./ConfidenceBadge.tsx";

export function ReadingRow({
  reading,
  compact = false,
  hideLabel = false,
}: {
  reading: HmiReading;
  compact?: boolean;
  hideLabel?: boolean;
}) {
  const valueAbnormal = isAbnormal(reading.confidence);
  const labelAbnormal = isAbnormal(reading.labelConfidence);
  const name = [reading.label, reading.value, reading.unit].filter(Boolean).join(" ");

  return (
    <div className={compact ? "reading reading-compact" : "reading"} role="group" aria-label={name}>
      {compact || hideLabel ? null : (
        <span className={labelAbnormal ? "reading-label abnormal" : "reading-label"}>
          {reading.label}
          {labelAbnormal ? <ConfidenceBadge confidence={reading.labelConfidence} /> : null}
        </span>
      )}
      <span className={valueAbnormal ? "reading-value abnormal" : "reading-value"}>
        <span className="reading-figure">{reading.value}</span>
        {reading.unit ? <span className="reading-unit"> {reading.unit}</span> : null}
      </span>
      <ConfidenceBadge confidence={reading.confidence} />
      {!compact && reading.doubt ? <p className="cite">{reading.doubt}</p> : null}
    </div>
  );
}

export function ReadingList({ readings }: { readings: HmiReading[] }) {
  const blocks: Array<{ label: string; labelConfidence: HmiReading["labelConfidence"]; items: HmiReading[] }> =
    [];
  for (const reading of readings) {
    const last = blocks[blocks.length - 1];
    if (last && last.label === reading.label && last.labelConfidence === reading.labelConfidence) {
      last.items.push(reading);
    } else {
      blocks.push({
        label: reading.label,
        labelConfidence: reading.labelConfidence,
        items: [reading],
      });
    }
  }

  return (
    <div className="reading-list">
      {blocks.map((block) => (
        <div key={block.items[0]?.id} className="reading-block">
          <p className={isAbnormal(block.labelConfidence) ? "reading-label abnormal" : "reading-label"}>
            {block.label}
            {isAbnormal(block.labelConfidence) ? <ConfidenceBadge confidence={block.labelConfidence} /> : null}
          </p>
          {block.items.map((reading) => (
            <ReadingRow key={reading.id} reading={reading} hideLabel />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CitedInline({ label, cited }: { label: string; cited: Cited<string> }) {
  return (
    <span role="group" aria-label={`${label} ${cited.value}`}>
      <span className={isAbnormal(cited.citation.confidence) ? "cited-value abnormal" : "cited-value"}>
        {cited.value}
      </span>
      <ConfidenceBadge confidence={cited.citation.confidence} />
    </span>
  );
}

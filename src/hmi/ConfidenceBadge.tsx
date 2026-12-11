import { Badge } from "@astryxdesign/core/Badge";
import type { Confidence } from "../plant/types.ts";
import { isAbnormal } from "./view-model.ts";

export function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  const abnormal = isAbnormal(confidence);
  return (
    <Badge
      variant={abnormal ? "warning" : "neutral"}
      label={confidence}
      className={abnormal ? "badge-abnormal" : "badge"}
      data-confidence={confidence}
    />
  );
}

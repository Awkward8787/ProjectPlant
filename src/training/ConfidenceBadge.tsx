import type { Confidence } from "../plant/types.ts";

export function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  const weak = confidence === "low" || confidence === "inferred";
  return <span className={weak ? "badge abnormal" : "badge"}>{confidence}</span>;
}

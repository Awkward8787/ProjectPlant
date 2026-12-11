import type { Confidence } from "../plant/types.ts";
import { catalogReadPort } from "./port.ts";

export interface ErratumView {
  id: string;
  severity: "high" | "medium" | "low";
  severitySource: string;
  severityConfidence: Confidence;
  document: string;
  documentSource: string;
  documentConfidence: Confidence;
  location: string;
  locationSource: string;
  locationConfidence: Confidence;
  finding: string;
  findingSource: string;
  findingConfidence: Confidence;
  correction: string;
  correctionSource: string;
  correctionConfidence: Confidence;
  correctionDoubt?: string;
}

export function listErrata(): ErratumView[] {
  return catalogReadPort().errata().map((item) => ({
    id: item.id,
    severity: item.severity.value,
    severitySource: item.severity.citation.source,
    severityConfidence: item.severity.citation.confidence,
    document: item.document.value,
    documentSource: item.document.citation.source,
    documentConfidence: item.document.citation.confidence,
    location: item.location.value,
    locationSource: item.location.citation.source,
    locationConfidence: item.location.citation.confidence,
    finding: item.finding.value,
    findingSource: item.finding.citation.source,
    findingConfidence: item.finding.citation.confidence,
    correction: item.correction.value,
    correctionSource: item.correction.citation.source,
    correctionConfidence: item.correction.citation.confidence,
    correctionDoubt: item.correction.citation.doubt,
  }));
}

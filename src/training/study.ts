import type { Confidence } from "../plant/types.ts";
import type { PlantReadPort } from "./port.ts";

export interface StudyEquipment {
  id: string;
  name: string;
  description: string;
  keyData: string;
  count: string;
  countSource: string;
  countConfidence: Confidence;
  source: string;
  confidence: Confidence;
  descriptionSource: string;
  descriptionConfidence: Confidence;
  keyDataSource: string;
  keyDataConfidence: Confidence;
}

export interface StudyDrawingRow {
  id: string;
  tag: string;
  name: string;
  stage: string;
  source: string;
  confidence: Confidence;
}

export interface StudyGuide {
  areaId: string;
  name: string;
  nameSource: string;
  nameConfidence: Confidence;
  summary: string;
  summarySource: string;
  summaryConfidence: Confidence;
  summaryDoubt?: string;
  equipment: StudyEquipment[];
  drawing: StudyDrawingRow[];
}

export function buildStudyGuides(port: PlantReadPort): StudyGuide[] {
  const equipment = port.plantEquipment();
  const drawing = port.htstEquipmentList();
  return port.areas().map((area) => ({
    areaId: area.id,
    name: area.name.value,
    nameSource: area.name.citation.source,
    nameConfidence: area.name.citation.confidence,
    summary: area.summary.value,
    summarySource: area.summary.citation.source,
    summaryConfidence: area.summary.citation.confidence,
    summaryDoubt: area.summary.citation.doubt,
    equipment: equipment
      .filter((item) => item.areaId.value === area.id)
      .map((item) => ({
        id: item.id,
        name: item.name.value,
        description: item.description.value,
        keyData: item.keyData.value,
        count: item.count.value,
        countSource: item.count.citation.source,
        countConfidence: item.count.citation.confidence,
        source: item.name.citation.source,
        confidence: item.name.citation.confidence,
        descriptionSource: item.description.citation.source,
        descriptionConfidence: item.description.citation.confidence,
        keyDataSource: item.keyData.citation.source,
        keyDataConfidence: item.keyData.citation.confidence,
      })),
    drawing:
      area.id === "HTST"
        ? drawing.map((item) => ({
            id: item.id,
            tag: item.tag.value,
            name: item.name.value,
            stage: item.stage.value,
            source: item.name.citation.source,
            confidence: item.name.citation.confidence,
          }))
        : [],
  }));
}

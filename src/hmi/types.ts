import type { Confidence } from "../plant/types.ts";

/** One catalog value shown on a faceplate. Label, value, and unit each keep their citation. */
export interface HmiReading {
  id: string;
  label: string;
  labelConfidence: Confidence;
  labelSource: string;
  value: string;
  unit: string;
  unitConfidence: Confidence | null;
  unitSource: string;
  confidence: Confidence;
  source: string;
  doubt?: string;
}

export interface HmiStation {
  id: string;
  title: string;
  titleConfidence: Confidence;
  titleSource: string;
  readings: HmiReading[];
}

export interface HmiVessels {
  count: number;
  readingId: string;
}

export interface HmiArea {
  id: string;
  title: string;
  titleConfidence: Confidence;
  titleSource: string;
  summary: string;
  summaryConfidence: Confidence;
  summarySource: string;
  summaryDoubt?: string;
  readings: HmiReading[];
  vessels: HmiVessels | null;
}

export interface HtstScreenModel {
  systemTag: HmiReading;
  order: HmiReading;
  stations: HmiStation[];
}

export interface OverviewScreenModel {
  areas: HmiArea[];
}

/** One catalog endpoint on the process graphic. `targetId` opens an existing faceplate. */
export interface ProcessNode {
  id: string;
  label: string;
  confidence: Confidence;
  source: string;
  targetId: string | null;
}

/** One catalog connector or stream. The line text is that record, not a new pipe. */
export interface ProcessEdge {
  id: string;
  from: ProcessNode;
  to: ProcessNode;
  material: string;
  materialConfidence: Confidence;
  materialSource: string;
  lineTag: string;
  lineTagConfidence: Confidence;
  lineTagSource: string;
  confidence: Confidence;
}

export interface ProcessGraphicModel {
  /** One block per catalog equipment item, in flow order. */
  nodes: ProcessNode[];
  /** Catalog connectors or streams that join two of those blocks. */
  edges: ProcessEdge[];
}

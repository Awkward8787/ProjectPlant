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

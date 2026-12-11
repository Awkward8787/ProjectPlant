/** Confidence of a reading. Nothing in this module is invented. */
export const CONFIDENCE_LEVELS = ["high", "medium", "low", "inferred"] as const;

export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

export interface Citation {
  /** Document and locator, for example "D04 §3.1.1" or "PID404 hold-tube callout". */
  source: string;
  confidence: Confidence;
  /** Short doubt when the reading is incomplete, conflicting, or weakly legible. */
  doubt?: string;
}

/** One sourced value. Where the specification says TBD, `value` is the string "TBD". */
export interface Cited<T> {
  value: T;
  citation: Citation;
}

export interface PlantDocument {
  id: string;
  title: Cited<string>;
  docType: Cited<string>;
  projectNumber: Cited<string>;
  pagesInFile: Cited<number>;
  revision: Cited<string>;
  footer: Cited<string>;
  notes: Cited<string>;
}

export interface PlantIdentity {
  client: Cited<string>;
  projectName: Cited<string>;
  projectNumber: Cited<string>;
  city: Cited<string>;
  street: Cited<string>;
  engineer: Cited<string>;
  drawingNumber: Cited<string>;
  htstSystemTag: Cited<string>;
  drawingStatus: Cited<string>;
}

export interface PlantArea {
  id: string;
  name: Cited<string>;
  summary: Cited<string>;
}

export interface PlantEquipment {
  id: string;
  name: Cited<string>;
  description: Cited<string>;
  areaId: Cited<string>;
  count: Cited<string>;
  keyData: Cited<string>;
}

export interface HtstEquipment {
  id: string;
  tag: Cited<string>;
  name: Cited<string>;
  type: Cited<string>;
  stage: Cited<string>;
  grid: Cited<string>;
  inputs: Cited<string>;
  outputs: Cited<string>;
  dataOnDrawing: Cited<string>;
  notes: Cited<string>;
  specConfirmation: Cited<string>;
}

export interface HtstTag {
  id: string;
  tag: Cited<string>;
  function: Cited<string>;
  specTable: Cited<string>;
  pid404Match: Cited<string>;
}

export interface ProcessStream {
  id: string;
  from: Cited<string>;
  to: Cited<string>;
  medium: Cited<string>;
  lineTagAsRead: Cited<string>;
  highlightColour: Cited<string>;
  notes: Cited<string>;
}

export interface AreaConnector {
  id: string;
  from: Cited<string>;
  to: Cited<string>;
  material: Cited<string>;
  tagsOnPath: Cited<string>;
}

export interface SequenceCitation {
  id: string;
  documentId: Cited<string>;
  section: Cited<string>;
  title: Cited<string>;
}

export interface Erratum {
  id: string;
  severity: Cited<"high" | "medium" | "low">;
  document: Cited<string>;
  location: Cited<string>;
  finding: Cited<string>;
  correction: Cited<string>;
}

export interface AnsweredQuestion {
  id: string;
  prompt: Cited<string>;
  status: Cited<string>;
  answer: Cited<string>;
}

export interface OpenQuestion {
  id: string;
  prompt: Cited<string>;
}

export interface ProcessParameter {
  id: string;
  name: Cited<string>;
  value: Cited<string>;
  unit: Cited<string>;
}

export interface TbdSetpoint {
  id: string;
  documentId: Cited<string>;
  section: Cited<string>;
  name: Cited<string>;
  value: Cited<"TBD">;
}

/** A numeric or identity claim that was not encoded because the source did not support one value. */
export interface UnresolvedClaim {
  id: string;
  topic: Cited<string>;
  reason: Cited<string>;
}

export interface PidInstrument {
  id: string;
  instrumentType: Cited<string>;
  tagAsRead: Cited<string>;
  description: Cited<string>;
  loopOrArea: Cited<string>;
  grid: Cited<string>;
  notes: Cited<string>;
  specTag?: Cited<string>;
  specNote?: Cited<string>;
}

export interface TrainingSessionState {
  version: 1;
  selectedAreaId: string | null;
  disclaimerAcknowledged: boolean;
}

export const SESSION_STORAGE_KEY = "project-plant.training-session.v1";

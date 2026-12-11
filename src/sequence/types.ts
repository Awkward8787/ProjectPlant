import type { Cited, Confidence } from "../plant/types.ts";

export type { Cited, Confidence };

export interface Requirement {
  id: string;
  condition: Cited<string>;
}

export interface SequenceStep {
  id: string;
  section: Cited<string>;
  action: Cited<string>;
  completesOn: Cited<string>;
  requires?: Requirement[];
}

export interface Sequence {
  id: string;
  catalog?: { id: string };
  documentId: Cited<string>;
  title: Cited<string>;
  fromModes: Cited<string>[];
  completesIn: Cited<string>;
  steps: SequenceStep[];
}

export interface SequenceRun {
  sequenceId: string;
  index: number;
  mode: string;
  completedStepIds: string[];
  blocked: string | null;
  status: "active" | "complete" | "blocked" | "rejected";
}

export interface Refusal {
  id: string;
  documentId: Cited<string>;
  section: Cited<string>;
  reason: Cited<string>;
}

export interface LegalThresholds {
  temperatureF: number;
  flowMinGpm: number;
  flowMaxGpm: number;
  differentialPsi: number;
  delaySeconds: number;
}

export interface LegalReadings {
  stlrF: number | null;
  regen1DifferentialPsi: number | null;
  regen2DifferentialPsi: number | null;
  coolerDifferentialPsi: number | null;
  heaterDifferentialPsi: number | null;
  flowGpm: number | null;
  flowSignalLost: boolean;
  steadySeconds: number;
}

export interface LegalResult {
  forwardPermitted: boolean;
  upsets: Cited<string>[];
  thresholds: LegalThresholds;
}

export interface HtstState {
  mode: Cited<string>;
  forwardFlow: boolean;
  chocolate: boolean;
  cipPermitted: boolean;
  cipHandoff: boolean;
  active: SequenceRun | null;
  activeSequenceId: string | null;
  divertActions: SequenceStep[] | null;
  blocked: string | null;
}

export type HtstCommand =
  | { type: "start"; sequenceId: string }
  | { type: "step"; event: string; facts: Record<string, boolean> }
  | { type: "upset"; readings: LegalReadings }
  | { type: "legal-timer"; readings: LegalReadings }
  | { type: "request"; name: string };

export type PewStatus =
  | "Cleaned"
  | "Cleaned and Sanitized"
  | "Offline"
  | "Feeding Forward"
  | "Standby"
  | "CIPing"
  | "CIP Required"
  | "CIP Incomplete";

export type CentrifugeMedium = "none" | "water" | "milk" | "cip-chemical" | "cip-rinse";

export interface SiloInput {
  gallons: number;
  agitatorRunning?: boolean;
  hoursSinceCaustic?: number;
  clockHoursRemaining?: number;
  overrideApproved?: boolean;
}

export interface SiloAssessment {
  levelName: Cited<string> | null;
  canSelectAsReceivingDestination: boolean;
  canSelectAsHtstDestination: boolean;
  canReceiveWaterPush: boolean | "not-stated";
  agitatorAllowed: boolean | "not-confirmed";
  coolingAllowed: boolean;
  transferHold: boolean;
  expiring: "gallon-threshold-not-stated" | "yes" | "no";
  agitatorMinimum: Cited<string> | null;
  needsOverridePermission: boolean;
  statuses: Cited<string>[];
}

export interface FillerPlanInput {
  originNeedsPush: boolean;
  destinationNeedsPush: boolean;
  secondaryDifferentProduct: boolean;
  pewSiloToValveGroup: boolean;
  pewValveGroupToFiller: boolean;
}

export interface HtstTransferPlanInput {
  originNeedsPush: boolean;
  destinationNeedsPush: boolean;
  productChangeover: boolean;
  pewToSilo: boolean;
  htstLeavingProduction: boolean;
}

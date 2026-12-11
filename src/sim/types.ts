import type { Citation } from "../plant/types.ts";

/** A value copied from one catalog record, with that record's citation. */
export interface SpecReading<T> {
  catalogId: string;
  value: T;
  unit: string;
  citation: Citation;
}

export interface HtstCommand {
  /** Flow the legal meter is reporting, gallons per minute. */
  requestedFlowGpm: number;
  /** Safety thermal limit recorder temperature, degrees Fahrenheit. */
  stlrTemperatureF: number;
  /** Pasteurized-side pressure minus raw-side pressure, psi. */
  regenDifferentialPsi: number;
  /** Seconds the legal conditions have held without an upset. */
  legalConditionSeconds: number;
  rawRegenEnabled: boolean;
  clarifierSeparatorEnabled: boolean;
  onWater: boolean;
  productPush: boolean;
  initialFlush: boolean;
  /** D04 §5.3, after initial flush and before raw regen. */
  backpressureEnabled: boolean;
  product: "white-milk" | "chocolate";
  balanceTankLevelControl: boolean;
}

export type DivertReason =
  | "temperature-below-legal"
  | "flow-below-minimum"
  | "flow-above-maximum"
  | "differential-below-minimum"
  | "legal-delay-not-elapsed";

export interface PumpState {
  tag: string;
  state: "energized" | "de-energized";
  role: string;
  citation: Citation;
  /** Setpoint the catalog binds to this pump in the current path. */
  pressurePsi: SpecReading<number> | null;
  /** Pressures named on the device. Not all of them are the active setpoint. */
  catalogPressuresPsi: SpecReading<number>[];
}

export interface ValveState {
  tag: string;
  state: "energized" | "de-energized" | "modulating";
  role: string;
  citation: Citation;
}

export interface UncommandedDevice {
  tag: string;
  role: string;
  citation: Citation;
  reason: string;
}

export interface SectionTemperatures {
  rawInletF: SpecReading<number>;
  rawOutletF: SpecReading<number>;
  pasteurizedInletF: SpecReading<number>;
  pasteurizedOutletF: SpecReading<number>;
}

export interface ModelDoubt {
  id: string;
  statement: string;
}

export interface RefusedClaim {
  id: string;
  topic: string;
  reason: string;
  citation: Citation;
}

export interface TbdReading {
  id: string;
  name: string;
  value: "TBD";
  citation: Citation;
}

export interface HtstSnapshot {
  command: HtstCommand;
  fdd: {
    position: "forward" | "divert";
    reasons: DivertReason[];
  };
  flows: {
    meterGpm: number;
    forwardGpm: number;
    divertToBalanceTankGpm: number;
    divertToDrainGpm: number;
    legalMinimumGpm: SpecReading<number>;
    legalMaximumGpm: SpecReading<number>;
    legalMinimumVelocityFps: SpecReading<number>;
    chocolateDivertPath: SpecReading<string>;
    whiteMilkDivertPath: SpecReading<string>;
  };
  temperatures: {
    legalF: SpecReading<number>;
    divertThresholdF: SpecReading<number>;
    regen1: SectionTemperatures;
    regen2: SectionTemperatures;
    heating: {
      productInletF: SpecReading<number>;
      productOutletF: SpecReading<number>;
    };
    hotWater: {
      inletF: SpecReading<number>;
      outletF: SpecReading<number>;
    };
    cooling: {
      inletF: SpecReading<number>;
      outletF: SpecReading<number>;
    };
    glycol: {
      inletF: SpecReading<number>;
      outletF: SpecReading<number>;
    };
    creamCooling: {
      inletF: SpecReading<number>;
      outletF: SpecReading<number>;
      chillWaterInletF: SpecReading<number>;
    };
  };
  pressures: {
    boosterRawRegenPsi: SpecReading<number>;
    clarifierStuffingRawRegenPsi: SpecReading<number>;
    homogenizerInletPsi: SpecReading<number>;
    regenDifferentialMinimumPsi: SpecReading<number>;
    homogenizerStagePsi: null;
  };
  levels: {
    balanceTankGallons: SpecReading<number> | null;
    capacityGallons: SpecReading<number>;
    operatingGallons: SpecReading<number>;
    freeboardGallons: SpecReading<number>;
  };
  hold: {
    timeS: SpecReading<number>;
    lengthFt: SpecReading<number>;
    diameterIn: SpecReading<number>;
    derivedResidenceS: null;
  };
  homogenizer: {
    stageCount: SpecReading<number>;
    stagePressurePsi: null;
    stageTags: string[];
  };
  pumps: PumpState[];
  valves: ValveState[];
  uncommanded: UncommandedDevice[];
  parameters: SpecReading<number | string>[];
  tbd: TbdReading[];
  refused: RefusedClaim[];
  doubts: ModelDoubt[];
}

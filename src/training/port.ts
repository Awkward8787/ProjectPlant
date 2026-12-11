import {
  answeredQuestions,
  areas,
  connectors,
  errata,
  htstEquipment,
  openQuestions,
  parameters,
  plantEquipment,
  sequences,
  tags,
  unresolvedClaims,
} from "../plant/index.ts";
import type {
  AnsweredQuestion,
  AreaConnector,
  Erratum,
  HtstEquipment,
  HtstTag,
  OpenQuestion,
  PlantArea,
  PlantEquipment,
  ProcessParameter,
  SequenceCitation,
  UnresolvedClaim,
} from "../plant/types.ts";

/**
 * Read-only catalog port. Upset drills call this instead of a live sim.
 * A later rebase can replace `catalogReadPort` with the real sim and sequence engines.
 * This port does not invent readings.
 */
export interface PlantReadPort {
  parameter(id: string): ProcessParameter | undefined;
  parameters(): ProcessParameter[];
  tag(id: string): HtstTag | undefined;
  tags(): HtstTag[];
  sequence(id: string): SequenceCitation | undefined;
  htstEquipment(id: string): HtstEquipment | undefined;
  htstEquipmentList(): HtstEquipment[];
  connector(id: string): AreaConnector | undefined;
  erratum(id: string): Erratum | undefined;
  errata(): Erratum[];
  unresolved(id: string): UnresolvedClaim | undefined;
  areas(): PlantArea[];
  plantEquipment(): PlantEquipment[];
  answeredQuestions(): AnsweredQuestion[];
  openQuestions(): OpenQuestion[];
}

export function catalogReadPort(): PlantReadPort {
  return {
    parameter(id) {
      return parameters.find((item) => item.id === id);
    },
    parameters() {
      return parameters;
    },
    tag(id) {
      return tags.find((item) => item.id === id);
    },
    tags() {
      return tags;
    },
    sequence(id) {
      return sequences.find((item) => item.id === id);
    },
    htstEquipment(id) {
      return htstEquipment.find((item) => item.id === id);
    },
    htstEquipmentList() {
      return htstEquipment;
    },
    connector(id) {
      return connectors.find((item) => item.id === id);
    },
    erratum(id) {
      return errata.find((item) => item.id === id);
    },
    errata() {
      return errata;
    },
    unresolved(id) {
      return unresolvedClaims.find((item) => item.id === id);
    },
    areas() {
      return areas;
    },
    plantEquipment() {
      return plantEquipment;
    },
    answeredQuestions() {
      return answeredQuestions;
    },
    openQuestions() {
      return openQuestions;
    },
  };
}

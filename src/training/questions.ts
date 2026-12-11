import type { Confidence } from "../plant/types.ts";
import { catalogReadPort } from "./port.ts";

export interface QuizChoice {
  id: string;
  label: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  choices: QuizChoice[];
  correctChoiceId: string;
  source: string;
  confidence: Confidence;
  doubt?: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  source: string;
  confidence: Confidence;
  doubt?: string;
}

export interface DroppedQuestion {
  id: string;
  prompt: string;
  reason: "no source";
}

/**
 * questions.json rows whose source is an em dash. The answer text is not copied.
 * The catalog already records these topics as open or unresolved.
 */
export const QUESTION_FILE_EMDASH: { id: string; prompt: string }[] = [
  { id: "qfile-duplicate-hx", prompt: "Duplicate HX-40404-001" },
  { id: "qfile-cream-colour", prompt: "Cream colour on the legend" },
];

export function sourceIsUsable(source: string | undefined | null): boolean {
  if (source == null) return false;
  const trimmed = source.trim();
  if (trimmed.length === 0) return false;
  if (trimmed === "—" || trimmed === "-" || trimmed.toLowerCase() === "n/a") return false;
  return true;
}

export function buildQuizBank(): {
  questions: QuizQuestion[];
  cards: Flashcard[];
  dropped: DroppedQuestion[];
} {
  const port = catalogReadPort();
  const dropped: DroppedQuestion[] = [];

  for (const item of QUESTION_FILE_EMDASH) {
    dropped.push({ id: item.id, prompt: item.prompt, reason: "no source" });
  }

  for (const open of port.openQuestions()) {
    dropped.push({
      id: open.id,
      prompt: open.prompt.value,
      reason: "no source",
    });
  }

  const params = port.parameters();
  const questions: QuizQuestion[] = params.map((param, index) => {
    const distractors = [];
    for (let offset = 1; distractors.length < 3 && offset < params.length; offset += 1) {
      const other = params[(index + offset) % params.length];
      if (!other) continue;
      if (other.value.value === param.value.value && other.unit.value === param.unit.value) continue;
      distractors.push(other);
    }
    return {
      id: `param-${param.id}`,
      prompt: `Cited value for ${param.name.value}`,
      choices: [
        { id: param.id, label: `${param.value.value} ${param.unit.value}` },
        ...distractors.map((other) => ({
          id: other.id,
          label: `${other.value.value} ${other.unit.value}`,
        })),
      ],
      correctChoiceId: param.id,
      source: param.value.citation.source,
      confidence: param.value.citation.confidence,
      doubt: param.value.citation.doubt,
    };
  });

  for (const item of port.answeredQuestions()) {
    if (!sourceIsUsable(item.prompt.citation.source) || !sourceIsUsable(item.answer.citation.source)) {
      dropped.push({ id: item.id, prompt: item.prompt.value, reason: "no source" });
      continue;
    }
    const others = port
      .answeredQuestions()
      .filter((other) => other.id !== item.id)
      .slice(0, 2);
    questions.push({
      id: item.id,
      prompt: item.prompt.value,
      choices: [
        { id: item.id, label: item.answer.value },
        ...others.map((other) => ({
          id: `${item.id}-not-${other.id}`,
          label: other.answer.value,
        })),
      ],
      correctChoiceId: item.id,
      source: item.answer.citation.source,
      confidence: item.answer.citation.confidence,
      doubt: item.answer.citation.doubt,
    });
  }

  const cards: Flashcard[] = [];
  for (const param of params) {
    cards.push({
      id: `card-param-${param.id}`,
      front: param.name.value,
      back: `${param.value.value} ${param.unit.value}`,
      source: param.value.citation.source,
      confidence: param.value.citation.confidence,
      doubt: param.value.citation.doubt,
    });
  }
  for (const area of port.areas()) {
    cards.push({
      id: `card-area-${area.id}`,
      front: area.name.value,
      back: area.summary.value,
      source: area.summary.citation.source,
      confidence: area.summary.citation.confidence,
      doubt: area.summary.citation.doubt,
    });
  }
  for (const item of port.answeredQuestions()) {
    if (!sourceIsUsable(item.answer.citation.source)) continue;
    cards.push({
      id: `card-${item.id}`,
      front: item.prompt.value,
      back: item.answer.value,
      source: item.answer.citation.source,
      confidence: item.answer.citation.confidence,
      doubt: item.answer.citation.doubt,
    });
  }

  return {
    questions: questions.filter((question) => sourceIsUsable(question.source)),
    cards: cards.filter((card) => sourceIsUsable(card.source)),
    dropped,
  };
}

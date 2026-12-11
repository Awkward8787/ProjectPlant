export interface ChoiceScoreInput {
  correctChoiceId: string;
  selectedChoiceId: string;
}

export interface DrillScore {
  correct: boolean;
  points: number;
  maxPoints: number;
}

export interface DrillSetScore {
  points: number;
  maxPoints: number;
  fraction: number;
}

export function scoreChoice(input: ChoiceScoreInput): DrillScore {
  const correct = input.selectedChoiceId.length > 0 && input.selectedChoiceId === input.correctChoiceId;
  return {
    correct,
    points: correct ? 1 : 0,
    maxPoints: 1,
  };
}

export function scoreDrillSet(scores: DrillScore[]): DrillSetScore {
  const points = scores.reduce((sum, score) => sum + score.points, 0);
  const maxPoints = scores.reduce((sum, score) => sum + score.maxPoints, 0);
  return {
    points,
    maxPoints,
    fraction: maxPoints === 0 ? 0 : points / maxPoints,
  };
}

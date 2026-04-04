import { SRSRating } from '@/types';

interface SRSResult {
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReview: string;
}

const RATING_QUALITY: Record<SRSRating, number> = {
  again: 0,
  hard: 3,
  good: 4,
  easy: 5,
  retire: -1,
};

function addDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
}

export function calculateNextReview(
  rating: SRSRating,
  currentEaseFactor: number,
  currentInterval: number,
  currentRepetitions: number
): SRSResult {
  const quality = RATING_QUALITY[rating];

  // Again (quality < 3): reset to 1 day, restart repetitions
  if (quality < 3) {
    const efDelta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
    return {
      easeFactor: Math.max(1.3, currentEaseFactor + efDelta),
      interval: 1,
      repetitions: 0,
      nextReview: addDays(1),
    };
  }

  // Hard (quality === 3): shorten interval, lower EF
  if (quality === 3) {
    const efDelta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
    const newEaseFactor = Math.max(1.3, currentEaseFactor + efDelta);
    const newInterval = Math.max(1, Math.round(currentInterval * 0.85));
    return {
      easeFactor: newEaseFactor,
      interval: newInterval,
      repetitions: currentRepetitions,
      nextReview: addDays(newInterval),
    };
  }

  // Good (quality === 4) or Easy (quality === 5): normal SM-2
  const newRepetitions = currentRepetitions + 1;

  let newInterval: number;
  if (newRepetitions === 1) {
    newInterval = 1;
  } else if (newRepetitions === 2) {
    newInterval = 6;
  } else {
    newInterval = Math.round(currentInterval * currentEaseFactor);
  }

  const efDelta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  const newEaseFactor = Math.max(1.3, currentEaseFactor + efDelta);

  return {
    easeFactor: newEaseFactor,
    interval: newInterval,
    repetitions: newRepetitions,
    nextReview: addDays(newInterval),
  };
}

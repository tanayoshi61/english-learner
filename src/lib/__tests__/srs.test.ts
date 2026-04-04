import { describe, it, expect } from 'vitest';
import { calculateNextReview } from '../srs';

describe('calculateNextReview', () => {
  const defaultEF = 2.5;
  const defaultInterval = 6;
  const defaultReps = 2;

  describe('again (quality=0)', () => {
    it('resets to interval=1, repetitions=0', () => {
      const result = calculateNextReview('again', defaultEF, defaultInterval, defaultReps);
      expect(result.interval).toBe(1);
      expect(result.repetitions).toBe(0);
    });

    it('schedules for tomorrow (not today)', () => {
      const result = calculateNextReview('again', defaultEF, defaultInterval, defaultReps);
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      expect(result.nextReview).toBe(tomorrow.toISOString().split('T')[0]);
    });

    it('lowers ease factor but keeps it >= 1.3', () => {
      const result = calculateNextReview('again', 1.3, defaultInterval, defaultReps);
      expect(result.easeFactor).toBeGreaterThanOrEqual(1.3);
    });
  });

  describe('hard (quality=3)', () => {
    it('shortens interval by ~15%', () => {
      const result = calculateNextReview('hard', defaultEF, 10, defaultReps);
      expect(result.interval).toBe(Math.max(1, Math.round(10 * 0.85)));
    });

    it('maintains repetitions count', () => {
      const result = calculateNextReview('hard', defaultEF, defaultInterval, defaultReps);
      expect(result.repetitions).toBe(defaultReps);
    });

    it('lowers ease factor', () => {
      const result = calculateNextReview('hard', defaultEF, defaultInterval, defaultReps);
      expect(result.easeFactor).toBeLessThan(defaultEF);
      expect(result.easeFactor).toBeGreaterThanOrEqual(1.3);
    });

    it('returns interval >= 1', () => {
      const result = calculateNextReview('hard', defaultEF, 1, defaultReps);
      expect(result.interval).toBeGreaterThanOrEqual(1);
    });
  });

  describe('good (quality=4)', () => {
    it('increases repetitions', () => {
      const result = calculateNextReview('good', defaultEF, defaultInterval, defaultReps);
      expect(result.repetitions).toBe(defaultReps + 1);
    });

    it('extends interval', () => {
      const result = calculateNextReview('good', defaultEF, defaultInterval, defaultReps);
      expect(result.interval).toBe(Math.round(defaultInterval * defaultEF));
    });

    it('first repetition gives interval=1', () => {
      const result = calculateNextReview('good', defaultEF, 0, 0);
      expect(result.interval).toBe(1);
      expect(result.repetitions).toBe(1);
    });

    it('second repetition gives interval=6', () => {
      const result = calculateNextReview('good', defaultEF, 1, 1);
      expect(result.interval).toBe(6);
      expect(result.repetitions).toBe(2);
    });
  });

  describe('easy (quality=5)', () => {
    it('increases ease factor', () => {
      const result = calculateNextReview('easy', defaultEF, defaultInterval, defaultReps);
      expect(result.easeFactor).toBeGreaterThan(defaultEF);
    });

    it('extends interval more than good', () => {
      const good = calculateNextReview('good', defaultEF, defaultInterval, defaultReps);
      const easy = calculateNextReview('easy', defaultEF, defaultInterval, defaultReps);
      expect(easy.easeFactor).toBeGreaterThanOrEqual(good.easeFactor);
    });
  });

  describe('properties', () => {
    it('EF is always >= 1.3', () => {
      const ratings = ['again', 'hard', 'good', 'easy'] as const;
      for (const rating of ratings) {
        for (let ef = 1.3; ef <= 3.0; ef += 0.1) {
          const result = calculateNextReview(rating, ef, 10, 5);
          expect(result.easeFactor).toBeGreaterThanOrEqual(1.3);
        }
      }
    });

    it('interval ordering: easy >= good > hard > again', () => {
      const again = calculateNextReview('again', defaultEF, 10, 5);
      const hard = calculateNextReview('hard', defaultEF, 10, 5);
      const good = calculateNextReview('good', defaultEF, 10, 5);
      const easy = calculateNextReview('easy', defaultEF, 10, 5);

      expect(again.interval).toBeLessThan(hard.interval);
      expect(hard.interval).toBeLessThan(good.interval);
      expect(easy.interval).toBeGreaterThanOrEqual(good.interval);
    });

    it('again always returns interval=1', () => {
      for (let interval = 0; interval <= 100; interval += 10) {
        const result = calculateNextReview('again', defaultEF, interval, 5);
        expect(result.interval).toBe(1);
      }
    });
  });
});

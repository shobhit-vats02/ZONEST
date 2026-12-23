/// <reference types="jest" />
import {
  computeSharedBudget,
  evaluateGroupCompatibility,
  evaluatePropertyBudgetFit,
  type GroupMemberInputs,
} from '../groupCompatibility';
import type { CompatibilityInputs, LifestyleAnswers } from '@/features/roommates/roommateTypes';

function answers(overrides: Partial<LifestyleAnswers> = {}): LifestyleAnswers {
  return {
    sleepSchedule: 'early_bird',
    wakeBucket: 'm6_8',
    cleanliness: 4,
    studyWorkStyle: 'morning_focus',
    foodHabit: 'veg',
    cookingFrequency: 'often',
    smoking: 'never',
    drinking: 'never',
    guestsFrequency: 'sometimes',
    socialStyle: 'balanced',
    noiseTolerance: 3,
    sharingComfort: 'private_only',
    hasPets: false,
    petAllergy: false,
    occupation: 'student',
    ...overrides,
  };
}

function member(
  userId: string,
  lifestyleOverrides: Partial<LifestyleAnswers> = {},
  budgetMax: number | null = 10000,
): GroupMemberInputs {
  const inputs: CompatibilityInputs = {
    lifestyle: answers(lifestyleOverrides),
    budgetMinMonthly: 5000,
    budgetMaxMonthly: budgetMax,
    preferredCity: 'Vadodara',
  };
  return { userId, inputs };
}

describe('group compatibility aggregation', () => {
  it('identical members score 100 with no conflicts', () => {
    const result = evaluateGroupCompatibility([member('a'), member('b'), member('c')]);
    expect(result.pairCount).toBe(3);
    expect(result.averageScore).toBe(100);
    expect(result.groupScore).toBe(100);
    expect(result.conflictPairs).toEqual([]);
    expect(result.perMemberAverage).toEqual({ a: 100, b: 100, c: 100 });
  });

  it('a single member (or none) has no pairs and scores 0 without crashing', () => {
    const single = evaluateGroupCompatibility([member('a')]);
    expect(single.pairCount).toBe(0);
    expect(single.groupScore).toBe(0);
    expect(single.weakestPair).toBeNull();
    const empty = evaluateGroupCompatibility([]);
    expect(empty.memberCount).toBe(0);
    expect(empty.groupScore).toBe(0);
  });

  it('hard conflicts penalise the group score by 10 per conflicting pair', () => {
    // ajmer is in a different city than the other two → 2 conflict pairs.
    const ajmer = member('c', {}, 10000);
    (ajmer.inputs as { preferredCity: string }).preferredCity = 'Ajmer';
    const result = evaluateGroupCompatibility([member('a'), member('b'), ajmer]);
    expect(result.conflictPairs).toHaveLength(2);
    // pairs: a-b = 100; a-c and b-c conflict (city) but weighted score still counts
    expect(result.averageScore).toBe(100);
    expect(result.groupScore).toBe(80);
    expect(result.conflictPairs.every((p) => p.conflicts.some((c) => c.code === 'city_mismatch'))).toBe(true);
  });

  it('weakest/strongest pairs are identified for explanations', () => {
    const nightOwl = member('owl', {
      sleepSchedule: 'night_owl',
      wakeBucket: 'after_10',
      cleanliness: 1,
      guestsFrequency: 'often',
    });
    const result = evaluateGroupCompatibility([member('a'), member('b'), nightOwl]);
    expect(result.weakestPair).not.toBeNull();
    expect([result.weakestPair?.aUserId, result.weakestPair?.bUserId]).toContain('owl');
    expect(result.strongestPair?.score).toBe(100);
    expect(result.perMemberAverage['a']).toBeGreaterThan(result.perMemberAverage['owl'] ?? 0);
  });

  it('group score never drops below zero', () => {
    const members = ['a', 'b', 'c', 'd'].map((id, index) => {
      const m = member(id);
      (m.inputs as { preferredCity: string }).preferredCity = `City${index}`;
      return m;
    });
    const result = evaluateGroupCompatibility(members);
    expect(result.groupScore).toBeGreaterThanOrEqual(0);
    expect(result.conflictPairs.length).toBe(6);
  });

  it('is deterministic', () => {
    const members = [member('a'), member('b', { cleanliness: 2 }), member('c', { cleanliness: 5 })];
    const first = evaluateGroupCompatibility(members);
    const second = evaluateGroupCompatibility(members);
    expect(first).toEqual(second);
  });
});

describe('shared budget (equal split)', () => {
  it('per-person = lowest stated maximum; total = per-person × N', () => {
    const shared = computeSharedBudget([
      { userId: 'a', budgetMaxMonthly: 12000 },
      { userId: 'b', budgetMaxMonthly: 8000 },
      { userId: 'c', budgetMaxMonthly: 10000 },
    ]);
    expect(shared.perPersonBudget).toBe(8000);
    expect(shared.totalBudget).toBe(24000);
    expect(shared.memberCount).toBe(3);
    expect(shared.complete).toBe(true);
    expect(shared.limitingContributorIds).toEqual(['b']);
  });

  it('missing maximums are flagged incomplete but still compute from stated members', () => {
    const shared = computeSharedBudget([
      { userId: 'a', budgetMaxMonthly: 9000 },
      { userId: 'b', budgetMaxMonthly: null },
    ]);
    expect(shared.perPersonBudget).toBe(9000);
    expect(shared.totalBudget).toBe(18000);
    expect(shared.complete).toBe(false);
  });

  it('no stated maximums → null budget, never a fabricated zero', () => {
    const shared = computeSharedBudget([
      { userId: 'a', budgetMaxMonthly: null },
      { userId: 'b', budgetMaxMonthly: null },
    ]);
    expect(shared.perPersonBudget).toBeNull();
    expect(shared.totalBudget).toBeNull();
    expect(shared.complete).toBe(false);
  });

  it('empty group → nulls and memberCount 0', () => {
    const shared = computeSharedBudget([]);
    expect(shared.memberCount).toBe(0);
    expect(shared.totalBudget).toBeNull();
  });
});

describe('property budget fit', () => {
  const shared = computeSharedBudget([
    { userId: 'a', budgetMaxMonthly: 10000 },
    { userId: 'b', budgetMaxMonthly: 8000 },
    { userId: 'c', budgetMaxMonthly: 12000 },
  ]); // per-person 8000, total 24000

  it('a ₹22,000 home fits a 3-person group with ₹8,000 ceilings', () => {
    const fit = evaluatePropertyBudgetFit(22000, shared);
    expect(fit.fits).toBe(true);
    expect(fit.perPersonShare).toBe(7333);
    expect(fit.overBy).toBe(0);
  });

  it('a ₹30,000 home is over by ₹6,000', () => {
    const fit = evaluatePropertyBudgetFit(30000, shared);
    expect(fit.fits).toBe(false);
    expect(fit.overBy).toBe(6000);
    expect(fit.perPersonShare).toBe(10000);
  });

  it('unknown shared budget never claims a fit', () => {
    const unknown = computeSharedBudget([{ userId: 'a', budgetMaxMonthly: null }]);
    const fit = evaluatePropertyBudgetFit(5000, unknown);
    expect(fit.fits).toBe(false);
    expect(fit.perPersonShare).toBe(5000);
  });
});

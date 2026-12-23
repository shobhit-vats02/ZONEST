/// <reference types="jest" />
import {
  CATEGORY_WEIGHTS,
  MISSING_CATEGORY_SCORE,
  budgetRangesOverlap,
  evaluateCompatibility,
  findHardConflicts,
  lifestyleCompleteness,
  rankCandidates,
} from '../compatibility';
import type { CompatibilityInputs, LifestyleAnswers } from '../roommateTypes';

function answers(overrides: Partial<LifestyleAnswers> = {}): LifestyleAnswers {
  return {
    sleepSchedule: null,
    wakeBucket: null,
    cleanliness: null,
    studyWorkStyle: null,
    foodHabit: null,
    cookingFrequency: null,
    smoking: null,
    drinking: null,
    guestsFrequency: null,
    socialStyle: null,
    noiseTolerance: null,
    sharingComfort: null,
    hasPets: null,
    petAllergy: null,
    occupation: null,
    ...overrides,
  };
}

function fullAnswers(overrides: Partial<LifestyleAnswers> = {}): LifestyleAnswers {
  return answers({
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
  });
}

function inputs(overrides: Partial<CompatibilityInputs> = {}): CompatibilityInputs {
  return {
    lifestyle: fullAnswers(),
    budgetMinMonthly: 5000,
    budgetMaxMonthly: 10000,
    preferredCity: 'Vadodara',
    ...overrides,
  };
}

describe('engine invariants', () => {
  it('weights sum to 100', () => {
    const sum = Object.values(CATEGORY_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBe(100);
  });

  it('identical fully-answered profiles score 100 with full completeness', () => {
    const result = evaluateCompatibility(inputs(), inputs());
    expect(result.eligible).toBe(true);
    expect(result.totalScore).toBe(100);
    expect(result.completeness).toBe(1);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it('opposite profiles score low but remain eligible when no hard conflict applies', () => {
    const mine = inputs();
    const theirs = inputs({
      lifestyle: fullAnswers({
        sleepSchedule: 'night_owl',
        wakeBucket: 'after_10',
        cleanliness: 1,
        studyWorkStyle: 'night_focus',
        foodHabit: 'nonveg',
        cookingFrequency: 'never',
        guestsFrequency: 'often',
        socialStyle: 'social',
        noiseTolerance: 5,
      }),
    });
    const result = evaluateCompatibility(mine, theirs);
    expect(result.eligible).toBe(true);
    expect(result.totalScore).toBeLessThan(55);
  });

  it('is symmetric: evaluate(a,b) equals evaluate(b,a)', () => {
    const a = inputs({ lifestyle: fullAnswers({ cleanliness: 2, foodHabit: 'nonveg' }) });
    const b = inputs({ lifestyle: fullAnswers({ cleanliness: 5, foodHabit: 'vegan' }) });
    const ab = evaluateCompatibility(a, b);
    const ba = evaluateCompatibility(b, a);
    expect(ab.totalScore).toBe(ba.totalScore);
    expect(ab.categories.map((c) => c.score)).toEqual(ba.categories.map((c) => c.score));
  });
});

describe('missing data handling', () => {
  it('two empty profiles score the missing-data floor, never 100', () => {
    const empty = inputs({ lifestyle: answers(), budgetMinMonthly: null, budgetMaxMonthly: null, preferredCity: null });
    const result = evaluateCompatibility(empty, empty);
    expect(result.totalScore).toBe(MISSING_CATEGORY_SCORE);
    expect(result.completeness).toBe(0);
    expect(result.categories.every((c) => c.missing)).toBe(true);
  });

  it('one-sided answers still count as missing for that category', () => {
    const mine = inputs({ lifestyle: answers({ cleanliness: 5 }) });
    const theirs = inputs({ lifestyle: answers() });
    const result = evaluateCompatibility(mine, theirs);
    const cleanliness = result.categories.find((c) => c.key === 'cleanliness');
    expect(cleanliness?.missing).toBe(true);
    expect(cleanliness?.score).toBe(MISSING_CATEGORY_SCORE);
  });

  it('partial answers yield partial completeness', () => {
    const partial = { lifestyle: answers({ cleanliness: 4, sleepSchedule: 'early_bird', wakeBucket: 'm6_8' }), budgetMinMonthly: null, budgetMaxMonthly: null, preferredCity: null };
    const mine = inputs(partial);
    const theirs = inputs(partial);
    const result = evaluateCompatibility(mine, theirs);
    // sleep 20 + cleanliness 15 present = 35/100 completeness
    expect(result.completeness).toBeCloseTo(0.35);
  });
});

describe('hard conflicts override the weighted score', () => {
  it('city mismatch is a hard conflict', () => {
    const conflicts = findHardConflicts(inputs(), inputs({ preferredCity: 'Ahmedabad' }));
    expect(conflicts.map((c) => c.code)).toContain('city_mismatch');
    expect(evaluateCompatibility(inputs(), inputs({ preferredCity: 'Ahmedabad' })).eligible).toBe(false);
  });

  it('city casing/whitespace differences are not conflicts; missing city is not a conflict', () => {
    expect(findHardConflicts(inputs(), inputs({ preferredCity: ' vadodara ' }))).toEqual([]);
    expect(findHardConflicts(inputs(), inputs({ preferredCity: null }))).toEqual([]);
  });

  it('disjoint budgets are a hard conflict; touching budgets overlap', () => {
    const theirs = inputs({ budgetMinMonthly: 12000, budgetMaxMonthly: 15000 });
    expect(findHardConflicts(inputs(), theirs).map((c) => c.code)).toContain('budget_no_overlap');
    const touching = inputs({ budgetMinMonthly: 10000, budgetMaxMonthly: 14000 });
    expect(findHardConflicts(inputs(), touching).map((c) => c.code)).not.toContain('budget_no_overlap');
  });

  it('budget overlap maths', () => {
    const { overlaps, overlapWidth } = budgetRangesOverlap(
      { min: 5000, max: 10000 },
      { min: 8000, max: 12000 },
    );
    expect(overlaps).toBe(true);
    expect(overlapWidth).toBe(2000);
  });

  it('non-smoker vs indoor smoker is a hard conflict (both directions)', () => {
    const smoker = inputs({ lifestyle: fullAnswers({ smoking: 'regular_indoor' }) });
    expect(findHardConflicts(inputs(), smoker).map((c) => c.code)).toContain('smoking_indoor_conflict');
    expect(findHardConflicts(smoker, inputs()).map((c) => c.code)).toContain('smoking_indoor_conflict');
    const outdoor = inputs({ lifestyle: fullAnswers({ smoking: 'regular_outdoor' }) });
    expect(findHardConflicts(inputs(), outdoor).map((c) => c.code)).not.toContain('smoking_indoor_conflict');
  });

  it('pet allergy vs has-pets is a hard conflict', () => {
    const allergic = inputs({ lifestyle: fullAnswers({ petAllergy: true }) });
    const owner = inputs({ lifestyle: fullAnswers({ hasPets: true }) });
    expect(findHardConflicts(allergic, owner).map((c) => c.code)).toContain('pet_allergy_conflict');
    expect(findHardConflicts(owner, allergic).map((c) => c.code)).toContain('pet_allergy_conflict');
  });
});

describe('category scoring specifics', () => {
  const categoryOf = (result: ReturnType<typeof evaluateCompatibility>, key: string) =>
    result.categories.find((c) => c.key === key);

  it('cleanliness distance costs 25 points per level', () => {
    const result = evaluateCompatibility(
      inputs({ lifestyle: fullAnswers({ cleanliness: 5 }) }),
      inputs({ lifestyle: fullAnswers({ cleanliness: 3 }) }),
    );
    expect(categoryOf(result, 'cleanliness')?.score).toBe(50);
  });

  it('early bird vs night owl scores low on sleep; flexible mitigates', () => {
    const owl = evaluateCompatibility(
      inputs({ lifestyle: fullAnswers({ wakeBucket: null }) }),
      inputs({ lifestyle: fullAnswers({ sleepSchedule: 'night_owl', wakeBucket: null }) }),
    );
    expect(categoryOf(owl, 'sleep')?.score).toBe(18);

    const flexible = evaluateCompatibility(
      inputs({ lifestyle: fullAnswers({ wakeBucket: null }) }),
      inputs({ lifestyle: fullAnswers({ sleepSchedule: 'flexible', wakeBucket: null }) }),
    );
    expect(categoryOf(flexible, 'sleep')?.score).toBe(80);
  });

  it('morning-focus vs night-focus study rhythms score 22 in both orders', () => {
    const a = inputs({ lifestyle: fullAnswers({ studyWorkStyle: 'morning_focus' }) });
    const b = inputs({ lifestyle: fullAnswers({ studyWorkStyle: 'night_focus' }) });
    expect(categoryOf(evaluateCompatibility(a, b), 'studyWork')?.score).toBe(22);
    expect(categoryOf(evaluateCompatibility(b, a), 'studyWork')?.score).toBe(22);
  });

  it('office hours vs flexible scores 80 in both orders (canonical pair key)', () => {
    const a = inputs({ lifestyle: fullAnswers({ studyWorkStyle: 'office_hours' }) });
    const b = inputs({ lifestyle: fullAnswers({ studyWorkStyle: 'flexible' }) });
    expect(categoryOf(evaluateCompatibility(a, b), 'studyWork')?.score).toBe(80);
    expect(categoryOf(evaluateCompatibility(b, a), 'studyWork')?.score).toBe(80);
  });

  it('veg vs nonveg food scores 68 before cooking blend', () => {
    const mine = inputs({ lifestyle: fullAnswers({ foodHabit: 'nonveg', cookingFrequency: null }) });
    const theirs = inputs({ lifestyle: fullAnswers({ foodHabit: 'veg', cookingFrequency: null }) });
    expect(categoryOf(evaluateCompatibility(mine, theirs), 'food')?.score).toBe(68);
    expect(categoryOf(evaluateCompatibility(theirs, mine), 'food')?.score).toBe(68);
  });

  it('explainable notes are present for answered categories', () => {
    const result = evaluateCompatibility(inputs(), inputs());
    for (const category of result.categories) {
      expect(category.note.length).toBeGreaterThan(0);
    }
  });
});

describe('candidate ranking', () => {
  it('excludes hard-filtered pairs and sorts by score then completeness then id', () => {
    const mine = inputs();
    const twin = { userId: 'u-twin', inputs: inputs() };
    const opposite = {
      userId: 'u-opp',
      inputs: inputs({
        lifestyle: fullAnswers({
          sleepSchedule: 'night_owl',
          wakeBucket: 'after_10',
          cleanliness: 1,
          guestsFrequency: 'often',
        }),
      }),
    };
    const wrongCity = { userId: 'u-city', inputs: inputs({ preferredCity: 'Surat' }) };
    const ranked = rankCandidates(mine, [opposite, wrongCity, twin]);
    expect(ranked.map((r) => r.candidate.userId)).toEqual(['u-twin', 'u-opp']);
    expect(ranked[0]?.result.totalScore).toBe(100);
  });

  it('is deterministic for identical inputs', () => {
    const mine = inputs();
    const candidates = [
      { userId: 'bbb', inputs: inputs() },
      { userId: 'aaa', inputs: inputs() },
    ];
    const first = rankCandidates(mine, candidates).map((r) => r.candidate.userId);
    const second = rankCandidates(mine, candidates).map((r) => r.candidate.userId);
    expect(first).toEqual(second);
    expect(first).toEqual(['aaa', 'bbb']);
  });
});

describe('lifestyle completeness helper', () => {
  it('empty = 0, full = 1, partial scales linearly', () => {
    expect(lifestyleCompleteness(answers())).toBe(0);
    expect(lifestyleCompleteness(fullAnswers())).toBe(1);
    const nearlyFull = fullAnswers({ occupation: null });
    expect(lifestyleCompleteness(nearlyFull)).toBeCloseTo(14 / 15);
  });
});

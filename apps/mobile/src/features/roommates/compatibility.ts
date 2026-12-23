// Compatibility engine for roommate discovery.
//
// Pure, deterministic, and UI-free by design (reusable from Phase 3
// discovery today and Phase 4 group compatibility later — group scores
// are derived from pairwise results of this module).
//
// Method (per product spec):
//  1. HARD FILTERS first. If any hard conflict exists the pair is
//     ineligible regardless of weighted score.
//  2. Weighted similarity across seven categories:
//     Sleep 20 · Budget 20 · Cleanliness 15 · Study/work 15 ·
//     Food 10 · Social 10 · Guests 10  (weights sum to 100).
//  3. EXPLAINABLE: every category returns its score plus a human
//     reason, so the UI can show *why* two people match.
//  4. Missing data is never treated as a perfect match: a category
//     with no comparable data scores MISSING_CATEGORY_SCORE and drags
//     the total down, while `completeness` tells the UI how much of
//     the comparison was actually based on answers.

import type { CompatibilityInputs, LifestyleAnswers } from './roommateTypes';

export const MISSING_CATEGORY_SCORE = 35;

export const CATEGORY_WEIGHTS = {
  sleep: 20,
  budget: 20,
  cleanliness: 15,
  studyWork: 15,
  food: 10,
  social: 10,
  guests: 10,
} as const;

export type CompatibilityCategoryKey = keyof typeof CATEGORY_WEIGHTS;

export interface CategoryScore {
  key: CompatibilityCategoryKey;
  label: string;
  weight: number;
  /** 0..100 similarity for this category (MISSING_CATEGORY_SCORE when missing). */
  score: number;
  /** True when either side left this category unanswered. */
  missing: boolean;
  /** Human-readable explanation shown in the UI. */
  note: string;
}

export type HardConflictCode =
  | 'city_mismatch'
  | 'budget_no_overlap'
  | 'smoking_indoor_conflict'
  | 'pet_allergy_conflict';

export interface HardConflict {
  code: HardConflictCode;
  label: string;
}

export interface CompatibilityResult {
  /** False when any hard conflict exists — the pair must not be shown as a match. */
  eligible: boolean;
  hardConflicts: HardConflict[];
  /** Weighted total 0..100. Meaningful only when eligible. */
  totalScore: number;
  /** 0..1 — weighted share of categories backed by real answers from both sides. */
  completeness: number;
  categories: CategoryScore[];
  /** Short positive highlights (best non-missing categories), for chips. */
  reasons: string[];
}

const clampScore = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

function scaleDistance(distance: number, perStep: number): number {
  return clampScore(100 - distance * perStep);
}

function indexOf(options: readonly string[], value: string | null): number {
  if (!value) return -1;
  return options.indexOf(value);
}

/** Order-independent key for a pair, using an explicit canonical order. */
function pairKey(a: string, b: string, order: readonly string[]): string {
  return order.indexOf(a) <= order.indexOf(b) ? `${a}|${b}` : `${b}|${a}`;
}

// --- Sleep ----------------------------------------------------------------------

const WAKE_ORDER = ['before_6', 'm6_8', 'm8_10', 'after_10'] as const;

function sleepScore(mine: LifestyleAnswers, theirs: LifestyleAnswers): CategoryScore {
  const subs: number[] = [];
  const notes: string[] = [];

  if (mine.sleepSchedule && theirs.sleepSchedule) {
    if (mine.sleepSchedule === theirs.sleepSchedule) {
      subs.push(100);
      notes.push('Same sleep rhythm');
    } else if (mine.sleepSchedule === 'flexible' || theirs.sleepSchedule === 'flexible') {
      subs.push(80);
      notes.push('One of you is flexible on sleep timings');
    } else {
      subs.push(18);
      notes.push('Very different sleep rhythms (early bird vs night owl)');
    }
  }

  const myWake = indexOf(WAKE_ORDER, mine.wakeBucket);
  const theirWake = indexOf(WAKE_ORDER, theirs.wakeBucket);
  if (myWake >= 0 && theirWake >= 0) {
    const distance = Math.abs(myWake - theirWake);
    subs.push(scaleDistance(distance, 28));
    if (distance === 0) notes.push('You wake up around the same time');
  }

  return finishCategory('sleep', 'Sleep', subs, notes, 'Sleep habits not shared yet');
}

// --- Budget ---------------------------------------------------------------------

interface BudgetRange {
  min: number;
  max: number;
}

function resolveRange(min: number | null, max: number | null): BudgetRange | null {
  if (min == null && max == null) return null;
  const lo = min ?? 0;
  const hi = max ?? lo + 10000;
  return { min: lo, max: Math.max(hi, lo) };
}

export function budgetRangesOverlap(
  a: BudgetRange,
  b: BudgetRange,
): { overlaps: boolean; overlapWidth: number; unionWidth: number } {
  const rawOverlap = Math.min(a.max, b.max) - Math.max(a.min, b.min);
  const overlapWidth = Math.max(0, rawOverlap);
  const unionWidth = Math.max(a.max, b.max) - Math.min(a.min, b.min);
  // Inclusive bounds: ranges that touch at exactly one budget still overlap.
  return { overlaps: rawOverlap >= 0, overlapWidth, unionWidth: Math.max(1, unionWidth) };
}

function budgetScore(mine: CompatibilityInputs, theirs: CompatibilityInputs): CategoryScore {
  const a = resolveRange(mine.budgetMinMonthly, mine.budgetMaxMonthly);
  const b = resolveRange(theirs.budgetMinMonthly, theirs.budgetMaxMonthly);
  if (!a || !b) {
    return finishCategory('budget', 'Budget', [], [], 'Budget range not shared yet');
  }
  const { overlaps, overlapWidth, unionWidth } = budgetRangesOverlap(a, b);
  if (!overlaps) {
    // Handled as a hard conflict by the caller; keep a 0 here for completeness.
    return {
      key: 'budget',
      label: 'Budget',
      weight: CATEGORY_WEIGHTS.budget,
      score: 0,
      missing: false,
      note: 'Budget ranges do not overlap',
    };
  }
  const score = clampScore(82 + 18 * (overlapWidth / unionWidth));
  return finishCategory('budget', 'Budget', [score], ['Monthly budgets overlap'], 'Budget range not shared yet');
}

// --- Cleanliness ------------------------------------------------------------------

function cleanlinessScore(mine: LifestyleAnswers, theirs: LifestyleAnswers): CategoryScore {
  if (mine.cleanliness == null || theirs.cleanliness == null) {
    return finishCategory('cleanliness', 'Cleanliness', [], [], 'Cleanliness preference not shared yet');
  }
  const distance = Math.abs(mine.cleanliness - theirs.cleanliness);
  const score = scaleDistance(distance, 25);
  const note =
    distance === 0
      ? `Same cleanliness level (${mine.cleanliness}/5)`
      : `Cleanliness levels are ${distance} apart (${mine.cleanliness}/5 vs ${theirs.cleanliness}/5)`;
  return finishCategory('cleanliness', 'Cleanliness', [score], [note], '');
}

// --- Study / work rhythm ------------------------------------------------------------

const STUDY_ORDER = ['morning_focus', 'night_focus', 'office_hours', 'flexible', 'mostly_away'] as const;

const STUDY_PAIRS: Record<string, number> = {
  'morning_focus|night_focus': 22,
  'morning_focus|office_hours': 72,
  'morning_focus|flexible': 68,
  'morning_focus|mostly_away': 78,
  'night_focus|office_hours': 45,
  'night_focus|flexible': 72,
  'night_focus|mostly_away': 78,
  'office_hours|flexible': 80,
  'office_hours|mostly_away': 82,
  'flexible|mostly_away': 80,
};

function studyWorkScore(mine: LifestyleAnswers, theirs: LifestyleAnswers): CategoryScore {
  if (!mine.studyWorkStyle || !theirs.studyWorkStyle) {
    return finishCategory('studyWork', 'Study / work', [], [], 'Study/work rhythm not shared yet');
  }
  if (mine.studyWorkStyle === theirs.studyWorkStyle) {
    return finishCategory('studyWork', 'Study / work', [100], ['Similar study/work rhythm'], '');
  }
  const keyA = pairKey(mine.studyWorkStyle, theirs.studyWorkStyle, STUDY_ORDER);
  const score = STUDY_PAIRS[keyA] ?? 55;
  const note =
    score >= 70
      ? 'Study/work rhythms are compatible'
      : score <= 30
        ? 'Very different study/work rhythms'
        : 'Somewhat different study/work rhythms';
  return finishCategory('studyWork', 'Study / work', [score], [note], '');
}

// --- Food ---------------------------------------------------------------------------

const FOOD_ORDER = ['veg', 'vegan', 'eggetarian', 'nonveg'] as const;

const FOOD_MATRIX: Record<string, number> = {
  'veg|vegan': 92,
  'veg|eggetarian': 88,
  'veg|nonveg': 68,
  'vegan|eggetarian': 80,
  'vegan|nonveg': 58,
  'eggetarian|nonveg': 85,
};

const COOKING_ORDER = ['daily', 'often', 'rarely', 'never'] as const;

function foodScore(mine: LifestyleAnswers, theirs: LifestyleAnswers): CategoryScore {
  const subs: { score: number; weight: number }[] = [];
  const notes: string[] = [];

  if (mine.foodHabit && theirs.foodHabit) {
    if (mine.foodHabit === theirs.foodHabit) {
      subs.push({ score: 100, weight: 0.7 });
      notes.push('Same food preferences');
    } else {
      const key = pairKey(mine.foodHabit, theirs.foodHabit, FOOD_ORDER);
      subs.push({ score: FOOD_MATRIX[key] ?? 70, weight: 0.7 });
      notes.push('Different food preferences — worth a quick chat');
    }
  }

  const myCook = indexOf(COOKING_ORDER, mine.cookingFrequency);
  const theirCook = indexOf(COOKING_ORDER, theirs.cookingFrequency);
  if (myCook >= 0 && theirCook >= 0) {
    subs.push({ score: scaleDistance(Math.abs(myCook - theirCook), 12), weight: 0.3 });
  }

  if (subs.length === 0) {
    return finishCategory('food', 'Food', [], [], 'Food habits not shared yet');
  }
  const totalWeight = subs.reduce((sum, sub) => sum + sub.weight, 0);
  const score = clampScore(subs.reduce((sum, sub) => sum + sub.score * sub.weight, 0) / totalWeight);
  return finishCategory('food', 'Food', [score], notes, '');
}

// --- Social (style + noise + smoking-soft + drinking) ---------------------------------

const SOCIAL_ORDER = ['homebody', 'balanced', 'social'] as const;

function smokingSoftScore(mine: string, theirs: string): number | null {
  if (mine === theirs) return 100;
  const pair = [mine, theirs].sort().join('|');
  const table: Record<string, number> = {
    'never|occasional_outdoor': 72,
    'never|regular_outdoor': 55,
    'never|regular_indoor': 0, // escalated to a hard conflict by the caller
    'occasional_outdoor|regular_outdoor': 80,
    'occasional_outdoor|regular_indoor': 45,
    'regular_indoor|regular_outdoor': 50,
  };
  return table[pair] ?? null;
}

function socialScore(mine: LifestyleAnswers, theirs: LifestyleAnswers): CategoryScore {
  const subs: number[] = [];
  const notes: string[] = [];

  const mySocial = indexOf(SOCIAL_ORDER, mine.socialStyle);
  const theirSocial = indexOf(SOCIAL_ORDER, theirs.socialStyle);
  if (mySocial >= 0 && theirSocial >= 0) {
    const distance = Math.abs(mySocial - theirSocial);
    subs.push([100, 65, 30][distance] ?? 30);
    if (distance === 0) notes.push('Similar social style at home');
  }

  if (mine.noiseTolerance != null && theirs.noiseTolerance != null) {
    subs.push(scaleDistance(Math.abs(mine.noiseTolerance - theirs.noiseTolerance), 25));
  }

  if (mine.smoking && theirs.smoking) {
    const soft = smokingSoftScore(mine.smoking, theirs.smoking);
    if (soft != null && soft > 0) subs.push(soft);
  }

  if (mine.drinking && theirs.drinking) {
    if (mine.drinking === theirs.drinking) {
      subs.push(100);
    } else {
      const pair = [mine.drinking, theirs.drinking].sort().join('|');
      subs.push(pair === 'never|regularly' ? 55 : 80);
    }
  }

  return finishCategory('social', 'Social', subs, notes, 'Social preferences not shared yet');
}

// --- Guests ----------------------------------------------------------------------------

const GUESTS_ORDER = ['rarely', 'sometimes', 'weekly', 'often'] as const;

function guestsScore(mine: LifestyleAnswers, theirs: LifestyleAnswers): CategoryScore {
  const a = indexOf(GUESTS_ORDER, mine.guestsFrequency);
  const b = indexOf(GUESTS_ORDER, theirs.guestsFrequency);
  if (a < 0 || b < 0) {
    return finishCategory('guests', 'Guests', [], [], 'Guest preferences not shared yet');
  }
  const distance = Math.abs(a - b);
  const score = [100, 70, 40, 10][distance] ?? 10;
  const note =
    distance === 0
      ? 'You host guests about equally often'
      : distance >= 2
        ? 'Quite different guest habits'
        : 'Guest habits are a step apart';
  return finishCategory('guests', 'Guests', [score], [note], '');
}

// --- Assembly ----------------------------------------------------------------------------

function finishCategory(
  key: CompatibilityCategoryKey,
  label: string,
  subs: number[],
  notes: string[],
  missingNote: string,
): CategoryScore {
  const weight = CATEGORY_WEIGHTS[key];
  if (subs.length === 0) {
    return { key, label, weight, score: MISSING_CATEGORY_SCORE, missing: true, note: missingNote };
  }
  const score = clampScore(subs.reduce((sum, value) => sum + value, 0) / subs.length);
  return { key, label, weight, score, missing: false, note: notes[0] ?? '' };
}

function normalizeCity(city: string | null): string {
  return (city ?? '').trim().toLowerCase();
}

export function findHardConflicts(
  mine: CompatibilityInputs,
  theirs: CompatibilityInputs,
): HardConflict[] {
  const conflicts: HardConflict[] = [];

  const myCity = normalizeCity(mine.preferredCity);
  const theirCity = normalizeCity(theirs.preferredCity);
  if (myCity && theirCity && myCity !== theirCity) {
    conflicts.push({
      code: 'city_mismatch',
      label: `Different cities (${mine.preferredCity} vs ${theirs.preferredCity})`,
    });
  }

  const myRange = resolveRange(mine.budgetMinMonthly, mine.budgetMaxMonthly);
  const theirRange = resolveRange(theirs.budgetMinMonthly, theirs.budgetMaxMonthly);
  if (myRange && theirRange) {
    const { overlaps } = budgetRangesOverlap(myRange, theirRange);
    if (!overlaps) {
      conflicts.push({ code: 'budget_no_overlap', label: 'Monthly budgets do not overlap' });
    }
  }

  if (
    (mine.lifestyle.smoking === 'never' && theirs.lifestyle.smoking === 'regular_indoor') ||
    (theirs.lifestyle.smoking === 'never' && mine.lifestyle.smoking === 'regular_indoor')
  ) {
    conflicts.push({
      code: 'smoking_indoor_conflict',
      label: 'One of you never smokes, the other smokes indoors',
    });
  }
  if (
    (mine.lifestyle.petAllergy === true && theirs.lifestyle.hasPets === true) ||
    (theirs.lifestyle.petAllergy === true && mine.lifestyle.hasPets === true)
  ) {
    conflicts.push({
      code: 'pet_allergy_conflict',
      label: 'One of you has a pet allergy, the other has pets',
    });
  }

  return conflicts;
}

/**
 * Evaluates one pair. Hard conflicts always win over the weighted
 * score: when `eligible` is false the total is still computed for
 * transparency in tests/debug, but callers must not present the pair
 * as a match.
 */
export function evaluateCompatibility(
  mine: CompatibilityInputs,
  theirs: CompatibilityInputs,
): CompatibilityResult {
  const categories: CategoryScore[] = [
    sleepScore(mine.lifestyle, theirs.lifestyle),
    budgetScore(mine, theirs),
    cleanlinessScore(mine.lifestyle, theirs.lifestyle),
    studyWorkScore(mine.lifestyle, theirs.lifestyle),
    foodScore(mine.lifestyle, theirs.lifestyle),
    socialScore(mine.lifestyle, theirs.lifestyle),
    guestsScore(mine.lifestyle, theirs.lifestyle),
  ];

  const totalScore = clampScore(
    categories.reduce((sum, category) => sum + category.score * category.weight, 0) / 100,
  );
  const presentWeight = categories.reduce(
    (sum, category) => sum + (category.missing ? 0 : category.weight),
    0,
  );
  const completeness = presentWeight / 100;

  const hardConflicts = findHardConflicts(mine, theirs);
  const eligible = hardConflicts.length === 0;

  const reasons = [...categories]
    .filter((category) => !category.missing && category.score >= 75 && category.note)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((category) => category.note);

  return { eligible, hardConflicts, totalScore, completeness, categories, reasons };
}

export interface RankedCandidate<T> {
  candidate: T;
  result: CompatibilityResult;
}

/**
 * Ranks discovery candidates: hard-filtered pairs are excluded, the
 * rest sort by total score, then data completeness, then user id —
 * fully deterministic for identical inputs.
 */
export function rankCandidates<T extends { userId: string }>(
  mine: CompatibilityInputs,
  candidates: readonly (T & { inputs: CompatibilityInputs })[],
): RankedCandidate<T>[] {
  const ranked: RankedCandidate<T>[] = [];
  for (const candidate of candidates) {
    const result = evaluateCompatibility(mine, candidate.inputs);
    if (!result.eligible) continue;
    ranked.push({ candidate, result });
  }
  ranked.sort((a, b) => {
    if (b.result.totalScore !== a.result.totalScore) {
      return b.result.totalScore - a.result.totalScore;
    }
    if (b.result.completeness !== a.result.completeness) {
      return b.result.completeness - a.result.completeness;
    }
    return a.candidate.userId < b.candidate.userId
      ? -1
      : a.candidate.userId > b.candidate.userId
        ? 1
        : 0;
  });
  return ranked;
}

/** Share of lifestyle questions answered (for profile-completeness UI). */
export function lifestyleCompleteness(answers: LifestyleAnswers): number {
  const fields: (string | number | boolean | null)[] = [
    answers.sleepSchedule,
    answers.wakeBucket,
    answers.cleanliness,
    answers.studyWorkStyle,
    answers.foodHabit,
    answers.cookingFrequency,
    answers.smoking,
    answers.drinking,
    answers.guestsFrequency,
    answers.socialStyle,
    answers.noiseTolerance,
    answers.sharingComfort,
    answers.hasPets,
    answers.petAllergy,
    answers.occupation,
  ];
  const answered = fields.filter((value) => value != null).length;
  return answered / fields.length;
}

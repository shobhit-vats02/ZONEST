// Group compatibility + shared budget for collective housing (Phase 4).
//
// Pure and deterministic, built on the Phase 3 pairwise engine:
//  - Group compatibility aggregates ALL pairwise results between
//    members. The headline `groupScore` is the mean pairwise score,
//    penalised by 10 points per hard-conflict pair (a single city /
//    budget / smoking / pet clash between any two members makes
//    living together materially harder, so it must show up in the
//    number as well as in the conflict list).
//  - Shared budget (equal split): the amount every member can carry
//    is the LOWEST member maximum contribution; the group total is
//    that per-person amount × N members. Members who haven't stated
//    a maximum are excluded from the minimum but flagged via
//    `complete: false` so the UI never presents a partial figure as
//    the whole group's capacity.

import {
  evaluateCompatibility,
  type HardConflict,
} from '@/features/roommates/compatibility';
import type { CompatibilityInputs } from '@/features/roommates/roommateTypes';

export interface GroupMemberInputs {
  userId: string;
  inputs: CompatibilityInputs;
}

export interface ConflictPair {
  aUserId: string;
  bUserId: string;
  score: number;
  conflicts: HardConflict[];
}

export interface PairSummary {
  aUserId: string;
  bUserId: string;
  score: number;
  eligible: boolean;
}

export interface GroupCompatibilityResult {
  memberCount: number;
  pairCount: number;
  /** Mean of all pairwise weighted scores (0 when fewer than 2 members). */
  averageScore: number;
  /** averageScore minus 10 per hard-conflict pair, floored at 0. */
  groupScore: number;
  /** Pairs with at least one hard conflict. */
  conflictPairs: ConflictPair[];
  weakestPair: PairSummary | null;
  strongestPair: PairSummary | null;
  /** Mean pairwise score of each member against the others. */
  perMemberAverage: Record<string, number>;
  /** Mean engine completeness across pairs (0..1). */
  completeness: number;
  pairs: PairSummary[];
}

const HARD_CONFLICT_PENALTY = 10;

export function evaluateGroupCompatibility(
  members: readonly GroupMemberInputs[],
): GroupCompatibilityResult {
  const perMemberTotals = new Map<string, { total: number; count: number }>();
  for (const member of members) perMemberTotals.set(member.userId, { total: 0, count: 0 });

  const pairs: PairSummary[] = [];
  const conflictPairs: ConflictPair[] = [];
  let scoreSum = 0;
  let completenessSum = 0;

  for (let i = 0; i < members.length; i += 1) {
    for (let j = i + 1; j < members.length; j += 1) {
      const a = members[i] as GroupMemberInputs;
      const b = members[j] as GroupMemberInputs;
      const result = evaluateCompatibility(a.inputs, b.inputs);
      pairs.push({ aUserId: a.userId, bUserId: b.userId, score: result.totalScore, eligible: result.eligible });
      scoreSum += result.totalScore;
      completenessSum += result.completeness;
      if (!result.eligible) {
        conflictPairs.push({
          aUserId: a.userId,
          bUserId: b.userId,
          score: result.totalScore,
          conflicts: result.hardConflicts,
        });
      }
      const aStats = perMemberTotals.get(a.userId) as { total: number; count: number };
      const bStats = perMemberTotals.get(b.userId) as { total: number; count: number };
      aStats.total += result.totalScore;
      aStats.count += 1;
      bStats.total += result.totalScore;
      bStats.count += 1;
    }
  }

  const pairCount = pairs.length;
  const averageScore = pairCount === 0 ? 0 : Math.round(scoreSum / pairCount);
  const groupScore = Math.max(0, averageScore - HARD_CONFLICT_PENALTY * conflictPairs.length);

  const sortedByScore = [...pairs].sort((x, y) => x.score - y.score);
  const weakestPair = sortedByScore[0] ?? null;
  const strongestPair = sortedByScore[sortedByScore.length - 1] ?? null;

  const perMemberAverage: Record<string, number> = {};
  for (const [userId, stats] of perMemberTotals) {
    perMemberAverage[userId] = stats.count === 0 ? 0 : Math.round(stats.total / stats.count);
  }

  return {
    memberCount: members.length,
    pairCount,
    averageScore,
    groupScore,
    conflictPairs,
    weakestPair,
    strongestPair,
    perMemberAverage,
    completeness: pairCount === 0 ? 0 : completenessSum / pairCount,
    pairs,
  };
}

// --- Shared budget ----------------------------------------------------------------

export interface SharedBudget {
  memberCount: number;
  /** Lowest stated maximum across members; null when nobody stated one. */
  perPersonBudget: number | null;
  /** perPersonBudget × memberCount; null when perPersonBudget is null. */
  totalBudget: number | null;
  /** True when every member stated a maximum. */
  complete: boolean;
  /** Members whose stated maximum equals (or is below) the per-person figure. */
  limitingContributorIds: string[];
}

/**
 * Equal-split group budget: everyone pays the same share, so the
 * group's per-person ceiling is the lowest individual maximum, and
 * the total the group can carry is that × N.
 */
export function computeSharedBudget(
  members: readonly { userId: string; budgetMaxMonthly: number | null }[],
): SharedBudget {
  const stated = members.filter(
    (member): member is { userId: string; budgetMaxMonthly: number } =>
      member.budgetMaxMonthly != null,
  );
  const perPersonBudget =
    stated.length === 0 ? null : Math.min(...stated.map((member) => member.budgetMaxMonthly));
  return {
    memberCount: members.length,
    perPersonBudget,
    totalBudget: perPersonBudget == null ? null : perPersonBudget * members.length,
    complete: members.length > 0 && stated.length === members.length,
    limitingContributorIds:
      perPersonBudget == null
        ? []
        : stated.filter((member) => member.budgetMaxMonthly === perPersonBudget).map((m) => m.userId),
  };
}

export interface PropertyBudgetFit {
  fits: boolean;
  /** Monthly rent total split equally across members. */
  perPersonShare: number | null;
  /** How far above the shared total the property sits (0 when it fits/unknown). */
  overBy: number;
}

/** Checks a property's known monthly total against the shared group budget. */
export function evaluatePropertyBudgetFit(
  propertyMonthlyTotal: number,
  shared: SharedBudget,
): PropertyBudgetFit {
  const perPersonShare =
    shared.memberCount > 0 ? Math.round(propertyMonthlyTotal / shared.memberCount) : null;
  if (shared.totalBudget == null) {
    return { fits: false, perPersonShare, overBy: 0 };
  }
  const fits = propertyMonthlyTotal <= shared.totalBudget;
  return {
    fits,
    perPersonShare,
    overBy: fits ? 0 : propertyMonthlyTotal - shared.totalBudget,
  };
}

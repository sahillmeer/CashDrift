/**
 * CashDrift — Pure Savings Goals & Contributions Engine
 *
 * Integer-paise arithmetic only. Zero DOM/React/IndexedDB dependencies.
 *
 * Financial accounting rules:
 * - Goal contributions are NOT ordinary expenses (never pollute variable spend).
 * - Safe-to-Spend reserves `max(profile.savingsAllocationPaise, cycleContributionsPaise)`
 *   so planned monthly savings and actual goal contributions are never double-counted.
 * - Legacy goals (v1–v5 without `contributions[]`) migrate safely by treating their
 *   existing `savedPaise` as `openingSavedPaise`, leaving current-cycle Safe-to-Spend
 *   untouched by historical pre-existing savings.
 */

import type { GoalContribution, GoalRecord } from './models.ts';
import { asPaise, percentInt, subtractPaise, sumPaise, type Paise } from './money.ts';

export interface GoalStats {
  openingSavedPaise: Paise;
  contributedTotalPaise: Paise;
  savedPaise: Paise;
  remainingPaise: Paise;
  excessPaise: Paise;
  /** Unclamped integer percentage (can exceed 100 when over target) */
  percentRaw: number;
  /** Visual bar/ring percentage clamped 0..100 */
  percentClamped: number;
  isComplete: boolean;
  contributionCount: number;
}

export function sortContributions(list: readonly GoalContribution[]): GoalContribution[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });
}

/**
 * Safely migrate/normalize a legacy GoalRecord without altering historical balances.
 */
export function normalizeGoal(raw: GoalRecord): GoalRecord {
  const contributions = Array.isArray(raw.contributions)
    ? sortContributions(
        raw.contributions.map((c) => ({
          ...c,
          amountPaise: asPaise(c.amountPaise),
        }))
      )
    : [];

  const openingSavedPaise =
    typeof raw.openingSavedPaise === 'number' && Number.isSafeInteger(raw.openingSavedPaise) && raw.openingSavedPaise >= 0
      ? asPaise(raw.openingSavedPaise)
      : contributions.length === 0
        ? asPaise(Math.max(0, raw.savedPaise))
        : asPaise(0);

  const contributedPaise = sumPaise(contributions.map((c) => c.amountPaise));
  const savedPaise = asPaise(openingSavedPaise + contributedPaise);
  const completedAt =
    savedPaise >= raw.targetPaise
      ? (raw.completedAt ?? raw.updatedAt ?? Date.now())
      : null;

  return {
    ...raw,
    openingSavedPaise,
    savedPaise,
    contributions,
    completedAt,
  };
}

export function computeGoalStats(goal: GoalRecord): GoalStats {
  const norm = normalizeGoal(goal);
  const contributions = norm.contributions ?? [];
  const openingSavedPaise = norm.openingSavedPaise ?? asPaise(0);
  const contributedTotalPaise = sumPaise(contributions.map((c) => c.amountPaise));
  const savedPaise = asPaise(openingSavedPaise + contributedTotalPaise);
  const diff = subtractPaise(norm.targetPaise, savedPaise);
  const remainingPaise = diff > 0 ? asPaise(diff) : asPaise(0);
  const excessPaise = diff < 0 ? asPaise(-diff) : asPaise(0);
  const percentRaw =
    norm.targetPaise > 0 ? Math.round((savedPaise * 100) / norm.targetPaise) : 0;
  const percentClamped = percentInt(savedPaise, norm.targetPaise);

  return {
    openingSavedPaise,
    contributedTotalPaise,
    savedPaise,
    remainingPaise,
    excessPaise,
    percentRaw,
    percentClamped,
    isComplete: norm.targetPaise > 0 && savedPaise >= norm.targetPaise,
    contributionCount: contributions.length,
  };
}

export function addGoalContribution(
  goal: GoalRecord,
  contribution: GoalContribution,
  now = Date.now()
): GoalRecord {
  const norm = normalizeGoal(goal);
  const nextList = sortContributions([
    { ...contribution, note: contribution.note?.trim() || undefined },
    ...(norm.contributions ?? []),
  ]);
  const opening = norm.openingSavedPaise ?? asPaise(0);
  const savedPaise = asPaise(opening + sumPaise(nextList.map((c) => c.amountPaise)));
  const isComplete = norm.targetPaise > 0 && savedPaise >= norm.targetPaise;

  return {
    ...norm,
    openingSavedPaise: opening,
    contributions: nextList,
    savedPaise,
    completedAt: isComplete ? (norm.completedAt ?? now) : null,
    updatedAt: now,
  };
}

export function updateGoalContribution(
  goal: GoalRecord,
  contributionId: string,
  patch: { amountPaise: Paise; date: string; note?: string },
  now = Date.now()
): GoalRecord {
  const norm = normalizeGoal(goal);
  const nextList = sortContributions(
    (norm.contributions ?? []).map((c) =>
      c.id === contributionId
        ? {
            ...c,
            amountPaise: patch.amountPaise,
            date: patch.date,
            note: patch.note?.trim() || undefined,
            updatedAt: now,
          }
        : c
    )
  );
  const opening = norm.openingSavedPaise ?? asPaise(0);
  const savedPaise = asPaise(opening + sumPaise(nextList.map((c) => c.amountPaise)));
  const isComplete = norm.targetPaise > 0 && savedPaise >= norm.targetPaise;

  return {
    ...norm,
    openingSavedPaise: opening,
    contributions: nextList,
    savedPaise,
    completedAt: isComplete ? (norm.completedAt ?? now) : null,
    updatedAt: now,
  };
}

export function removeGoalContribution(
  goal: GoalRecord,
  contributionId: string,
  now = Date.now()
): GoalRecord {
  const norm = normalizeGoal(goal);
  const nextList = (norm.contributions ?? []).filter((c) => c.id !== contributionId);
  const opening = norm.openingSavedPaise ?? asPaise(0);
  const savedPaise = asPaise(opening + sumPaise(nextList.map((c) => c.amountPaise)));
  const isComplete = norm.targetPaise > 0 && savedPaise >= norm.targetPaise;

  return {
    ...norm,
    openingSavedPaise: opening,
    contributions: nextList,
    savedPaise,
    completedAt: isComplete ? (norm.completedAt ?? now) : null,
    updatedAt: now,
  };
}

/**
 * Sum all goal contributions dated inside `[startDate, endDate]` across all goals.
 * Used by Safe-to-Spend so `max(profile.savingsAllocationPaise, cycleContributionsPaise)`
 * never double-counts planned savings while protecting any extra saved amount.
 */
export function sumContributionsInRange(
  goals: readonly GoalRecord[],
  startDate: string,
  endDate: string
): Paise {
  const values: Paise[] = [];
  for (const goal of goals) {
    const contributions = goal.contributions ?? [];
    for (const c of contributions) {
      if (c.date >= startDate && c.date <= endDate) {
        values.push(c.amountPaise);
      }
    }
  }
  return sumPaise(values);
}

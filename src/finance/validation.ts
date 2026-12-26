/**
 * CashDrift — Pure Budget Profile & Financial Validation
 * Shared identically by Onboarding and You → Profile Editor.
 */

import type { TimeCostMode } from './models.ts';
import { asPaise, formatPaise, parseRupeeInputToPaise, type Paise } from './money.ts';

export interface ProfileFormValues {
  mode: TimeCostMode;
  budgetInput: string;
  hoursInput: string;
  fixedInput: string;
  savingsInput: string;
  monthStartDay: number;
}

export interface ProfileValidationErrors {
  budget?: string;
  hours?: string;
  fixed?: string;
  savings?: string;
  monthStartDay?: string;
  allocation?: string;
}

export interface ValidatedProfileNumbers {
  monthlyBudgetPaise: Paise;
  monthlyWorkingHours: number;
  fixedCommitmentsPaise: Paise;
  savingsAllocationPaise: Paise;
  monthStartDay: number;
  flexibleBudgetPaise: Paise;
}

export function validateBudgetProfileInput(values: ProfileFormValues): {
  valid: boolean;
  errors: ProfileValidationErrors;
  parsed?: ValidatedProfileNumbers;
} {
  const errors: ProfileValidationErrors = {};

  const budgetRaw = values.budgetInput.trim();
  const monthlyBudgetPaise = parseRupeeInputToPaise(budgetRaw);
  if (budgetRaw.startsWith('-')) {
    errors.budget = 'Budget cannot be negative.';
  } else if (!monthlyBudgetPaise || monthlyBudgetPaise <= 0) {
    errors.budget =
      values.mode === 'income'
        ? 'Enter a positive monthly income (up to 2 decimals).'
        : 'Enter a positive monthly allowance (up to 2 decimals).';
  }

  let monthlyWorkingHours = 160;
  if (values.mode === 'income') {
    const hrsRaw = values.hoursInput.trim();
    if (!/^\d+$/.test(hrsRaw)) {
      errors.hours = 'Working hours must be a whole number greater than 0.';
    } else {
      const parsedHrs = Number.parseInt(hrsRaw, 10);
      if (!Number.isSafeInteger(parsedHrs) || parsedHrs <= 0) {
        errors.hours = 'Working hours must be greater than 0.';
      } else if (parsedHrs > 744) {
        errors.hours = 'Enter realistic monthly hours (744 max).';
      } else {
        monthlyWorkingHours = parsedHrs;
      }
    }
  }

  const fixedRaw = values.fixedInput.trim();
  let fixedCommitmentsPaise = asPaise(0);
  if (fixedRaw !== '') {
    if (fixedRaw.startsWith('-')) {
      errors.fixed = 'Fixed commitments cannot be negative.';
    } else {
      const parsedFixed = parseRupeeInputToPaise(fixedRaw);
      if (parsedFixed === null) {
        errors.fixed = 'Enter a valid non-negative amount (up to 2 decimals).';
      } else {
        fixedCommitmentsPaise = parsedFixed;
      }
    }
  }

  const savingsRaw = values.savingsInput.trim();
  let savingsAllocationPaise = asPaise(0);
  if (savingsRaw !== '') {
    if (savingsRaw.startsWith('-')) {
      errors.savings = 'Savings allocation cannot be negative.';
    } else {
      const parsedSavings = parseRupeeInputToPaise(savingsRaw);
      if (parsedSavings === null) {
        errors.savings = 'Enter a valid non-negative amount (up to 2 decimals).';
      } else {
        savingsAllocationPaise = parsedSavings;
      }
    }
  }

  const startDay = Math.trunc(values.monthStartDay);
  if (!Number.isInteger(startDay) || startDay < 1 || startDay > 28) {
    errors.monthStartDay = 'Choose a month start day between 1 and 28.';
  }

  if (
    monthlyBudgetPaise &&
    !errors.fixed &&
    !errors.savings &&
    fixedCommitmentsPaise + savingsAllocationPaise > monthlyBudgetPaise
  ) {
    const totalCommitted = asPaise(fixedCommitmentsPaise + savingsAllocationPaise);
    errors.allocation = `Fixed commitments and savings (${formatPaise(totalCommitted, { showSymbol: true })}) exceed your ${formatPaise(monthlyBudgetPaise, { showSymbol: true })} ${values.mode === 'income' ? 'income' : 'allowance'}.`;
  }

  const hasErrors = Object.keys(errors).length > 0;
  if (hasErrors || !monthlyBudgetPaise) {
    return { valid: false, errors };
  }

  const flexibleBudgetPaise = asPaise(
    monthlyBudgetPaise - fixedCommitmentsPaise - savingsAllocationPaise
  );

  return {
    valid: true,
    errors: {},
    parsed: {
      monthlyBudgetPaise,
      monthlyWorkingHours,
      fixedCommitmentsPaise,
      savingsAllocationPaise,
      monthStartDay: startDay,
      flexibleBudgetPaise,
    },
  };
}

/**
 * Pure existing-user migration decision.
 * Existing users with stored transactions, goals, or a previously seeded profile
 * must NOT be forced back through first-launch onboarding.
 */
export function shouldShowOnboarding(params: {
  onboardingCompleteFlag: boolean;
  hasExistingProfile: boolean;
  legacySeededFlag: boolean;
  transactionCount: number;
  goalCount: number;
}): boolean {
  if (params.onboardingCompleteFlag) return false;
  if (
    params.transactionCount > 0 ||
    params.goalCount > 0 ||
    (params.hasExistingProfile && params.legacySeededFlag)
  ) {
    return false;
  }
  return true;
}

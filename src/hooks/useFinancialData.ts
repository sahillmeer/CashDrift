import { useCallback, useEffect, useRef, useState } from "react";
import {
  Car,
  House,
  IndianRupee,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { GOAL_ICON_IDS, GOAL_ICON_OPTIONS, type ActivityTransaction, type GoalItem } from "../data/mock";
import { repositories } from "../db/repositories";
import { todayISO, type ContributionRecord, type GoalRecord, type RecordSource, type TransactionRecord } from "../db/models";
import type { CategoryKey } from "../theme/themes";

/* ── Icon resolution (DB stores ids, UI maps to components) ─────────── */
const CATEGORY_ICONS: Record<CategoryKey, LucideIcon> = {
  food: UtensilsCrossed,
  shopping: ShoppingBag,
  transport: Car,
  home: House,
  leisure: Sparkles,
  income: IndianRupee,
};

export function iconForGoal(iconId: string): LucideIcon {
  const idx = (GOAL_ICON_IDS as readonly string[]).indexOf(iconId);
  return GOAL_ICON_OPTIONS[idx >= 0 ? idx : GOAL_ICON_OPTIONS.length - 1].icon;
}

export function goalIconIdFor(icon: LucideIcon): string {
  const idx = GOAL_ICON_OPTIONS.findIndex((o) => o.icon === icon);
  return idx >= 0 ? GOAL_ICON_IDS[idx] : "piggy-bank";
}

export function transactionToView(record: TransactionRecord): ActivityTransaction {
  const rupees = record.amountPaise / 100;
  return {
    id: record.id,
    name: record.name,
    categoryKey: record.categoryId,
    icon: CATEGORY_ICONS[record.categoryId],
    amount: record.type === "income" ? rupees : -rupees,
    dateISO: record.dateISO,
    time: record.timeHHMM,
    recurring: record.recurring,
    note: record.note,
  };
}

function goalToView(
  goal: GoalRecord,
  contributions: ContributionRecord[],
): GoalItem {
  return {
    id: goal.id,
    name: goal.name,
    icon: iconForGoal(goal.iconId),
    colorKey: goal.colorKey,
    viz: goal.viz,
    targetAmount: goal.targetPaise / 100,
    targetDate: goal.targetDate,
    contributions: contributions.map((c) => ({
      id: c.id,
      amount: c.amountPaise / 100,
      dateISO: c.dateISO,
      note: c.note,
    })),
  };
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong while saving. Your existing records are unchanged.";
}

/* ── Transactions hook ──────────────────────────────────────────────── */
export function useTransactions(source: RecordSource, enabled: boolean) {
  const [items, setItems] = useState<ActivityTransaction[]>([]);
  const [records, setRecords] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Monotonic request token: a slow load for a previous source can never
  // overwrite fresher state after a source switch.
  const requestToken = useRef(0);

  const reload = useCallback(async () => {
    const token = ++requestToken.current;
    if (!enabled) {
      setLoading(true);
      return;
    }
    setLoading(true);
    try {
      const rows = await repositories.transactions.listBySource(source);
      if (requestToken.current !== token) return;
      setRecords(rows);
      setItems(rows.map(transactionToView));
      setError(null);
    } catch (err) {
      if (requestToken.current !== token) return;
      setError(errorMessage(err));
    } finally {
      if (requestToken.current === token) setLoading(false);
    }
  }, [source, enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // A backup restore replaces personal records underneath mounted screens.
  useEffect(() => {
    const onRestored = () => void reload();
    window.addEventListener("cashdrift:data-restored", onRestored);
    return () => window.removeEventListener("cashdrift:data-restored", onRestored);
  }, [reload]);

  const updateTransaction = useCallback(
    async (view: ActivityTransaction) => {
      try {
        const amountPaise = Math.round(Math.abs(view.amount) * 100);
        const record = await repositories.transactions.update(view.id, {
          name: view.name,
          note: view.note,
          categoryId: view.categoryKey,
          type: view.amount >= 0 ? "income" : "expense",
          amountPaise,
        });
        setItems((prev) => prev.map((t) => (t.id === record.id ? transactionToView(record) : t)));
        setRecords((prev) => prev.map((r) => (r.id === record.id ? record : r)));
        setError(null);
      } catch (err) {
        setError(errorMessage(err));
        throw err;
      }
    },
    [],
  );

  const removeTransaction = useCallback(async (id: string) => {
    try {
      await repositories.transactions.remove(id);
      setItems((prev) => prev.filter((t) => t.id !== id));
      setRecords((prev) => prev.filter((r) => r.id !== id));
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
      throw err;
    }
  }, []);

  const createTransaction = useCallback(
    async (input: {
      name: string;
      amount: number; // signed rupees
      categoryKey: CategoryKey;
      dateISO: string;
      time?: string;
      recurring?: boolean;
      note?: string;
    }) => {
      try {
        const record = await repositories.transactions.add({
          amountPaise: Math.round(Math.abs(input.amount) * 100),
          type: input.amount >= 0 ? "income" : "expense",
          categoryId: input.categoryKey,
          name: input.name,
          note: input.note ?? "",
          dateISO: input.dateISO,
          timeHHMM: input.time ?? "12:00",
          recurring: input.recurring ?? false,
          source,
        });
        setItems((prev) =>
          [transactionToView(record), ...prev].sort((a, b) =>
            a.dateISO === b.dateISO ? b.time.localeCompare(a.time) : b.dateISO.localeCompare(a.dateISO),
          ),
        );
        setRecords((prev) => [record, ...prev]);
        setError(null);
        return record;
      } catch (err) {
        setError(errorMessage(err));
        throw err;
      }
    },
    [source],
  );

  return { items, records, loading, error, reload, updateTransaction, removeTransaction, createTransaction };
}

/* ── Goals hook ─────────────────────────────────────────────────────── */
export interface GoalDraft {
  name: string;
  targetAmount: number; // rupees
  iconId: string;
  colorKey: CategoryKey;
  viz: GoalItem["viz"];
  targetDate?: string;
}

export function useGoals(source: RecordSource, enabled: boolean) {
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const requestToken = useRef(0);

  const reload = useCallback(async () => {
    const token = ++requestToken.current;
    if (!enabled) {
      setLoading(true);
      return;
    }
    setLoading(true);
    try {
      const goalRecords = await repositories.goals.listBySource(source);
      const withContribs = await Promise.all(
        goalRecords.map(async (g) => goalToView(g, await repositories.goals.listContributions(g.id))),
      );
      if (!mounted.current || requestToken.current !== token) return;
      setGoals(withContribs);
      setError(null);
    } catch (err) {
      if (!mounted.current || requestToken.current !== token) return;
      setError(errorMessage(err));
    } finally {
      if (mounted.current && requestToken.current === token) setLoading(false);
    }
  }, [source, enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const onRestored = () => void reload();
    window.addEventListener("cashdrift:data-restored", onRestored);
    return () => window.removeEventListener("cashdrift:data-restored", onRestored);
  }, [reload]);

  const mutate = useCallback(
    async (fn: () => Promise<unknown>) => {
      try {
        await fn();
        await reload();
      } catch (err) {
        setError(errorMessage(err));
        throw err;
      }
    },
    [reload],
  );

  const createGoal = useCallback(
    async (draft: GoalDraft) => {
      await mutate(() =>
        repositories.goals.create({
          name: draft.name,
          iconId: draft.iconId,
          colorKey: draft.colorKey,
          viz: draft.viz,
          targetPaise: Math.round(draft.targetAmount * 100),
          targetDate: draft.targetDate,
          source,
        }),
      );
    },
    [mutate, source],
  );

  const updateGoal = useCallback(
    async (id: string, draft: GoalDraft) => {
      await mutate(() =>
        repositories.goals.update(id, {
          name: draft.name,
          iconId: draft.iconId,
          colorKey: draft.colorKey,
          viz: draft.viz,
          targetPaise: Math.round(draft.targetAmount * 100),
          targetDate: draft.targetDate,
        }),
      );
    },
    [mutate],
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      await mutate(() => repositories.goals.removeCascade(id));
    },
    [mutate],
  );

  const addContribution = useCallback(
    async (goalId: string, amountRupees: number, note: string) => {
      await mutate(() =>
        repositories.goals.addContribution(goalId, {
          amountPaise: Math.round(amountRupees * 100),
          dateISO: todayISO(),
          note,
        }),
      );
    },
    [mutate],
  );

  const updateContribution = useCallback(
    async (id: string, amountRupees: number, note: string) => {
      await mutate(() =>
        repositories.goals.updateContribution(id, {
          amountPaise: Math.round(amountRupees * 100),
          note,
        }),
      );
    },
    [mutate],
  );

  const deleteContribution = useCallback(
    async (id: string) => {
      await mutate(() => repositories.goals.deleteContribution(id));
    },
    [mutate],
  );

  const markComplete = useCallback(
    async (goalId: string) => {
      const goal = goals.find((g) => g.id === goalId);
      if (!goal) return;
      const saved = goal.contributions.reduce((s, c) => s + c.amount, 0);
      const remaining = goal.targetAmount - saved;
      if (remaining <= 0) return;
      await mutate(() =>
        repositories.goals.addContribution(goalId, {
          amountPaise: Math.round(remaining * 100),
          dateISO: todayISO(),
          note: "Goal marked complete",
        }),
      );
    },
    [goals, mutate],
  );

  return {
    goals,
    loading,
    error,
    reload,
    createGoal,
    updateGoal,
    deleteGoal,
    addContribution,
    updateContribution,
    deleteContribution,
    markComplete,
  };
}

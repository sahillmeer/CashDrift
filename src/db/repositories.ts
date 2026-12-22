import { idbAtomic, idbGet, idbGetAll, idbIndexGetAll, type AtomicOp } from "./idb";
import {
  assertAmountPaise,
  assertDateISO,
  newId,
  nowISO,
  type ContributionRecord,
  type GoalRecord,
  type RecordSource,
  type TransactionRecord,
} from "./models";
import { STORES, type StoreName } from "./schema";

/* ── Storage adapter contract ─────────────────────────────────────────
   Repositories depend only on this interface, so unit tests can run
   against InMemoryAdapter while production uses native IndexedDB. */
export interface StorageAdapter {
  getAll<T>(store: StoreName): Promise<T[]>;
  get<T>(store: StoreName, id: string): Promise<T | undefined>;
  put(store: StoreName, value: unknown): Promise<void>;
  delete(store: StoreName, id: string): Promise<void>;
  indexGetAll<T>(store: StoreName, indexName: string, key: IDBValidKey): Promise<T[]>;
  /** Execute all ops atomically: every op applies, or none do. */
  atomic(ops: AtomicOp[]): Promise<void>;
}

export class IdbAdapter implements StorageAdapter {
  getAll<T>(store: StoreName): Promise<T[]> {
    return idbGetAll<T>(store);
  }
  get<T>(store: StoreName, id: string): Promise<T | undefined> {
    return idbGet<T>(store, id);
  }
  async put(store: StoreName, value: unknown): Promise<void> {
    await idbAtomic([{ type: "put", store, value }]);
  }
  async delete(store: StoreName, id: string): Promise<void> {
    await idbAtomic([{ type: "delete", store, id }]);
  }
  indexGetAll<T>(store: StoreName, indexName: string, key: IDBValidKey): Promise<T[]> {
    return idbIndexGetAll<T>(store, indexName, key);
  }
  atomic(ops: AtomicOp[]): Promise<void> {
    return idbAtomic(ops);
  }
}

/** In-memory adapter for tests; clones in/out like real IDB structured cloning. */
export class InMemoryAdapter implements StorageAdapter {
  private stores = new Map<StoreName, Map<string, unknown>>(
    (Object.keys(STORES) as StoreName[]).map((name) => [name, new Map()]),
  );

  private clone<V>(value: V): V {
    return value === undefined ? value : structuredClone(value);
  }

  private storeMap(store: StoreName): Map<string, unknown> {
    const map = this.stores.get(store);
    if (!map) throw new Error(`Unknown store ${store}`);
    return map;
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    return [...this.storeMap(store).values()].map((v) => this.clone(v) as T);
  }

  async get<T>(store: StoreName, id: string): Promise<T | undefined> {
    const value = this.storeMap(store).get(id);
    return value === undefined ? undefined : this.clone(value) as T;
  }

  async put(store: StoreName, value: unknown): Promise<void> {
    await this.atomic([{ type: "put", store, value }]);
  }

  async delete(store: StoreName, id: string): Promise<void> {
    await this.atomic([{ type: "delete", store, id }]);
  }

  async indexGetAll<T>(store: StoreName, indexName: string, key: IDBValidKey): Promise<T[]> {
    const def = STORES[store].indexes[indexName];
    if (!def) throw new Error(`Unknown index ${store}.${indexName}`);
    const wanted = Array.isArray(key) ? key : [key];
    const out: T[] = [];
    for (const record of this.storeMap(store).values()) {
      const rec = record as Record<string, unknown>;
      const actual = def.map((field) => rec[field]);
      if (actual.length === wanted.length && actual.every((v, i) => v === wanted[i])) {
        out.push(this.clone(record) as T);
      }
    }
    return out;
  }

  async atomic(ops: AtomicOp[]): Promise<void> {
    // Validate everything against cloned maps first; only swap on success,
    // so a failing op leaves the store untouched (atomicity).
    const next = new Map<StoreName, Map<string, unknown>>();
    for (const [name, map] of this.stores) next.set(name, new Map(map));
    for (const op of ops) {
      const map = next.get(op.store);
      if (!map) throw new Error(`Unknown store ${op.store}`);
      if (op.type === "put") {
        const value = op.value as { id?: unknown };
        if (typeof value !== "object" || value === null || typeof value.id !== "string") {
          throw new Error(`put into ${op.store} requires a record with a string id`);
        }
        map.set(value.id, this.clone(value));
      } else if (op.type === "delete") {
        if (typeof op.id !== "string") throw new Error("delete requires a string id");
        map.delete(op.id);
      } else {
        map.clear();
      }
    }
    this.stores = next;
  }
}

/* ── Shared validation ──────────────────────────────────────────────── */
function assertSource(source: RecordSource): void {
  if (source !== "personal" && source !== "sample") {
    throw new Error(`Invalid record source "${String(source)}"`);
  }
}

function assertTransaction(tx: TransactionRecord): void {
  assertAmountPaise(tx.amountPaise);
  assertDateISO(tx.dateISO);
  assertSource(tx.source);
  if (tx.type !== "income" && tx.type !== "expense") throw new Error(`Invalid transaction type "${tx.type}"`);
  if (!tx.name.trim()) throw new Error("Transaction name must not be empty");
}

function compareTxDesc(a: TransactionRecord, b: TransactionRecord): number {
  if (a.dateISO !== b.dateISO) return b.dateISO.localeCompare(a.dateISO);
  return (b.timeHHMM ?? "").localeCompare(a.timeHHMM ?? "");
}

/* ── Transactions ───────────────────────────────────────────────────── */
export type NewTransaction = Omit<TransactionRecord, "id" | "createdAt" | "updatedAt"> & { id?: string };

export class TransactionsRepository {
  constructor(private adapter: StorageAdapter) {}

  async listBySource(source: RecordSource): Promise<TransactionRecord[]> {
    assertSource(source);
    const rows = await this.adapter.indexGetAll<TransactionRecord>("transactions", "bySource", source);
    return rows.sort(compareTxDesc);
  }

  async listRecent(source: RecordSource, limitCount: number): Promise<TransactionRecord[]> {
    const rows = await this.listBySource(source);
    return rows.slice(0, limitCount);
  }

  async get(id: string): Promise<TransactionRecord | undefined> {
    return this.adapter.get<TransactionRecord>("transactions", id);
  }

  async add(input: NewTransaction): Promise<TransactionRecord> {
    const now = nowISO();
    const record: TransactionRecord = {
      ...input,
      id: input.id ?? newId("tx"),
      createdAt: now,
      updatedAt: now,
    };
    assertTransaction(record);
    await this.adapter.put("transactions", record);
    return structuredClone(record);
  }

  async update(id: string, patch: Partial<Omit<TransactionRecord, "id" | "createdAt">>): Promise<TransactionRecord> {
    const existing = await this.get(id);
    if (!existing) throw new Error(`Transaction ${id} not found`);
    const next: TransactionRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      // Source is immutable after creation: personal <-> sample can never flip via update.
      source: existing.source,
      createdAt: existing.createdAt,
      updatedAt: nowISO(),
    };
    assertTransaction(next);
    await this.adapter.put("transactions", next);
    return structuredClone(next);
  }

  async remove(id: string): Promise<void> {
    await this.adapter.delete("transactions", id);
  }

  /** Deletes ONLY the given source's rows (sample reset / restore). */
  async clearSource(source: RecordSource): Promise<void> {
    assertSource(source);
    const rows = await this.adapter.indexGetAll<TransactionRecord>("transactions", "bySource", source);
    await this.adapter.atomic(rows.map((r) => ({ type: "delete" as const, store: "transactions" as const, id: r.id })));
  }

  /** Atomically replaces one source's rows (used by seeding and restore). */
  async replaceSource(source: RecordSource, records: TransactionRecord[]): Promise<void> {
    assertSource(source);
    for (const r of records) {
      assertTransaction(r);
      if (r.source !== source) throw new Error("replaceSource records must all carry the target source");
    }
    const existing = await this.adapter.indexGetAll<TransactionRecord>("transactions", "bySource", source);
    await this.adapter.atomic([
      ...existing.map((r) => ({ type: "delete" as const, store: "transactions" as const, id: r.id })),
      ...records.map((r) => ({ type: "put" as const, store: "transactions" as const, value: r })),
    ]);
  }
}

/* ── Goals + contributions ──────────────────────────────────────────── */
export type NewGoal = Omit<GoalRecord, "id" | "createdAt" | "updatedAt"> & { id?: string };
export type NewContribution = Omit<ContributionRecord, "id" | "createdAt" | "updatedAt"> & { id?: string };

function assertGoal(goal: GoalRecord): void {
  assertAmountPaise(goal.targetPaise);
  assertSource(goal.source);
  if (!goal.name.trim()) throw new Error("Goal name must not be empty");
  if (goal.targetDate) assertDateISO(goal.targetDate);
}

function assertContribution(c: ContributionRecord): void {
  assertAmountPaise(c.amountPaise);
  assertDateISO(c.dateISO);
  assertSource(c.source);
}

export class GoalsRepository {
  constructor(private adapter: StorageAdapter) {}

  async listBySource(source: RecordSource): Promise<GoalRecord[]> {
    assertSource(source);
    return this.adapter.indexGetAll<GoalRecord>("goals", "bySource", source);
  }

  async get(id: string): Promise<GoalRecord | undefined> {
    return this.adapter.get<GoalRecord>("goals", id);
  }

  async create(input: NewGoal): Promise<GoalRecord> {
    const now = nowISO();
    const record: GoalRecord = {
      ...input,
      id: input.id ?? newId("goal"),
      createdAt: now,
      updatedAt: now,
    };
    assertGoal(record);
    await this.adapter.put("goals", record);
    return structuredClone(record);
  }

  async update(id: string, patch: Partial<Omit<GoalRecord, "id" | "createdAt">>): Promise<GoalRecord> {
    const existing = await this.get(id);
    if (!existing) throw new Error(`Goal ${id} not found`);
    const next: GoalRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      source: existing.source,
      createdAt: existing.createdAt,
      updatedAt: nowISO(),
    };
    assertGoal(next);
    await this.adapter.put("goals", next);
    return structuredClone(next);
  }

  /** Deletes the goal and all its contributions in ONE transaction. */
  async removeCascade(id: string): Promise<void> {
    const contributions = await this.adapter.indexGetAll<ContributionRecord>("contributions", "byGoal", id);
    await this.adapter.atomic([
      { type: "delete", store: "goals", id },
      ...contributions.map((c) => ({ type: "delete" as const, store: "contributions" as const, id: c.id })),
    ]);
  }

  async listContributions(goalId: string): Promise<ContributionRecord[]> {
    const rows = await this.adapter.indexGetAll<ContributionRecord>("contributions", "byGoal", goalId);
    return rows.sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  }

  /**
   * Adds a contribution. Its source is forced to the goal's source so
   * sample goals can never gain personal contributions (and vice versa).
   */
  async addContribution(goalId: string, input: Omit<NewContribution, "goalId" | "source">): Promise<ContributionRecord> {
    const goal = await this.get(goalId);
    if (!goal) throw new Error(`Goal ${goalId} not found`);
    const now = nowISO();
    const record: ContributionRecord = {
      ...input,
      id: input.id ?? newId("contrib"),
      goalId,
      source: goal.source,
      createdAt: now,
      updatedAt: now,
    };
    assertContribution(record);
    await this.adapter.put("contributions", record);
    return structuredClone(record);
  }

  async updateContribution(
    id: string,
    patch: Partial<Omit<ContributionRecord, "id" | "goalId" | "source" | "createdAt">>,
  ): Promise<ContributionRecord> {
    const existing = await this.adapter.get<ContributionRecord>("contributions", id);
    if (!existing) throw new Error(`Contribution ${id} not found`);
    const next: ContributionRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      goalId: existing.goalId,
      source: existing.source,
      createdAt: existing.createdAt,
      updatedAt: nowISO(),
    };
    assertContribution(next);
    await this.adapter.put("contributions", next);
    return structuredClone(next);
  }

  async deleteContribution(id: string): Promise<void> {
    await this.adapter.delete("contributions", id);
  }

  /** Deletes only the given source's goals and their contributions, atomically. */
  async clearSource(source: RecordSource): Promise<void> {
    assertSource(source);
    const goals = await this.adapter.indexGetAll<GoalRecord>("goals", "bySource", source);
    const contributions = await this.adapter.indexGetAll<ContributionRecord>("contributions", "bySource", source);
    await this.adapter.atomic([
      ...goals.map((g) => ({ type: "delete" as const, store: "goals" as const, id: g.id })),
      ...contributions.map((c) => ({ type: "delete" as const, store: "contributions" as const, id: c.id })),
    ]);
  }

  /** Atomically replaces one source's goals + contributions (seeding/restore). */
  async replaceSource(
    source: RecordSource,
    goals: GoalRecord[],
    contributions: ContributionRecord[],
  ): Promise<void> {
    assertSource(source);
    const goalIds = new Set<string>();
    for (const g of goals) {
      assertGoal(g);
      if (g.source !== source) throw new Error("replaceSource goals must all carry the target source");
      goalIds.add(g.id);
    }
    for (const c of contributions) {
      assertContribution(c);
      if (c.source !== source) throw new Error("replaceSource contributions must all carry the target source");
      if (!goalIds.has(c.goalId)) throw new Error(`Contribution ${c.id} references unknown goal ${c.goalId}`);
    }
    const oldGoals = await this.adapter.indexGetAll<GoalRecord>("goals", "bySource", source);
    const oldContribs = await this.adapter.indexGetAll<ContributionRecord>("contributions", "bySource", source);
    await this.adapter.atomic([
      ...oldGoals.map((g) => ({ type: "delete" as const, store: "goals" as const, id: g.id })),
      ...oldContribs.map((c) => ({ type: "delete" as const, store: "contributions" as const, id: c.id })),
      ...goals.map((g) => ({ type: "put" as const, store: "goals" as const, value: g })),
      ...contributions.map((c) => ({ type: "put" as const, store: "contributions" as const, value: c })),
    ]);
  }
}

/* ── Factory + production singleton (lazy: DB opens on first operation) ── */
export interface Repositories {
  transactions: TransactionsRepository;
  goals: GoalsRepository;
}

export function createRepositories(adapter: StorageAdapter): Repositories {
  return {
    transactions: new TransactionsRepository(adapter),
    goals: new GoalsRepository(adapter),
  };
}

export const dbAdapter = new IdbAdapter();
export const repositories: Repositories = createRepositories(dbAdapter);

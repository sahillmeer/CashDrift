import {
  assertAmountPaise,
  assertDateISO,
  newId,
  type ContributionRecord,
  type GoalRecord,
  type RecordSource,
  type TransactionRecord,
} from "./models";
import type { StorageAdapter } from "./repositories";
import type { CategoryKey } from "../theme/themes";

/**
 * CashDrift backup format.
 *
 * v2 (current): personal financial records ONLY — transactions, goals and
 * contributions with source:"personal". Sample records, profile data,
 * themes/appearance and both budgets are deliberately NOT exported.
 * Imported source fields are never trusted: every restored record is
 * forced to source:"personal".
 *
 * v1 (legacy): preferences-only backups ({ preferences: {...} }). Restoring
 * a v1 backup applies preferences (via the caller's validator) and never
 * touches financial records.
 */
export const BACKUP_APP = "CashDrift";
export const BACKUP_KIND = "cashdrift-backup";
export const BACKUP_VERSION = 2;
export const BACKUP_FILENAME = "cashdrift-backup-v2.json";

export interface BackupData {
  transactions: TransactionRecord[];
  goals: GoalRecord[];
  contributions: ContributionRecord[];
}

export interface BackupV2 {
  app: typeof BACKUP_APP;
  kind: typeof BACKUP_KIND;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: BackupData;
}

export type ParseResult =
  | { ok: true; kind: "v2"; backup: BackupV2; data: BackupData }
  | { ok: true; kind: "v1"; preferences: unknown }
  | { ok: false; error: string };

const CATEGORY_KEYS: CategoryKey[] = ["food", "shopping", "transport", "home", "leisure", "income"];
const VIZ_VALUES = ["segments", "bar", "ring", "dots"] as const;

function fail(message: string): ParseResult {
  return { ok: false, error: message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function reqString(rec: Record<string, unknown>, field: string, ctx: string): string {
  const v = rec[field];
  if (typeof v !== "string" || v.length === 0) throw new Error(`${ctx}: field "${field}" must be a non-empty string`);
  return v;
}

function optString(rec: Record<string, unknown>, field: string, fallback: string, ctx: string): string {
  const v = rec[field];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string") throw new Error(`${ctx}: field "${field}" must be a string`);
  return v;
}

function reqTimestamp(rec: Record<string, unknown>, field: string, fallback: string, ctx: string): string {
  const v = rec[field];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string" || !Number.isFinite(Date.parse(v))) {
    throw new Error(`${ctx}: field "${field}" must be an ISO timestamp`);
  }
  return v;
}

function parseTransaction(raw: unknown, index: number, fallbackTs: string): TransactionRecord {
  const ctx = `transactions[${index}]`;
  if (!isRecord(raw)) throw new Error(`${ctx}: must be an object`);
  const amountPaise = raw.amountPaise;
  if (typeof amountPaise !== "number") throw new Error(`${ctx}: amountPaise must be a number`);
  assertAmountPaise(amountPaise);
  const type = raw.type;
  if (type !== "income" && type !== "expense") throw new Error(`${ctx}: type must be "income" or "expense"`);
  const categoryId = raw.categoryId;
  if (typeof categoryId !== "string" || !(CATEGORY_KEYS as string[]).includes(categoryId)) {
    throw new Error(`${ctx}: unknown categoryId "${String(categoryId)}"`);
  }
  const dateISO = reqString(raw, "dateISO", ctx);
  assertDateISO(dateISO);
  return {
    id: reqString(raw, "id", ctx),
    amountPaise,
    type,
    categoryId: categoryId as CategoryKey,
    name: reqString(raw, "name", ctx),
    note: optString(raw, "note", "", ctx),
    dateISO,
    timeHHMM: optString(raw, "timeHHMM", "12:00", ctx),
    recurring: raw.recurring === true,
    iconId: typeof raw.iconId === "string" && raw.iconId.length > 0 ? raw.iconId : undefined,
    // Imported source is never trusted — restore always lands as personal.
    source: "personal",
    createdAt: reqTimestamp(raw, "createdAt", fallbackTs, ctx),
    updatedAt: reqTimestamp(raw, "updatedAt", fallbackTs, ctx),
  };
}

function parseGoal(raw: unknown, index: number, fallbackTs: string): GoalRecord {
  const ctx = `goals[${index}]`;
  if (!isRecord(raw)) throw new Error(`${ctx}: must be an object`);
  const targetPaise = raw.targetPaise;
  if (typeof targetPaise !== "number") throw new Error(`${ctx}: targetPaise must be a number`);
  assertAmountPaise(targetPaise);
  const colorKey = raw.colorKey;
  if (typeof colorKey !== "string" || !(CATEGORY_KEYS as string[]).includes(colorKey)) {
    throw new Error(`${ctx}: unknown colorKey "${String(colorKey)}"`);
  }
  const viz = raw.viz;
  if (typeof viz !== "string" || !(VIZ_VALUES as readonly string[]).includes(viz)) {
    throw new Error(`${ctx}: viz must be one of ${VIZ_VALUES.join(", ")}`);
  }
  const targetDate = raw.targetDate === undefined || raw.targetDate === null ? undefined : reqString(raw, "targetDate", ctx);
  if (targetDate) assertDateISO(targetDate);
  return {
    id: reqString(raw, "id", ctx),
    name: reqString(raw, "name", ctx),
    iconId: reqString(raw, "iconId", ctx),
    colorKey: colorKey as CategoryKey,
    viz: viz as GoalRecord["viz"],
    targetPaise,
    targetDate,
    source: "personal",
    createdAt: reqTimestamp(raw, "createdAt", fallbackTs, ctx),
    updatedAt: reqTimestamp(raw, "updatedAt", fallbackTs, ctx),
  };
}

function parseContribution(raw: unknown, index: number, fallbackTs: string, goalIds: Set<string>): ContributionRecord {
  const ctx = `contributions[${index}]`;
  if (!isRecord(raw)) throw new Error(`${ctx}: must be an object`);
  const amountPaise = raw.amountPaise;
  if (typeof amountPaise !== "number") throw new Error(`${ctx}: amountPaise must be a number`);
  assertAmountPaise(amountPaise);
  const goalId = reqString(raw, "goalId", ctx);
  if (!goalIds.has(goalId)) throw new Error(`${ctx}: references unknown goal "${goalId}"`);
  const dateISO = reqString(raw, "dateISO", ctx);
  assertDateISO(dateISO);
  return {
    id: reqString(raw, "id", ctx),
    goalId,
    amountPaise,
    dateISO,
    note: optString(raw, "note", "", ctx),
    source: "personal",
    createdAt: reqTimestamp(raw, "createdAt", fallbackTs, ctx),
    updatedAt: reqTimestamp(raw, "updatedAt", fallbackTs, ctx),
  };
}

function assertUniqueIds(records: { id: string }[], ctx: string): void {
  const seen = new Set<string>();
  for (const r of records) {
    if (seen.has(r.id)) throw new Error(`${ctx}: duplicate id "${r.id}"`);
    seen.add(r.id);
  }
}

/** Parses and fully validates a backup file's text. Pure — touches no storage. */
export function parseBackup(text: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail("That file is not valid JSON — nothing was changed.");
  }
  if (!isRecord(parsed)) return fail("Backup file must contain a JSON object — nothing was changed.");

  const version = parsed.version;
  // Legacy v1: preferences-only envelope (or bare preferences object).
  if (version === 1 || (version === undefined && isRecord(parsed.preferences))) {
    if (!isRecord(parsed.preferences)) {
      return fail("This v1 backup has no preferences payload — nothing was changed.");
    }
    return { ok: true, kind: "v1", preferences: parsed.preferences };
  }
  if (version !== BACKUP_VERSION) {
    return fail(`Unsupported backup version (${JSON.stringify(version) ?? "missing"}) — nothing was changed.`);
  }
  if (parsed.app !== BACKUP_APP || parsed.kind !== BACKUP_KIND) {
    return fail("This file is not a CashDrift backup — nothing was changed.");
  }
  const exportedAt = typeof parsed.exportedAt === "string" && Number.isFinite(Date.parse(parsed.exportedAt))
    ? parsed.exportedAt
    : null;
  if (!exportedAt) return fail("Backup is missing a valid exportedAt timestamp — nothing was changed.");
  if (!isRecord(parsed.data)) return fail("Backup is missing its data section — nothing was changed.");

  try {
    const { transactions, goals, contributions } = parsed.data;
    if (!Array.isArray(transactions) || !Array.isArray(goals) || !Array.isArray(contributions)) {
      return fail("Backup data must contain transactions, goals and contributions arrays — nothing was changed.");
    }
    const txs = transactions.map((r, i) => parseTransaction(r, i, exportedAt));
    const goalList = goals.map((r, i) => parseGoal(r, i, exportedAt));
    assertUniqueIds(txs, "transactions");
    assertUniqueIds(goalList, "goals");
    const goalIds = new Set(goalList.map((g) => g.id));
    const contribs = contributions.map((r, i) => parseContribution(r, i, exportedAt, goalIds));
    assertUniqueIds(contribs, "contributions");

    const backup: BackupV2 = {
      app: BACKUP_APP,
      kind: BACKUP_KIND,
      version: BACKUP_VERSION,
      exportedAt,
      data: { transactions: txs, goals: goalList, contributions: contribs },
    };
    return { ok: true, kind: "v2", backup, data: backup.data };
  } catch (err) {
    return fail(err instanceof Error ? `${err.message} — nothing was changed.` : "Backup validation failed — nothing was changed.");
  }
}

/** Builds the v2 export payload from personal records only. */
export function buildBackup(
  data: BackupData,
  exportedAt: string = new Date().toISOString(),
): BackupV2 {
  const personal = (records: BackupData[keyof BackupData]): BackupData[keyof BackupData] =>
    records.filter((r) => (r as { source: RecordSource }).source === "personal") as BackupData[keyof BackupData];
  return {
    app: BACKUP_APP,
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    exportedAt,
    data: {
      transactions: personal(data.transactions) as TransactionRecord[],
      goals: personal(data.goals) as GoalRecord[],
      contributions: personal(data.contributions) as ContributionRecord[],
    },
  };
}

/* ── Native save orchestration (deps injected for testability) ──────── */
export interface BackupSaveDeps {
  saveViaPicker(
    json: string,
    filename: string,
    mimeType: string,
  ): Promise<{ saved: boolean; cancelled: boolean; uri?: string; name?: string }>;
}

export interface BackupSaveResult {
  saved: boolean;
  cancelled: boolean;
  /** Content URI of the document the user chose (present when saved). */
  uri?: string;
  /** Display name of the saved document (present when saved). */
  name?: string;
  path: string;
}

/**
 * Saves the backup through Android's Storage Access Framework save picker:
 * the user explicitly chooses where the file goes (e.g. Downloads), and
 * success is reported only after the native side has written and closed
 * the output stream. Cancellation resolves with saved:false; write
 * failures reject. Throws only on failure — never silently "succeeds".
 */
export async function saveBackupFile(
  json: string,
  deps: BackupSaveDeps,
  filename: string = BACKUP_FILENAME,
): Promise<BackupSaveResult> {
  const result = await deps.saveViaPicker(json, filename, "application/json");
  return {
    saved: result.saved,
    cancelled: result.cancelled,
    uri: result.uri,
    name: result.name,
    path: filename,
  };
}

export interface RestoreSummary {
  transactions: number;
  goals: number;
  contributions: number;
  remappedIds: number;
}

/**
 * Atomically replaces ALL personal records with the prepared dataset in a
 * single IndexedDB transaction. Sample records are preserved exactly;
 * imported ids that collide with existing sample ids are remapped (and
 * contribution goal links remapped with them) so a restore can never
 * overwrite sample data. On any failure the transaction aborts and the
 * original personal dataset remains intact.
 */
export async function applyRestore(adapter: StorageAdapter, data: BackupData): Promise<RestoreSummary> {
  const [oldTx, oldGoals, oldContribs, sampleTx, sampleGoals, sampleContribs] = await Promise.all([
    adapter.indexGetAll<TransactionRecord>("transactions", "bySource", "personal"),
    adapter.indexGetAll<GoalRecord>("goals", "bySource", "personal"),
    adapter.indexGetAll<ContributionRecord>("contributions", "bySource", "personal"),
    adapter.indexGetAll<TransactionRecord>("transactions", "bySource", "sample"),
    adapter.indexGetAll<GoalRecord>("goals", "bySource", "sample"),
    adapter.indexGetAll<ContributionRecord>("contributions", "bySource", "sample"),
  ]);

  const sampleIds = {
    transactions: new Set(sampleTx.map((r) => r.id)),
    goals: new Set(sampleGoals.map((r) => r.id)),
    contributions: new Set(sampleContribs.map((r) => r.id)),
  };

  let remappedIds = 0;
  const goalIdMap = new Map<string, string>();
  const goals: GoalRecord[] = data.goals.map((g) => {
    if (sampleIds.goals.has(g.id)) {
      const fresh = newId("goal");
      goalIdMap.set(g.id, fresh);
      remappedIds += 1;
      return { ...g, id: fresh };
    }
    return g;
  });
  const transactions: TransactionRecord[] = data.transactions.map((t) => {
    if (sampleIds.transactions.has(t.id)) {
      remappedIds += 1;
      return { ...t, id: newId("tx") };
    }
    return t;
  });
  const contributions: ContributionRecord[] = data.contributions.map((c) => {
    const goalId = goalIdMap.get(c.goalId) ?? c.goalId;
    let id = c.id;
    if (sampleIds.contributions.has(id)) {
      id = newId("contrib");
      remappedIds += 1;
    }
    return { ...c, id, goalId };
  });

  await adapter.atomic([
    ...oldTx.map((r) => ({ type: "delete" as const, store: "transactions" as const, id: r.id })),
    ...oldGoals.map((r) => ({ type: "delete" as const, store: "goals" as const, id: r.id })),
    ...oldContribs.map((r) => ({ type: "delete" as const, store: "contributions" as const, id: r.id })),
    ...transactions.map((r) => ({ type: "put" as const, store: "transactions" as const, value: r })),
    ...goals.map((r) => ({ type: "put" as const, store: "goals" as const, value: r })),
    ...contributions.map((r) => ({ type: "put" as const, store: "contributions" as const, value: r })),
  ]);

  return {
    transactions: transactions.length,
    goals: goals.length,
    contributions: contributions.length,
    remappedIds,
  };
}

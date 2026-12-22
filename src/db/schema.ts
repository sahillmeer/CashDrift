/**
 * IndexedDB schema for CashDrift (local-first, single device, no sync).
 * Version upgrades are additive-only; see runUpgrade.
 */
export const DB_NAME = "cashdrift-db";
export const DB_VERSION = 1;

export const STORE_NAMES = ["transactions", "goals", "contributions"] as const;
export type StoreName = (typeof STORE_NAMES)[number];

export interface StoreDef {
  indexes: Record<string, string[]>;
}

export const STORES: Record<StoreName, StoreDef> = {
  transactions: {
    indexes: {
      byDate: ["dateISO"],
      byCategory: ["categoryId"],
      bySource: ["source"],
      bySourceDate: ["source", "dateISO"],
    },
  },
  goals: {
    indexes: {
      bySource: ["source"],
    },
  },
  contributions: {
    indexes: {
      byGoal: ["goalId"],
      byGoalDate: ["goalId", "dateISO"],
      bySource: ["source"],
    },
  },
};

export function runUpgrade(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    for (const storeName of STORE_NAMES) {
      const store = db.createObjectStore(storeName, { keyPath: "id" });
      for (const [indexName, keyPath] of Object.entries(STORES[storeName].indexes)) {
        store.createIndex(indexName, keyPath.length === 1 ? keyPath[0] : keyPath, { unique: false });
      }
    }
  }
  // Future versions: add additive steps here keyed on oldVersion, never
  // rename/repurpose existing stores, indexes, or fields.
}

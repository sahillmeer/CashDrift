import { DB_NAME, DB_VERSION, runUpgrade, type StoreName } from "./schema";

/**
 * Minimal promise wrapper over native IndexedDB.
 * One lazily-opened connection per page load; atomic() runs related
 * writes in a single readwrite transaction (all-or-nothing).
 */
export type AtomicOp =
  | { type: "put"; store: StoreName; value: unknown }
  | { type: "delete"; store: StoreName; id: string }
  | { type: "clear"; store: StoreName };

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      runUpgrade(request.result, event.oldVersion);
    };
    request.onsuccess = () => {
      const db = request.result;
      // Close this connection when another tab upgrades the DB, so the
      // upgrade isn't blocked forever; the next operation reopens lazily.
      db.onversionchange = () => {
        try {
          db.close();
        } catch {
          /* already closed */
        }
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Failed to open the CashDrift database"));
    };
    request.onblocked = () => {
      // Another connection (e.g. a second preview tab) holds an older
      // version open. Surface it and allow a later retry.
      dbPromise = null;
      reject(new Error("CashDrift database is blocked by another open tab — close it and retry"));
    };
  });
  return dbPromise;
}

function requestPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

export async function idbGetAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDatabase();
  const tx = db.transaction(store, "readonly");
  return requestPromise(tx.objectStore(store).getAll() as IDBRequest<T[]>);
}

export async function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(store, "readonly");
  const result = await requestPromise(tx.objectStore(store).get(key) as IDBRequest<T | undefined>);
  return result ?? undefined;
}

export async function idbIndexGetAll<T>(store: StoreName, indexName: string, key: IDBValidKey): Promise<T[]> {
  const db = await openDatabase();
  const tx = db.transaction(store, "readonly");
  const index = tx.objectStore(store).index(indexName);
  return requestPromise(index.getAll(key) as IDBRequest<T[]>);
}

/** Runs all ops in ONE readwrite transaction: commits together or not at all. */
export async function idbAtomic(ops: AtomicOp[]): Promise<void> {
  if (ops.length === 0) return;
  const db = await openDatabase();
  const stores = [...new Set(ops.map((op) => op.store))];
  const tx = db.transaction(stores, "readwrite");
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Database write failed"));
    tx.onabort = () => reject(tx.error ?? new Error("Database write aborted"));
  });
  // If the op loop below throws, we abort + rethrow that error and never
  // await `done` — pre-attach a no-op catch so its later rejection can't
  // surface as an unhandled rejection. Awaiting `done` still sees it.
  void done.catch(() => {});
  try {
    // Synchronous loop only: no awaits between ops, so the transaction
    // cannot auto-commit early (it stays active while requests queue).
    for (const op of ops) {
      const objectStore = tx.objectStore(op.store);
      if (op.type === "put") objectStore.put(op.value);
      else if (op.type === "delete") objectStore.delete(op.id);
      else objectStore.clear();
    }
  } catch (err) {
    // e.g. a non-cloneable value: abort so queued puts roll back too.
    try {
      tx.abort();
    } catch {
      /* transaction already inactive */
    }
    throw err;
  }
  await done;
}

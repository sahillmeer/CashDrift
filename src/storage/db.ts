/**
 * CashDrift — Native IndexedDB Local Database Layer
 * Offline-first, zero external dependencies, non-destructive schema versioning.
 *
 * Schema History:
 * - v1: transactions, profile, goals, meta
 * - v2: onboardingComplete & onboardingDraft inside meta + profile cycle fields
 * - v3: presets object store + customization settings inside meta
 * - v4: recurringBills object store (with by_dueDate index)
 * - v5: categories & categoryBudgets object stores
 * - v6: (retired) pendingCaptures object store (removed in v7)
 * - v7: reminders object store; retires obsolete pendingCaptures store safely
 */

export const DB_NAME = 'cashdrift-local-v1';
export const DB_VERSION = 7;

export const STORES = {
  transactions: 'transactions',
  profile: 'profile',
  goals: 'goals',
  meta: 'meta',
  presets: 'presets',
  recurringBills: 'recurringBills',
  categories: 'categories',
  categoryBudgets: 'categoryBudgets',
  reminders: 'reminders',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function openDatabase(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(new Error('IndexedDB is unavailable in this browser context.'));
  }

  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const oldVersion = event.oldVersion;

      if (!db.objectStoreNames.contains(STORES.transactions)) {
        const txStore = db.createObjectStore(STORES.transactions, { keyPath: 'id' });
        txStore.createIndex('by_date', 'date', { unique: false });
        txStore.createIndex('by_type', 'type', { unique: false });
        txStore.createIndex('by_valueScore', 'valueScore', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.profile)) {
        db.createObjectStore(STORES.profile, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.goals)) {
        db.createObjectStore(STORES.goals, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }

      if (!db.objectStoreNames.contains(STORES.presets)) {
        db.createObjectStore(STORES.presets, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.recurringBills)) {
        const billStore = db.createObjectStore(STORES.recurringBills, { keyPath: 'id' });
        billStore.createIndex('by_dueDate', 'dueDate', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.categories)) {
        db.createObjectStore(STORES.categories, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.categoryBudgets)) {
        db.createObjectStore(STORES.categoryBudgets, { keyPath: 'id' });
      }

      if (db.objectStoreNames.contains('pendingCaptures')) {
        // Retire obsolete Notification Capture data safely without touching any financial records
        db.deleteObjectStore('pendingCaptures');
      }

      if (!db.objectStoreNames.contains(STORES.reminders)) {
        db.createObjectStore(STORES.reminders, { keyPath: 'id' });
      }

      if (oldVersion < 2 && request.transaction) {
        request.transaction.objectStore(STORES.meta).put({
          key: 'schemaMigratedToV2At',
          value: Date.now(),
        });
      }
      if (oldVersion < 3 && request.transaction) {
        request.transaction.objectStore(STORES.meta).put({
          key: 'schemaMigratedToV3At',
          value: Date.now(),
        });
      }
      if (oldVersion < 4 && request.transaction) {
        request.transaction.objectStore(STORES.meta).put({
          key: 'schemaMigratedToV4At',
          value: Date.now(),
        });
      }
      if (oldVersion < 5 && request.transaction) {
        request.transaction.objectStore(STORES.meta).put({
          key: 'schemaMigratedToV5At',
          value: Date.now(),
        });
      }
      if (oldVersion < 6 && request.transaction) {
        request.transaction.objectStore(STORES.meta).put({
          key: 'schemaMigratedToV6At',
          value: Date.now(),
        });
      }
      if (oldVersion < 7 && request.transaction) {
        request.transaction.objectStore(STORES.meta).put({
          key: 'schemaMigratedToV7At',
          value: Date.now(),
        });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open local CashDrift database.'));
    };
  });

  return dbPromise;
}

export function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed.'));
  });
}

export function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

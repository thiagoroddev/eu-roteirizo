/**
 * browser/trafficSignalsStore.ts - Semáforos do A* por tempo guardados por malha (TASK-BG-089).
 *
 * Banco IndexedDB do laboratório, separado do banco do app: mudar a versão do banco do app
 * (`src/services/graphCache.ts`) apagaria as malhas em cache. A chave é a impressão digital da malha,
 * porque os semáforos valem para os nós dela. Nenhuma função lança: falha vira ausência.
 */

import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "eu-roteirizo-laboratorio";
const DB_VERSION = 1;
const STORE = "trafficSignals";

let dbPromise: Promise<IDBPDatabase> | null = null;

const getDb = (): Promise<IDBPDatabase> => {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      },
    }).catch((err: unknown) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
};

/** Ids dos nós com semáforo, em ordem crescente, ou `null` quando a malha não tem semáforos guardados. */
export const getStoredTrafficSignals = async (roadGraphFingerprint: string): Promise<number[] | null> => {
  try {
    const db = await getDb();
    const ids = (await db.get(STORE, roadGraphFingerprint)) as number[] | undefined;
    return Array.isArray(ids) ? ids : null;
  } catch {
    return null;
  }
};

export const putStoredTrafficSignals = async (roadGraphFingerprint: string, ids: Iterable<number>): Promise<boolean> => {
  try {
    const sorted = [...ids].sort((a, b) => a - b);
    const db = await getDb();
    await db.put(STORE, sorted, roadGraphFingerprint);
    return true;
  } catch {
    return false;
  }
};

/** Apaga todos os semáforos guardados (manutenção e testes). */
export const clearStoredTrafficSignals = async (): Promise<void> => {
  try {
    const db = await getDb();
    await db.clear(STORE);
  } catch {
    // Sem banco não há o que apagar.
  }
};

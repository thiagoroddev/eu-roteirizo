/**
 * browser/storage.ts - Persistência isolada em IndexedDB para o Laboratório de Roteirização.
 *
 * Invariantes de isolamento e segurança:
 * 1. Banco exclusivo: 'eu-roteirizo-routing-lab' (nunca toca nos bancos de produção:
 *    'eu-roteirizo-roteiros', 'eu-roteirizo-manifests', 'eu-roteirizo-routing').
 * 2. Versionamento independente de schema.
 * 3. Tratamento de QuotaExceededError com retenção em memória para não perder experimentos.
 */

import { openDB, type IDBPDatabase } from "idb";
import type { LabRunManifest } from "../core/manifest";
import type { FormulaDefinition } from "../formulas/definition";
import type { Scenario } from "../core/types";

export const LAB_DATABASE_NAME = "eu-roteirizo-routing-lab";
export const LAB_DATABASE_VERSION = 1;

export const LAB_STORES = {
  RUNS: "runs",
  SCENARIOS: "scenarios",
  CUSTOM_RECIPES: "customRecipes",
  CUSTOM_FORMULAS: "customFormulas",
} as const;

export interface SerializableLabRecipe {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly revision: number;
  readonly capabilities: Record<string, unknown>;
  readonly parameters: Record<string, unknown>;
  readonly formulaId?: string;
}

const inMemoryFallbackRuns = new Map<string, LabRunManifest>();
let quotaExceededAlert = false;

export function isStorageQuotaExceeded(): boolean {
  return quotaExceededAlert;
}

export function resetQuotaStatus(): void {
  quotaExceededAlert = false;
}

export function getInMemoryRuns(): readonly LabRunManifest[] {
  return Array.from(inMemoryFallbackRuns.values());
}

export async function openLabDatabase(): Promise<IDBPDatabase> {
  return openDB(LAB_DATABASE_NAME, LAB_DATABASE_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(LAB_STORES.RUNS)) {
        db.createObjectStore(LAB_STORES.RUNS, { keyPath: "runId" });
      }
      if (!db.objectStoreNames.contains(LAB_STORES.SCENARIOS)) {
        db.createObjectStore(LAB_STORES.SCENARIOS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(LAB_STORES.CUSTOM_RECIPES)) {
        db.createObjectStore(LAB_STORES.CUSTOM_RECIPES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(LAB_STORES.CUSTOM_FORMULAS)) {
        db.createObjectStore(LAB_STORES.CUSTOM_FORMULAS, { keyPath: "id" });
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Operações de Rodadas (Runs)
// ---------------------------------------------------------------------------

export async function saveLabRun(manifest: LabRunManifest): Promise<void> {
  try {
    const db = await openLabDatabase();
    await db.put(LAB_STORES.RUNS, manifest);
    inMemoryFallbackRuns.delete(manifest.runId);
  } catch (err: unknown) {
    // Tratamento de quota excedida
    if (err instanceof Error && (err.name === "QuotaExceededError" || err.message.includes("quota"))) {
      quotaExceededAlert = true;
      inMemoryFallbackRuns.set(manifest.runId, manifest);
      return;
    }
    throw err;
  }
}

export async function getLabRun(runId: string): Promise<LabRunManifest | undefined> {
  if (inMemoryFallbackRuns.has(runId)) {
    return inMemoryFallbackRuns.get(runId);
  }
  const db = await openLabDatabase();
  return db.get(LAB_STORES.RUNS, runId);
}

export async function listLabRuns(): Promise<LabRunManifest[]> {
  const db = await openLabDatabase();
  const dbRuns = await db.getAll(LAB_STORES.RUNS);
  const inMemory = Array.from(inMemoryFallbackRuns.values());
  return [...dbRuns, ...inMemory];
}

export async function deleteLabRun(runId: string): Promise<void> {
  inMemoryFallbackRuns.delete(runId);
  const db = await openLabDatabase();
  await db.delete(LAB_STORES.RUNS, runId);
}

// ---------------------------------------------------------------------------
// Operações de Fórmulas Customizadas
// ---------------------------------------------------------------------------

export async function saveCustomFormula(formula: FormulaDefinition): Promise<void> {
  const db = await openLabDatabase();
  await db.put(LAB_STORES.CUSTOM_FORMULAS, formula);
}

export async function getCustomFormula(id: string): Promise<FormulaDefinition | undefined> {
  const db = await openLabDatabase();
  return db.get(LAB_STORES.CUSTOM_FORMULAS, id);
}

export async function listCustomFormulas(): Promise<FormulaDefinition[]> {
  const db = await openLabDatabase();
  return db.getAll(LAB_STORES.CUSTOM_FORMULAS);
}

export async function deleteCustomFormula(id: string): Promise<void> {
  const db = await openLabDatabase();
  await db.delete(LAB_STORES.CUSTOM_FORMULAS, id);
}

// ---------------------------------------------------------------------------
// Operações de Cenários
// ---------------------------------------------------------------------------

export async function saveScenario(scenario: Scenario): Promise<void> {
  const db = await openLabDatabase();
  await db.put(LAB_STORES.SCENARIOS, scenario);
}

export async function getScenario(id: string): Promise<Scenario | undefined> {
  const db = await openLabDatabase();
  return db.get(LAB_STORES.SCENARIOS, id);
}

export async function listScenarios(): Promise<Scenario[]> {
  const db = await openLabDatabase();
  return db.getAll(LAB_STORES.SCENARIOS);
}

// ---------------------------------------------------------------------------
// Limpeza exclusiva do banco do laboratório
// ---------------------------------------------------------------------------

export async function clearLabDatabase(): Promise<void> {
  inMemoryFallbackRuns.clear();
  quotaExceededAlert = false;
  const db = await openLabDatabase();
  const tx = db.transaction([LAB_STORES.RUNS, LAB_STORES.SCENARIOS, LAB_STORES.CUSTOM_RECIPES, LAB_STORES.CUSTOM_FORMULAS], "readwrite");
  await Promise.all([
    tx.objectStore(LAB_STORES.RUNS).clear(),
    tx.objectStore(LAB_STORES.SCENARIOS).clear(),
    tx.objectStore(LAB_STORES.CUSTOM_RECIPES).clear(),
    tx.objectStore(LAB_STORES.CUSTOM_FORMULAS).clear(),
    tx.done,
  ]);
}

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
import type { Scenario, ScenarioEndpoints, OperationalAssumptions } from "../core/types";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS, DEFAULT_VALHALLA_ADVANCED_OPTIONS } from "../core/types";
import type { GroupingConfig } from "../core/grouping";
import type { RecipeSnapshot } from "../core/recipe";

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
let simulateQuotaError = false;

export function simulateStorageQuotaErrorForTest(simulate: boolean): void {
  simulateQuotaError = simulate;
}

export function isStorageQuotaExceeded(): boolean {
  return quotaExceededAlert;
}

export function resetQuotaStatus(): void {
  quotaExceededAlert = false;
  simulateQuotaError = false;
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
  if (simulateQuotaError) {
    quotaExceededAlert = true;
    inMemoryFallbackRuns.set(manifest.runId, manifest);
    return;
  }
  try {
    const db = await openLabDatabase();
    const stores = manifest.scenario ? [LAB_STORES.RUNS, LAB_STORES.SCENARIOS] : [LAB_STORES.RUNS];
    const tx = db.transaction(stores, "readwrite");
    try {
      await tx.objectStore(LAB_STORES.RUNS).put(manifest);
      if (manifest.scenario) {
        const scenarios = tx.objectStore(LAB_STORES.SCENARIOS);
        const storedScenario = await scenarios.get(manifest.scenario.id);
        const scenarioToSave = storedScenario?.observedTravelPaths?.length ? { ...manifest.scenario, observedTravelPaths: storedScenario.observedTravelPaths } : manifest.scenario;
        await scenarios.put(scenarioToSave);
      }
      await tx.done;
    } catch (err: unknown) {
      try {
        tx.abort();
      } catch {
        // A transação pode já ter sido encerrada automaticamente pelo IndexedDB.
      }
      await tx.done.catch(() => undefined);
      throw err;
    }
    inMemoryFallbackRuns.delete(manifest.runId);
  } catch (err: unknown) {
    // Retém o manifesto em memória para nunca perder os resultados da rodada atual
    inMemoryFallbackRuns.set(manifest.runId, manifest);

    // Tratamento de quota excedida
    if (err instanceof Error && (err.name === "QuotaExceededError" || err.message.toLowerCase().includes("quota"))) {
      quotaExceededAlert = true;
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

// ---------------------------------------------------------------------------
// Persistência da Sessão Ativa do Laboratório (sobrevive à troca de abas)
// ---------------------------------------------------------------------------

export interface ActiveLabSession {
  readonly scenario: Scenario;
  readonly endpoints: ScenarioEndpoints;
  readonly formula: FormulaDefinition;
  readonly selectedRecipeIds: readonly string[];
  readonly selectedRecipeIdsByMode?: {
    readonly individual: readonly string[];
    readonly grouped: readonly string[];
  };
  readonly groupingConfig?: GroupingConfig;
  readonly customRecipes?: readonly RecipeSnapshot[];
  readonly manifest?: LabRunManifest | null;
  readonly selectedAttemptId?: string | null;
  readonly currentStepIndex?: number;
}

const ACTIVE_LAB_SESSION_KEY = "eu-roteirizo-lab-active-session";
let inMemoryActiveSession: ActiveLabSession | null = null;

function getSafeStorage(kind: "local" | "session"): Storage | null {
  try {
    const globalObj = typeof window !== "undefined" ? window : globalThis;
    const storageCandidate = kind === "local" ? (globalObj as unknown as { localStorage?: Storage }).localStorage : (globalObj as unknown as { sessionStorage?: Storage }).sessionStorage;
    if (storageCandidate && typeof storageCandidate.getItem === "function" && typeof storageCandidate.setItem === "function") {
      return storageCandidate;
    }
  } catch {
    // Storage desabilitado ou restrito por sandbox
  }
  return null;
}

export function saveActiveLabSession(session: ActiveLabSession): void {
  inMemoryActiveSession = session;
  const local = getSafeStorage("local");
  if (local) {
    try {
      local.setItem(ACTIVE_LAB_SESSION_KEY, JSON.stringify(session));
      return;
    } catch {
      // Quota ou erro
    }
  }
  const sessionStore = getSafeStorage("session");
  if (sessionStore) {
    try {
      sessionStore.setItem(ACTIVE_LAB_SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore
    }
  }
}

export function loadActiveLabSession(): ActiveLabSession | null {
  const local = getSafeStorage("local");
  if (local) {
    try {
      const raw = local.getItem(ACTIVE_LAB_SESSION_KEY);
      if (raw) return JSON.parse(raw) as ActiveLabSession;
    } catch {
      // ignore
    }
  }
  const sessionStore = getSafeStorage("session");
  if (sessionStore) {
    try {
      const raw = sessionStore.getItem(ACTIVE_LAB_SESSION_KEY);
      if (raw) return JSON.parse(raw) as ActiveLabSession;
    } catch {
      // ignore
    }
  }
  return inMemoryActiveSession;
}

export function clearActiveLabSession(): void {
  inMemoryActiveSession = null;
  const local = getSafeStorage("local");
  if (local) {
    try {
      local.removeItem(ACTIVE_LAB_SESSION_KEY);
    } catch {
      // ignore
    }
  }
  const sessionStore = getSafeStorage("session");
  if (sessionStore) {
    try {
      sessionStore.removeItem(ACTIVE_LAB_SESSION_KEY);
    } catch {
      // ignore
    }
  }
}

export const LAB_ASSUMPTIONS_KEY = "routing-lab-assumptions";

/**
 * 5 km/h em m/s sem arredondar: só a importação do app gravava este valor (o modal grava com duas casas).
 * Desde a TASK-BG-087 a velocidade a pé é da bancada; o valor vazado volta ao padrão ao carregar.
 */
const APP_DEFAULT_WALKING_SPEED_MPS = 5 / 3.6;

export function loadLabAssumptions(): OperationalAssumptions {
  const local = getSafeStorage("local");
  if (local) {
    try {
      const raw = local.getItem(LAB_ASSUMPTIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OperationalAssumptions>;
        const walkingSpeedMps =
          parsed.walkingSpeedMps === APP_DEFAULT_WALKING_SPEED_MPS ? DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps : (parsed.walkingSpeedMps ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps);
        return {
          ...DEFAULT_OPERATIONAL_ASSUMPTIONS,
          ...parsed,
          walkingSpeedMps,
          valhallaAdvanced: {
            auto: {
              ...DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto,
              ...(parsed.valhallaAdvanced?.auto ?? {}),
            },
            pedestrian: {
              ...DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian,
              ...(parsed.valhallaAdvanced?.pedestrian ?? {}),
            },
          },
        };
      }
    } catch {
      // fallback
    }
  }
  return DEFAULT_OPERATIONAL_ASSUMPTIONS;
}

export function saveLabAssumptions(assumptions: OperationalAssumptions): void {
  const local = getSafeStorage("local");
  if (local) {
    try {
      local.setItem(LAB_ASSUMPTIONS_KEY, JSON.stringify(assumptions));
    } catch {
      // ignore
    }
  }
}

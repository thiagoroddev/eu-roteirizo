import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import {
  openLabDatabase,
  saveLabRun,
  getLabRun,
  listLabRuns,
  deleteLabRun,
  saveCustomFormula,
  listCustomFormulas,
  clearLabDatabase,
  isStorageQuotaExceeded,
  resetQuotaStatus,
  LAB_DATABASE_NAME,
  saveActiveLabSession,
  loadActiveLabSession,
  clearActiveLabSession,
} from "./storage";
import { createIndividualScenario } from "../core/scenario";
import { createLabRunManifest } from "../core/manifest";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { openDB } from "idb";

describe("browser/storage.ts - Persistência Isolada em IndexedDB", () => {
  const scenario = createIndividualScenario({
    id: "scen_storage_1",
    title: "Cenário Persistência",
    deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } }],
  });

  const manifest = createLabRunManifest({
    runId: "run_storage_001",
    scenario,
    roadGraphFingerprint: "graph_hash_storage",
    endpoints: {
      start: { kind: "free" },
      end: { kind: "free" },
    },
    formula: PRESET_VEHICLE_DISTANCE,
    status: "completed",
    attempts: [],
  });

  beforeEach(async () => {
    resetQuotaStatus();
    expect(isStorageQuotaExceeded()).toBe(false);
    await clearLabDatabase();
  });

  it("salva, recupera, lista e deleta uma rodada experimental no banco do laboratório", async () => {
    await saveLabRun(manifest);

    const retrieved = await getLabRun("run_storage_001");
    expect(retrieved).toBeDefined();
    expect(retrieved?.runId).toBe("run_storage_001");
    expect(retrieved?.scenarioName).toBe("Cenário Persistência");

    const all = await listLabRuns();
    expect(all).toHaveLength(1);
    expect(all[0].runId).toBe("run_storage_001");

    await deleteLabRun("run_storage_001");
    const afterDelete = await getLabRun("run_storage_001");
    expect(afterDelete).toBeUndefined();
  });

  it("salva e recupera fórmulas customizadas", async () => {
    const custom = {
      ...PRESET_VEHICLE_DISTANCE,
      id: "formula-custom-1",
      name: "Minha Fórmula",
    };

    await saveCustomFormula(custom);
    const list = await listCustomFormulas();
    expect(list.some((f) => f.id === "formula-custom-1")).toBe(true);
  });

  it("garante isolamento absoluto dos bancos do produto", async () => {
    await saveLabRun(manifest);

    // Verifica que o banco do laboratório existe com o nome correto
    const labDb = await openLabDatabase();
    expect(labDb.name).toBe(LAB_DATABASE_NAME);
    labDb.close();

    // Inspeciona os bancos de produção do app
    const prodDbRoteiros = await openDB("eu-roteirizo-roteiros", 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("routes")) {
          db.createObjectStore("routes", { keyPath: "id" });
        }
      },
    });

    // O banco de produção deve estar 100% vazio (nenhuma escrita do lab vazou para ele)
    const prodRoutes = await prodDbRoteiros.getAll("routes");
    expect(prodRoutes).toHaveLength(0);
    prodDbRoteiros.close();
  });

  it("persiste e recupera a sessão ativa do laboratório (sobrevive à troca de telas)", () => {
    clearActiveLabSession();
    expect(loadActiveLabSession()).toBeNull();

    const sessionData = {
      scenario,
      endpoints: { start: { kind: "free" as const }, end: { kind: "free" as const } },
      formula: PRESET_VEHICLE_DISTANCE,
      selectedRecipeIds: ["nearest-neighbor-road-v1"],
      manifest,
      selectedAttemptId: "att-1",
      currentStepIndex: 2,
    };

    saveActiveLabSession(sessionData);
    const loaded = loadActiveLabSession();
    expect(loaded).toBeDefined();
    expect(loaded?.scenario.title).toBe("Cenário Persistência");
    expect(loaded?.currentStepIndex).toBe(2);

    clearActiveLabSession();
    expect(loadActiveLabSession()).toBeNull();
  });
});

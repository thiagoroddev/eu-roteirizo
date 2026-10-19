import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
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
  simulateStorageQuotaErrorForTest,
  saveScenario,
  getScenario,
  LAB_DATABASE_NAME,
  LAB_STORES,
  saveActiveLabSession,
  loadActiveLabSession,
  clearActiveLabSession,
  loadLabAssumptions,
  saveLabAssumptions,
} from "./storage";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "../core/types";
import { createIndividualScenario } from "../core/scenario";
import { createLabRunManifest, type LabRunManifest } from "../core/manifest";
import { addObservedTravelSample } from "../core/observedTravelTime";
import type { RouteLeg } from "../core/types";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import { openDB } from "idb";

describe("browser/storage.ts - Persistência Isolada em IndexedDB", () => {
  it("persists a visual reference without creating a run or an operational partition", async () => {
    const scenario = createIndividualScenario({
      id: "human-source",
      title: "Human source",
      importOrigin: "configured-route",
      deliveries: [{ pointId: "a", coordinate: { lat: 0, lng: 0 } }],
      referenceRoute: {
        routeName: "Saved route",
        stops: [],
        sequence: [],
        diagnostics: ["Partial"],
        orderSource: "points",
        coverage: {
          plannedDeliveryIds: [],
          unplannedDeliveryIds: ["del_a"],
          isComplete: false,
          isPartial: false,
          isEmpty: true,
          universeDeliveryCount: 1,
          plannedDeliveryCount: 0,
          unknownUniverse: false,
        },
      },
    });
    await saveScenario(scenario);
    expect(await getScenario(scenario.id)).toEqual(scenario);
    expect((await getScenario(scenario.id))?.stops).toBeUndefined();
    expect(await listLabRuns()).toEqual([]);
  });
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

  it("persiste e recupera amostras observadas no cenário", async () => {
    const leg: RouteLeg = {
      fromDeliveryId: null,
      toDeliveryId: scenario.deliveries[0].id,
      vehiclePathCoordinates: [
        { lat: -22.95, lng: -43.19 },
        { lat: -22.951, lng: -43.191 },
      ],
      vehicleDistanceMeters: 150,
      vehicleDurationSeconds: 25,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: ["Rua Local"],
      evidence: { source: "network", category: "network", providerId: "test-network", isNetworkProven: true, isCoincident: false },
    };
    const observedScenario = {
      ...scenario,
      observedTravelPaths: addObservedTravelSample([], leg, {
        measurementId: "storage-measurement",
        durationSeconds: 28.25,
        observedAt: "2026-10-18T12:00:00.000Z",
        followedDisplayedPath: true,
      }),
    };

    await saveScenario(observedScenario);

    expect(await getScenario(scenario.id)).toEqual(observedScenario);
    const database = await openLabDatabase();
    expect([...database.objectStoreNames].sort()).toEqual(Object.values(LAB_STORES).sort());
    database.close();
  });

  it("preserva tempos observados ao salvar uma rodada posterior do mesmo cenário", async () => {
    const leg: RouteLeg = {
      fromDeliveryId: null,
      toDeliveryId: scenario.deliveries[0].id,
      vehiclePathCoordinates: [
        { lat: -22.95, lng: -43.19 },
        { lat: -22.951, lng: -43.191 },
      ],
      vehicleDistanceMeters: 150,
      vehicleDurationSeconds: 25,
      walkDistanceMeters: 0,
      status: "connected",
      streetNames: ["Rua Local"],
      evidence: { source: "network", category: "network", providerId: "test-network", isNetworkProven: true, isCoincident: false },
    };
    const observedScenario = {
      ...scenario,
      observedTravelPaths: addObservedTravelSample([], leg, {
        measurementId: "preserve-measurement",
        durationSeconds: 31,
        observedAt: "2026-10-18T12:00:00.000Z",
        followedDisplayedPath: true,
      }),
    };

    await saveScenario(observedScenario);
    await saveLabRun(manifest);

    expect((await getScenario(scenario.id))?.observedTravelPaths).toEqual(observedScenario.observedTravelPaths);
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

  it("v1 conserva fórmula como avaliação legada sem alegar otimização por ela", async () => {
    // Cria um manifesto legado v1 (sem schemaVersion, apenas formula global e sem recipeSnapshot de objetivo)
    const legacyManifest: LabRunManifest = {
      runId: "run_legacy_v1_001",
      createdAt: "2026-09-01T10:00:00.000Z",
      scenarioFingerprint: "hash_legacy",
      scenarioName: "Cenário Legado",
      deliveryCount: 1,
      packageCount: 1,
      scenario,
      roadGraphFingerprint: "graph_leg",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_VEHICLE_DISTANCE,
      status: "completed",
      commonPreparationMs: 10,
      totalDurationMs: 50,
      attempts: [
        {
          attemptId: "att_leg_1",
          recipeId: "nearest-neighbor-road-v1",
          recipeName: "Vizinho Mais Próximo",
          recipeVersion: "1.0.0",
          status: "completed",
          score: 500,
          operationsUsed: 10,
          stepsUsed: 1,
          durationMs: 5,
        },
      ],
    };

    const db = await openLabDatabase();
    await db.put(LAB_STORES.RUNS, legacyManifest);

    const loaded = await getLabRun("run_legacy_v1_001");
    expect(loaded).toBeDefined();
    // A fórmula é conservada como avaliação legada da rodada
    expect(loaded?.formula.id).toBe(PRESET_VEHICLE_DISTANCE.id);
    // Mas a tentativa não alega falsamente ter otimizado por ela
    expect(loaded?.attempts[0].recipeSnapshot?.objectiveFormula).toBeUndefined();
  });

  it("lê v1 sem inventar evidência e mantém resultado após falha de gravação", async () => {
    // 1. Lê v1 sem inventar evidências ausentes (como caminhada ou conformidade de perfil)
    const legacyWithoutWalking: LabRunManifest = {
      runId: "run_legacy_no_walk",
      createdAt: "2026-09-01T10:00:00.000Z",
      scenarioFingerprint: "hash_legacy",
      scenarioName: "Cenário Sem Caminhada",
      deliveryCount: 1,
      packageCount: 1,
      scenario,
      roadGraphFingerprint: "graph_leg",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_VEHICLE_DISTANCE,
      status: "completed",
      commonPreparationMs: 0,
      totalDurationMs: 10,
      attempts: [
        {
          attemptId: "att_1",
          recipeId: "rec_1",
          recipeName: "Rec",
          recipeVersion: "1.0",
          status: "completed",
          operationsUsed: 1,
          stepsUsed: 1,
          durationMs: 1,
        },
      ],
    };

    const db = await openLabDatabase();
    await db.put(LAB_STORES.RUNS, legacyWithoutWalking);

    const loadedV1 = await getLabRun("run_legacy_no_walk");
    expect(loadedV1).toBeDefined();
    // Métricas não calculadas continuam indefinidas (não inventa zero ou dados fictícios)
    expect(loadedV1?.attempts[0].metrics?.walkingSeconds).toBeUndefined();

    // 2. Simula falha de quota em gravação e verifica retenção em memória
    const failingManifest = createLabRunManifest({
      runId: "run_quota_fail_001",
      scenario,
      roadGraphFingerprint: "g1",
      endpoints: { start: { kind: "free" }, end: { kind: "free" } },
      formula: PRESET_VEHICLE_DISTANCE,
      status: "completed",
      attempts: [],
    });

    simulateStorageQuotaErrorForTest(true);

    await saveLabRun(failingManifest);

    // O alerta de quota é ativado
    expect(isStorageQuotaExceeded()).toBe(true);

    // E a rodada permanece acessível e íntegra via getLabRun a partir do fallback em memória
    const retrievedFromMemory = await getLabRun("run_quota_fail_001");
    expect(retrievedFromMemory).toBeDefined();
    expect(retrievedFromMemory?.runId).toBe("run_quota_fail_001");

    simulateStorageQuotaErrorForTest(false);
  });
});

describe("browser/storage.ts - premissas salvas da bancada (TASK-BG-087)", () => {
  const memoria = new Map<string, string>();
  const stub = { getItem: (k: string) => memoria.get(k) ?? null, setItem: (k: string, v: string) => void memoria.set(k, v), removeItem: (k: string) => void memoria.delete(k) };
  // Sempre o armazenamento falso: o Node 25 (o do CI) expõe um localStorage global sem métodos, e o 26 não expõe nenhum (TASK-TEST-012).
  beforeEach(() => {
    memoria.clear();
    vi.stubGlobal("localStorage", stub);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("a velocidade a pé que vazou da importação do app (5 km/h sem arredondar) volta ao padrão da bancada", () => {
    saveLabAssumptions({ ...DEFAULT_OPERATIONAL_ASSUMPTIONS, walkingSpeedMps: 5 / 3.6, baseDeliverySeconds: 150 });
    expect(loadLabAssumptions()).toMatchObject({ walkingSpeedMps: DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps, baseDeliverySeconds: 150 });
  });

  it("a velocidade escolhida no modal (duas casas) é mantida", () => {
    saveLabAssumptions({ ...DEFAULT_OPERATIONAL_ASSUMPTIONS, walkingSpeedMps: 1.39 });
    expect(loadLabAssumptions().walkingSpeedMps).toBe(1.39);
  });
});

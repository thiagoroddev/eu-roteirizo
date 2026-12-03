/**
 * browser/LaboratoryPage.tsx - Página principal da Bancada Visual do Laboratório de Roteirização.
 *
 * Reúne o gerenciador de cenários, catálogo de receitas, editor de fórmulas, controles de extremos,
 * painel de execução com Web Worker desacoplado, mapa interativo e tabela comparativa de deltas.
 */

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  DEFAULT_OPERATIONAL_ASSUMPTIONS,
  type Scenario,
  type ScenarioEndpoints,
  type RouteLeg,
  type Coordinate,
  type ComparisonScopeMode,
  type OperationalAssumptions,
  type NormalizedDelivery,
  type LabStop,
  type RoutingEngineId,
} from "../core/types";
import type { Recipe } from "../core/recipe";
import type { FormulaDefinition } from "../formulas/definition";
import { LabRegistry } from "../core/registry";
import { stopWalkTotals } from "../core/walkBreakdown";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import type { StepDecisionTrace, CandidateEvaluation } from "../core/trace";
import { computeHaversineMeters } from "../core/trace";
import { computeDeliveryServiceSeconds, summarizeDeliveryService } from "../core/evaluateGrouped";
import { useLabRunner } from "./hooks/useLabRunner";
import { useLabStorage } from "./hooks/useLabStorage";
import { exportExperimentPackage, importExperimentPackage } from "./importExport";
import { bboxFromPoints } from "../../../src/utils/routing/osm";
import { CACHE_COVERAGE_MARGIN_METERS, getCachedGraph, loadRoadGraph, putCachedGraph } from "../../../src/services/graphCache";
import { countPointsOutsideGraph, parseGraphSnapshot, toGraphSnapshot } from "./graphSnapshot";
import { getStoredTrafficSignals, putStoredTrafficSignals } from "./trafficSignalsStore";
import { changedTimeCostKeys, resolveTimeCosts } from "../providers/timeCostSettings";
import { computeRoadGraphFingerprint } from "../core/manifest";
import { addObservedTravelSample, getObservedTravelSamples, removeObservedTravelSample, type ObservedTravelSampleInput } from "../core/observedTravelTime";
import { FileText, Download, Copy, Check, AlertCircle } from "lucide-react";
import { generateFullLabReport } from "../core/exportReport";
import { downloadFile, downloadBinaryFile, copyToClipboard } from "./exportUtils";
import { nearestNode, type RoadGraph } from "../../../src/utils/routing/graph";
import { deriveScenarioSubset } from "../core/comparisonScope";
import { createDefaultGroupingConfig, type GroupingConfig } from "../core/grouping";
import { createRecipeSnapshot } from "../core/recipe";
import { checkRecipeCompatibility } from "../core/capabilities";
import { projectExecutableScenario } from "../core/scenario";
import { createScenarioFromPoints } from "../core/scenarioCreation";
import { isReferenceAttempt, mapAppRoutingConfigToAssumptions } from "../core/referenceEvaluation";
import { exportScenarioToRawSpreadsheet, getExportSpreadsheetFileName, isScenarioExportable } from "./exportSpreadsheet";
import { computeRulerBreakdown, DEFAULT_RULER_CALIBRATION, type RulerCalibrationConfig } from "../core/rulerBreakdown";
import { buildLocalGraphCliCommand } from "../core/localGraphCommand";

// Componentes da Bancada
import { ExperimentHeader } from "./components/ExperimentHeader";
import { ScenarioEditor } from "./components/ScenarioEditor";
import { EMPTY_LAB_SCENARIO } from "./demoScenario";
import { ScenarioMapEditor } from "./components/ScenarioMapEditor";
import { ScenarioCreatorCard, type DraftDeliveryPoint } from "./components/ScenarioCreatorCard";
import { EndpointControls } from "./components/EndpointControls";
import { GroupingControls } from "./components/GroupingControls";
import { RecipeCatalog } from "./components/RecipeCatalog";
import { FormulaEditorModal } from "./components/FormulaEditorModal";
import { ValhallaConfigModal } from "./components/ValhallaConfigModal";
import { RunControls } from "./components/RunControls";
import { LaboratoryMap } from "./components/LaboratoryMap";
import { LegInspector, type StopInspectionInfo } from "./components/LegInspector";
import { formatFriendlyAddress } from "./components/labMapPopups";
import { ComparisonTable } from "./components/ComparisonTable";
import { ObservedTravelCalibration } from "./components/ObservedTravelCalibration";
import { ExperimentHistoryModal } from "./components/ExperimentHistoryModal";
import { StepNavigator } from "./components/StepNavigator";
import { RouteDetailsList } from "./components/RouteDetailsList";
import { RouteReadingPanel } from "./components/RouteReadingPanel";

import { saveActiveLabSession, loadActiveLabSession, clearActiveLabSession, listScenarios, getScenario, loadLabAssumptions, saveLabAssumptions, saveScenario } from "./storage";

const DEFAULT_INDIVIDUAL_SELECTED: readonly string[] = Object.freeze(["nearest-neighbor-road-v1", "two-opt-directed-v1"]);
const DEFAULT_GROUPED_SELECTED: readonly string[] = Object.freeze(["nearest-neighbor-grouped-v1", "two-opt-grouped-v1"]);

export const LaboratoryPage = () => {
  const initialSession = useMemo(() => loadActiveLabSession(), []);

  // 1. Estado do Cenário e Extremos (persistidos contra navegação entre abas)
  const [baseScenario, setBaseScenario] = useState<Scenario>(() => initialSession?.scenario ?? EMPTY_LAB_SCENARIO);
  const [scopeMode, setScopeMode] = useState<ComparisonScopeMode>("universe");
  const [assumptions, setAssumptions] = useState<OperationalAssumptions>(() => loadLabAssumptions());
  const [parameterOriginNotice, setParameterOriginNotice] = useState<string | null>(null);

  // 1.0 Estado do Editor Interativo de Romaneio no Mapa
  const [isEditingScenario, setIsEditingScenario] = useState(false);
  const [excludedDeliveryIds, setExcludedDeliveryIds] = useState<Set<string>>(new Set());
  const [editingDeliveryIndex, setEditingDeliveryIndex] = useState(0);
  const [advanceDirection, setAdvanceDirection] = useState<"forward" | "backward">("forward");

  // 1.0.1 Estado da Criação Interativa de Romaneio no Mapa (TASK-RF-082)
  const [isCreatingScenario, setIsCreatingScenario] = useState(false);
  const [creationPoints, setCreationPoints] = useState<DraftDeliveryPoint[]>([]);
  const [selectedCreationIndex, setSelectedCreationIndex] = useState(0);
  const [isRulerEnabled, setIsRulerEnabled] = useState(false);
  const [rulerDistanceMeters, setRulerDistanceMeters] = useState<number | null>(null);
  const [rulerSegmentsCount, setRulerSegmentsCount] = useState(0);
  const [rulerPoints, setRulerPoints] = useState<Coordinate[]>([]);
  const [rulerPointLabels, setRulerPointLabels] = useState<string[]>([]);
  const [rulerResetKey, setRulerResetKey] = useState(0);
  const [creationScenarioTitle, setCreationScenarioTitle] = useState("Romaneio Criado no Mapa");
  const [isValidatingRoadNetwork, setIsValidatingRoadNetwork] = useState(false);
  const [networkValidationWarning, setNetworkValidationWarning] = useState<string | null>(null);
  const graphLoadRef = useRef<{ scenario: Scenario; promise: Promise<RoadGraph | null> } | null>(null);
  const scenarioIdentityRef = useRef(baseScenario);
  const graphRequestRef = useRef(0);
  // Cada troca de cenário invalida consultas assíncronas iniciadas antes dela (histórico, pacote).
  const scenarioLoadRef = useRef(0);
  useEffect(() => {
    scenarioIdentityRef.current = baseScenario;
  }, [baseScenario]);

  // Observations are local reference data and must not invalidate operational scenario identity.
  const {
    id: scenarioId,
    revision: scenarioRevision,
    title: scenarioTitle,
    importedAt: scenarioImportedAt,
    deliveries: scenarioDeliveries,
    importedOrder: scenarioImportedOrder,
    endpoints: scenarioEndpoints,
    snapshotId: scenarioSnapshotId,
    snapshotHash: scenarioSnapshotHash,
    atCodes: scenarioAtCodes,
    sourceFileName: scenarioSourceFileName,
    referenceRoute: scenarioReferenceRoute,
    stops: scenarioStops,
    parentScenarioId: scenarioParentId,
    comparisonScope: scenarioComparisonScope,
    importOrigin: scenarioImportOrigin,
    unlocatedPackageCount: scenarioUnlocatedPackageCount,
  } = baseScenario;
  const scenarioWithoutObservations = useMemo<Scenario>(
    () => ({
      id: scenarioId,
      revision: scenarioRevision,
      title: scenarioTitle,
      importedAt: scenarioImportedAt,
      deliveries: scenarioDeliveries,
      importedOrder: scenarioImportedOrder,
      endpoints: scenarioEndpoints,
      snapshotId: scenarioSnapshotId,
      snapshotHash: scenarioSnapshotHash,
      atCodes: scenarioAtCodes,
      sourceFileName: scenarioSourceFileName,
      referenceRoute: scenarioReferenceRoute,
      stops: scenarioStops,
      parentScenarioId: scenarioParentId,
      comparisonScope: scenarioComparisonScope,
      importOrigin: scenarioImportOrigin,
      unlocatedPackageCount: scenarioUnlocatedPackageCount,
    }),
    [
      scenarioId,
      scenarioRevision,
      scenarioTitle,
      scenarioImportedAt,
      scenarioDeliveries,
      scenarioImportedOrder,
      scenarioEndpoints,
      scenarioSnapshotId,
      scenarioSnapshotHash,
      scenarioAtCodes,
      scenarioSourceFileName,
      scenarioReferenceRoute,
      scenarioStops,
      scenarioParentId,
      scenarioComparisonScope,
      scenarioImportOrigin,
      scenarioUnlocatedPackageCount,
    ]
  );

  // Deriva dinamicamente o cenário ativo conforme o escopo de comparação selecionado.
  const scenario = useMemo(() => {
    if (scopeMode === "reference_subset" && scenarioWithoutObservations.referenceRoute?.coverage.isPartial) {
      try {
        return deriveScenarioSubset(scenarioWithoutObservations, scenarioWithoutObservations.referenceRoute.coverage.plannedDeliveryIds);
      } catch (err) {
        console.warn("[routing-lab] Falha ao derivar recorte da referência, mantendo universo:", err);
        return scenarioWithoutObservations;
      }
    }
    return scenarioWithoutObservations;
  }, [scenarioWithoutObservations, scopeMode]);
  const executableScenarioRef = useRef(scenario);
  useEffect(() => {
    executableScenarioRef.current = scenario;
  }, [scenario]);

  const [endpoints, setEndpoints] = useState<ScenarioEndpoints>(() => initialSession?.endpoints ?? { start: { kind: "free" }, end: { kind: "free" } });
  const [isPickingStartCoordinate, setIsPickingStartCoordinate] = useState(false);
  const [groupingConfig, setGroupingConfig] = useState<GroupingConfig>(() => createDefaultGroupingConfig(initialSession?.groupingConfig ?? { enabled: false }));

  // 1.1 Estado da Malha Viária OSM da Região
  const [roadGraph, setRoadGraph] = useState<RoadGraph | null>(null);
  const [roadGraphStatus, setRoadGraphStatus] = useState<"idle" | "loading" | "ready" | "fallback">("idle");
  const [roadGraphInfo, setRoadGraphInfo] = useState<string | null>(null);

  // 1.1.1 Calibração de Parâmetros Operacionais da Régua (TASK-RF-109)
  const [rulerCalibration, setRulerCalibration] = useState<RulerCalibrationConfig>(() => DEFAULT_RULER_CALIBRATION);

  // Decomposição temporal e espacial reativa da régua multitrecho sobre pinos de entrega selecionados (TASK-RF-108, TASK-RF-109, TASK-RF-110)
  const rulerBreakdown = useMemo(() => {
    if (!isRulerEnabled || rulerPoints.length < 2) return null;
    return computeRulerBreakdown(rulerPoints, roadGraph, {
      ...rulerCalibration,
      pointLabels: rulerPointLabels.length === rulerPoints.length ? rulerPointLabels : undefined,
    });
  }, [isRulerEnabled, rulerPoints, rulerPointLabels, roadGraph, rulerCalibration]);

  // 1.2 Estado do Motor de Rotas e Valhalla (TASK-RF-084)
  const [routingEngine, setRoutingEngine] = useState<RoutingEngineId>("local");
  const [anchorSolver, setAnchorSolver] = useState<"typescript" | "rust">("rust");
  const [valhallaStatus, setValhallaStatus] = useState<"checking" | "online" | "offline">("checking");

  // 2. Estado de Fórmulas e Registro de Receitas
  const [formula, setFormula] = useState<FormulaDefinition>(() => initialSession?.formula ?? PRESET_MODELED_TIME);
  const [customRecipes, setCustomRecipes] = useState<readonly Recipe[]>([]);
  const baseRegistry = useMemo(() => new LabRegistry(), []);

  const allRecipes = useMemo(() => {
    return [...baseRegistry.listRecipes(), ...customRecipes].filter((recipe) => recipe.id !== "imported-order-individual" && recipe.id !== "imported-order-grouped");
  }, [baseRegistry, customRecipes]);

  const [selectedRecipeIdsByMode, setSelectedRecipeIdsByMode] = useState<{
    readonly individual: readonly string[];
    readonly grouped: readonly string[];
  }>(() => {
    if (initialSession?.selectedRecipeIdsByMode) {
      return initialSession.selectedRecipeIdsByMode;
    }
    const currentMode = initialSession?.groupingConfig?.enabled ? "grouped" : "individual";
    return {
      individual: currentMode === "individual" && initialSession?.selectedRecipeIds ? initialSession.selectedRecipeIds : DEFAULT_INDIVIDUAL_SELECTED,
      grouped: currentMode === "grouped" && initialSession?.selectedRecipeIds ? initialSession.selectedRecipeIds : DEFAULT_GROUPED_SELECTED,
    };
  });

  const requestedMode: "individual" | "grouped" = groupingConfig.enabled ? "grouped" : "individual";
  const selectedRecipeIds = selectedRecipeIdsByMode[requestedMode];

  // Filtra estritamente as receitas selecionadas que são compatíveis com o modo ativo
  const executableRecipeIds = useMemo(() => {
    return selectedRecipeIds.filter((id) => {
      const recipe = allRecipes.find((r) => r.id === id);
      if (!recipe) return false;
      return checkRecipeCompatibility(recipe.capabilities, {
        requestedMode,
        objectiveFormula: recipe.objectiveFormula ?? formula,
        hasPedestrianData: true,
      }).isCompatible;
    });
  }, [selectedRecipeIds, allRecipes, requestedMode, formula]);

  const localGraphCommand = useMemo(() => buildLocalGraphCliCommand(scenario), [scenario]);

  // 3. Modais e Seleções Interativas
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isFormulaEditorOpen, setIsFormulaEditorOpen] = useState(false);
  const [isValhallaConfigOpen, setIsValhallaConfigOpen] = useState(false);
  const isValhallaCustomized = useMemo(() => {
    const current = assumptions.valhallaAdvanced ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.valhallaAdvanced;
    const def = DEFAULT_OPERATIONAL_ASSUMPTIONS.valhallaAdvanced;
    return JSON.stringify(current) !== JSON.stringify(def);
  }, [assumptions.valhallaAdvanced]);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(() => initialSession?.selectedAttemptId ?? null);
  const [selectedLegIndex, setSelectedLegIndex] = useState<number | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(() => initialSession?.currentStepIndex ?? 1);
  const [isInspectorDismissed, setIsInspectorDismissed] = useState<boolean>(false);
  const [showDiscardedCandidates, setShowDiscardedCandidates] = useState<boolean>(true);
  const [showFullRoute, setShowFullRoute] = useState<boolean>(true);
  const [showStepRoute, setShowStepRoute] = useState<boolean>(true);
  const [showWalkCircuits, setShowWalkCircuits] = useState<boolean>(true);
  const [showActiveWalkLeg, setShowActiveWalkLeg] = useState<boolean>(true);
  const [showRoadDiscarded, setShowRoadDiscarded] = useState<boolean>(false);
  const [showStraightDiscarded, setShowStraightDiscarded] = useState<boolean>(false);
  const [pinNumberingMode, setPinNumberingMode] = useState<"route" | "original">("route");
  const [intentionalLegNavigationTrigger, setIntentionalLegNavigationTrigger] = useState<number>(0);
  const [expandedStopIds, setExpandedStopIds] = useState<ReadonlySet<string>>(new Set());

  const handleToggleExpandStop = useCallback((stopId: string) => {
    setExpandedStopIds((prev) => {
      const next = new Set(prev);
      if (next.has(stopId)) {
        next.delete(stopId);
      } else {
        next.add(stopId);
      }
      return next;
    });
  }, []);

  // 4. Persistência Isolada
  const { savedRuns, isLoading: isLoadingHistory, isQuotaExceeded, persistRun, removeRun } = useLabStorage();

  // 5. Motor de Execução (Web Worker)
  const runnerOptions = useMemo(
    () => ({
      onRunCompleted: (manifest: import("../core/manifest").LabRunManifest) => {
        void persistRun(manifest).catch((err) => console.warn("[routing-lab] Falha ao salvar rodada:", err));
      },
    }),
    [persistRun]
  );
  const labRunner = useLabRunner(runnerOptions);

  const hasRestoredSessionRef = useRef(false);

  // Restaura manifesto salvo da sessão ativa apenas uma vez na montagem inicial
  useEffect(() => {
    if (!hasRestoredSessionRef.current) {
      hasRestoredSessionRef.current = true;
      if (initialSession?.manifest) {
        labRunner.setManifest(initialSession.manifest);
      }
    }
  }, [initialSession, labRunner]);

  // Persiste a sessão ativa continuamente para não perder estado ao trocar de abas
  useEffect(() => {
    saveActiveLabSession({
      scenario: baseScenario.observedTravelPaths ? { ...scenario, observedTravelPaths: baseScenario.observedTravelPaths } : scenario,
      endpoints,
      groupingConfig,
      formula,
      selectedRecipeIds,
      selectedRecipeIdsByMode,
      manifest: labRunner.manifest,
      selectedAttemptId,
      currentStepIndex,
      customRecipes: customRecipes.map(createRecipeSnapshot),
    });
  }, [
    scenario,
    baseScenario.observedTravelPaths,
    endpoints,
    groupingConfig,
    formula,
    selectedRecipeIds,
    selectedRecipeIdsByMode,
    labRunner.manifest,
    selectedAttemptId,
    currentStepIndex,
    customRecipes,
  ]);

  // 6. Handlers de Ações
  const handleToggleRecipe = (recipeId: string) => {
    setSelectedRecipeIdsByMode((prev) => {
      const currentList = prev[requestedMode];
      const nextList = currentList.includes(recipeId) ? currentList.filter((id) => id !== recipeId) : [...currentList, recipeId];
      return {
        ...prev,
        [requestedMode]: nextList,
      };
    });
  };

  const handleSelectAllRecipes = (compatibleIds?: readonly string[]) => {
    setSelectedRecipeIdsByMode((prev) => {
      const targetList = compatibleIds ?? (requestedMode === "grouped" ? DEFAULT_GROUPED_SELECTED : allRecipes.map((r) => r.id));
      return {
        ...prev,
        [requestedMode]: targetList,
      };
    });
  };

  const handleDeselectAllRecipes = () => {
    setSelectedRecipeIdsByMode((prev) => ({
      ...prev,
      [requestedMode]: [],
    }));
  };

  const handleSaveCustomRecipe = (newRecipe: Recipe) => {
    setCustomRecipes((prev) => [...prev, newRecipe]);
    setSelectedRecipeIdsByMode((prev) => ({
      ...prev,
      [requestedMode]: [...prev[requestedMode], newRecipe.id],
    }));
  };

  const handleDeleteCustomRecipe = (recipeId: string) => {
    setCustomRecipes((prev) => prev.filter((r) => r.id !== recipeId));
    setSelectedRecipeIdsByMode((prev) => ({
      individual: prev.individual.filter((id) => id !== recipeId),
      grouped: prev.grouped.filter((id) => id !== recipeId),
    }));
  };

  const handleToggleScope = useCallback(
    (newMode: ComparisonScopeMode) => {
      setScopeMode(newMode);
      labRunner.resetRun();
      setSelectedAttemptId(null);
      setSelectedLegIndex(null);
      setCurrentStepIndex(1);
    },
    [labRunner]
  );

  const handleResetSession = () => {
    clearActiveLabSession();
    labRunner.resetRun();
    labRunner.clearReference();
    const defaultScenario = EMPTY_LAB_SCENARIO;
    scenarioLoadRef.current++;
    graphRequestRef.current++;
    setBaseScenario(defaultScenario);
    scenarioIdentityRef.current = defaultScenario;
    setRoadGraph(null);
    setRoadGraphStatus("idle");
    setRoadGraphInfo(null);
    setIsEditingScenario(false);
    setExcludedDeliveryIds(new Set());
    setEditingDeliveryIndex(0);

    setScopeMode("universe");
    setEndpoints({ start: { kind: "free" }, end: { kind: "free" } });
    setGroupingConfig(createDefaultGroupingConfig({ enabled: false }));
    setFormula(PRESET_MODELED_TIME);
    setSelectedRecipeIdsByMode({
      individual: DEFAULT_INDIVIDUAL_SELECTED,
      grouped: DEFAULT_GROUPED_SELECTED,
    });
    setSelectedAttemptId(null);
    setSelectedLegIndex(null);
    setCurrentStepIndex(1);
  };

  const loadGraphForScenario = useCallback((scen: Scenario, forceDownload = false): Promise<RoadGraph | null> => {
    if (!forceDownload && graphLoadRef.current?.scenario === scen) return graphLoadRef.current.promise;
    const promise = (async (): Promise<RoadGraph | null> => {
      const requestId = ++graphRequestRef.current;
      setRoadGraph(null);
      if (!scen.deliveries || scen.deliveries.length === 0) {
        setRoadGraph(null);
        setRoadGraphStatus("idle");
        setRoadGraphInfo(null);
        return null;
      }

      const coords = scen.deliveries.map((d) => ({
        lat: d.coordinate.lat,
        lng: d.coordinate.lng,
      }));
      const bbox = bboxFromPoints(coords, 600);
      if (!bbox) return null;
      // A malha em cache serve se cobrir as entregas com folga menor; a de 600 m vale para o download (TASK-BG-090).
      const coverage = bboxFromPoints(coords, CACHE_COVERAGE_MARGIN_METERS) ?? undefined;

      setRoadGraphStatus("loading");
      setRoadGraphInfo("Verificando malha viária...");

      try {
        if (!forceDownload) {
          const cached = await getCachedGraph(bbox, { coverage });
          if (requestId !== graphRequestRef.current) return null;
          if (cached && cached.coords.size > 0) {
            setRoadGraph(cached);
            setRoadGraphStatus("ready");
            setRoadGraphInfo(`Malha OSM em cache (${cached.coords.size} nós viários)`);
            return cached;
          }
        }

        setRoadGraphInfo("Baixando malha viária do OpenStreetMap...");
        const result = await loadRoadGraph(bbox, { coverage });
        if (requestId !== graphRequestRef.current) return null;
        if (result.graph && result.graph.coords.size > 0) {
          setRoadGraph(result.graph);
          setRoadGraphStatus("ready");
          setRoadGraphInfo(`Malha OSM pronta (${result.graph.coords.size} nós viários)`);
          return result.graph;
        } else {
          setRoadGraph(null);
          setRoadGraphStatus("fallback");
          setRoadGraphInfo(result.error ? `Sem malha OSM (${result.error}). Modo sintético ativo.` : "Nenhuma rua encontrada na região. Modo sintético ativo.");
          return null;
        }
      } catch (err) {
        if (requestId !== graphRequestRef.current) return null;
        console.warn("[routing-lab] Falha ao carregar malha viária OSM:", err);
        setRoadGraph(null);
        setRoadGraphStatus("fallback");
        setRoadGraphInfo("Falha ao baixar malha OSM. Modo sintético ativo.");
        return null;
      }
    })();
    graphLoadRef.current = { scenario: scen, promise };
    return promise;
  }, []);

  useEffect(() => {
    void loadGraphForScenario(scenario);
  }, [scenario, loadGraphForScenario]);

  /** Salva a malha da rodada com os semáforos guardados para ela (TASK-BG-089). */
  const handleSaveRoadGraph = useCallback(async () => {
    if (!roadGraph) return;
    const signalIds = await getStoredTrafficSignals(computeRoadGraphFingerprint(roadGraph));
    const snapshot = toGraphSnapshot(roadGraph, {
      routingEngine,
      assumptions,
      timeCosts: resolveTimeCosts(assumptions.timeCosts),
      ...(signalIds ? { trafficSignals: { source: "stored", ids: signalIds } } : {}),
    });
    downloadFile(`malha-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, JSON.stringify(snapshot), "application/json");
  }, [roadGraph, routingEngine, assumptions]);

  /** Carrega uma malha salva e a usa na rodada, sem a Overpass (TASK-BG-089). */
  const handleLoadRoadGraphFile = useCallback(
    async (file: File) => {
      const parsed = parseGraphSnapshot(await file.text());
      if (!parsed.ok) {
        setRoadGraphInfo(`Arquivo de malha recusado: ${parsed.error}`);
        return;
      }
      // Descarta um download da Overpass em andamento: a malha do arquivo vence.
      graphRequestRef.current++;
      const { graph } = parsed;
      if (parsed.trafficSignalIds) await putStoredTrafficSignals(parsed.fingerprint, parsed.trafficSignalIds);
      // O app também aproveita a malha, pelo retângulo dos próprios nós.
      const lats = [...graph.coords.values()].map((c) => c.lat);
      const lngs = [...graph.coords.values()].map((c) => c.lng);
      void putCachedGraph({ south: Math.min(...lats), west: Math.min(...lngs), north: Math.max(...lats), east: Math.max(...lngs) }, graph);

      const outside = countPointsOutsideGraph(
        graph,
        scenario.deliveries.map((d) => d.coordinate),
        100
      );
      const notes = [
        parsed.trafficSignalIds ? `${parsed.trafficSignalIds.length} semáforos` : "sem semáforos",
        ...(parsed.fingerprintMatches ? [] : ["impressão digital diferente da gravada no arquivo"]),
        ...(outside > 0 ? [`${outside} entrega(s) fora da área da malha`] : []),
      ];
      setRoadGraph(graph);
      setRoadGraphStatus("ready");
      setRoadGraphInfo(`Malha carregada de arquivo (${graph.coords.size} nós viários; ${notes.join("; ")})`);
      graphLoadRef.current = { scenario, promise: Promise.resolve(graph) };
    },
    [scenario]
  );

  const referenceFormulaRef = useRef(formula);
  useEffect(() => {
    referenceFormulaRef.current = formula;
  }, [formula]);

  useEffect(() => {
    let active = true;
    let lastLoggedStatus: string | null = null;
    const checkValhalla = async () => {
      try {
        const res = await fetch("http://127.0.0.1:8002/status", { method: "GET" }).catch(() => null);
        if (!active) return;
        const isOnline = Boolean(res && res.ok);
        const newStatus = isOnline ? "online" : "offline";
        setValhallaStatus(newStatus);
        if (lastLoggedStatus !== newStatus) {
          lastLoggedStatus = newStatus;
          if (isOnline) {
            console.info("[routing-lab] Conexão com Valhalla local (http://127.0.0.1:8002): ONLINE e pronto para uso.");
          } else {
            console.info("[routing-lab] Conexão com Valhalla local (http://127.0.0.1:8002): OFFLINE (serviço não detectado).");
          }
        }
      } catch {
        if (!active) return;
        setValhallaStatus("offline");
        if (lastLoggedStatus !== "offline") {
          lastLoggedStatus = "offline";
          console.info("[routing-lab] Conexão com Valhalla local (http://127.0.0.1:8002): OFFLINE (erro de requisição).");
        }
      }
    };
    void checkValhalla();
    const interval = setInterval(() => void checkValhalla(), 10000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const { evaluateReference, clearReference } = labRunner;
  useEffect(() => {
    if (labRunner.manifest || labRunner.status === "running") return;
    if (!scenario.referenceRoute) {
      clearReference();
      return;
    }
    evaluateReference({
      scenario: projectExecutableScenario(scenario),
      reference: scenario.referenceRoute,
      roadGraph,
      roadGraphFingerprint:
        routingEngine === "valhalla" ? "valhalla:local" : roadGraph ? `${computeRoadGraphFingerprint(roadGraph)}${routingEngine === "local-time" ? ":time" : ""}` : "synthetic_geodesic_v1",
      formula: referenceFormulaRef.current,
      assumptions,
      endpoints,
      groupingConfig,
      routingEngine,
    });
  }, [scenario, roadGraph, assumptions, endpoints, groupingConfig, routingEngine, evaluateReference, clearReference, labRunner.manifest, labRunner.status]);

  const handleSelectScenario = useCallback(
    (newScen: Scenario) => {
      clearActiveLabSession();
      scenarioLoadRef.current++;
      setBaseScenario(newScen);
      scenarioIdentityRef.current = newScen;
      graphRequestRef.current++;
      setRoadGraph(null);
      labRunner.clearReference();
      const mapped = mapAppRoutingConfigToAssumptions(newScen.referenceRoute?.sourceRoute?.config, assumptions);
      if (mapped.applied.length) {
        setAssumptions(mapped.assumptions);
        saveLabAssumptions(mapped.assumptions);
        setParameterOriginNotice("Parâmetros do app carregados do JSON; os parâmetros exclusivos do laboratório foram mantidos.");
      } else setParameterOriginNotice(null);
      setScopeMode("universe");
      labRunner.resetRun();
      setSelectedAttemptId(null);
      setSelectedLegIndex(null);
      setCurrentStepIndex(1);
      setEndpoints(
        newScen.importOrigin === "configured-route"
          ? { start: newScen.referenceRoute?.startEndpoint ?? { kind: "free" }, end: { kind: "free" } }
          : (newScen.endpoints ?? { start: { kind: "free" }, end: { kind: "free" } })
      );
      setGroupingConfig(createDefaultGroupingConfig({ enabled: false }));
      setIsEditingScenario(false);
      setExcludedDeliveryIds(new Set());
      setEditingDeliveryIndex(0);
      setIsCreatingScenario(false);
      setCreationPoints([]);
      setSelectedCreationIndex(0);
      setIsRulerEnabled(false);
      setRulerDistanceMeters(null);
      setNetworkValidationWarning(null);
      setIsValidatingRoadNetwork(false);
    },
    [labRunner, assumptions]
  );

  const handleToggleEditingScenario = useCallback(() => {
    setIsEditingScenario((prev) => {
      const next = !prev;
      if (next) {
        setIsCreatingScenario(false);
        setCreationPoints([]);
        setSelectedCreationIndex(0);
        setIsRulerEnabled(false);
        setRulerDistanceMeters(null);
        setNetworkValidationWarning(null);
        setIsValidatingRoadNetwork(false);
        setExcludedDeliveryIds(new Set());
        setEditingDeliveryIndex(0);
      }
      return next;
    });
  }, []);

  const handleToggleExcludeDelivery = useCallback((deliveryId: string) => {
    setExcludedDeliveryIds((prev) => {
      const next = new Set(prev);
      if (next.has(deliveryId)) {
        next.delete(deliveryId);
      } else {
        next.add(deliveryId);
      }
      return next;
    });
  }, []);

  const handlePruneToLimit = useCallback(
    (limit: number) => {
      setExcludedDeliveryIds((prev) => {
        const next = new Set(prev);
        baseScenario.deliveries.forEach((d, idx) => {
          if (idx >= limit) {
            next.add(d.id);
          }
        });
        return next;
      });
    },
    [baseScenario.deliveries]
  );

  const handleCancelEditingScenario = useCallback(() => {
    setIsEditingScenario(false);
    setExcludedDeliveryIds(new Set());
    setEditingDeliveryIndex(0);
  }, []);

  const handleSaveEditedScenario = useCallback(async () => {
    const activeDeliveryIds = baseScenario.deliveries.filter((d) => !excludedDeliveryIds.has(d.id)).map((d) => d.id);

    if (activeDeliveryIds.length < 2) {
      alert("O romaneio deve conter pelo menos 2 entregas ativas para ser roteirizado.");
      return;
    }

    // Se algum extremo fixado foi excluído, reverte para 'free'
    let currentEndpoints = endpoints;
    if (endpoints.start.kind === "fixedDelivery" && endpoints.start.deliveryId && excludedDeliveryIds.has(endpoints.start.deliveryId)) {
      currentEndpoints = {
        ...endpoints,
        start: { kind: "free" },
      };
      setEndpoints(currentEndpoints);
    }
    if (endpoints.end.kind === "fixedDelivery" && endpoints.end.deliveryId && excludedDeliveryIds.has(endpoints.end.deliveryId)) {
      currentEndpoints = {
        ...currentEndpoints,
        end: { kind: "free" },
      };
      setEndpoints(currentEndpoints);
    }

    const cleanTitle = baseScenario.title
      .replace(/\s*\(\d+\s*paradas?[^)]*\)/gi, "")
      .replace(/\s*\(\d+\s*pacotes?[^)]*\)/gi, "")
      .replace(/\s*\(Editado[^)]*\)/gi, "")
      .replace(/\s*\[Recorte[^\]]*\]/gi, "")
      .trim();
    const newScenarioId = `scen_edited_${Date.now()}`;
    const newScenarioTitle = `${cleanTitle} (Editado - ${activeDeliveryIds.length} paradas)`;

    const sanitizedSourceScenario: Scenario = {
      ...baseScenario,
      endpoints: currentEndpoints,
    };

    const newScenario = deriveScenarioSubset(sanitizedSourceScenario, activeDeliveryIds, {
      id: newScenarioId,
      title: newScenarioTitle,
      scopeLabel: `Romaneio Editado (${activeDeliveryIds.length} paradas)`,
    });

    try {
      await saveScenario(newScenario);
    } catch (err) {
      console.warn("[routing-lab] Aviso ao persistir cenário editado no IndexedDB:", err);
    }

    setBaseScenario(newScenario);
    scenarioIdentityRef.current = newScenario;
    setIsEditingScenario(false);
    setExcludedDeliveryIds(new Set());
    setEditingDeliveryIndex(0);

    labRunner.resetRun();
    setSelectedAttemptId(null);
    setSelectedLegIndex(null);
    setCurrentStepIndex(1);
    console.info(`[routing-lab] Romaneio editado ativado com sucesso: "${newScenarioTitle}" (${activeDeliveryIds.length} entregas ativas).`);
  }, [baseScenario, excludedDeliveryIds, endpoints, labRunner]);

  // Handlers para Criação de Romaneio do Zero (TASK-RF-082)
  const handleStartCreatingScenario = useCallback(() => {
    // Ao clicar em Criar Romaneio, descarta imediatamente qualquer romaneio ou JSON em uso (invariante de romaneio único)
    clearActiveLabSession();
    labRunner.resetRun();
    labRunner.clearReference();
    const defaultScenario = EMPTY_LAB_SCENARIO;
    scenarioLoadRef.current++;
    graphRequestRef.current++;
    setBaseScenario(defaultScenario);
    scenarioIdentityRef.current = defaultScenario;
    setRoadGraph(null);
    setRoadGraphStatus("idle");
    setRoadGraphInfo(null);
    setEndpoints({ start: { kind: "free" }, end: { kind: "free" } });
    setGroupingConfig(createDefaultGroupingConfig({ enabled: false }));
    setScopeMode("universe");
    setExcludedDeliveryIds(new Set());
    setEditingDeliveryIndex(0);
    setIsEditingScenario(false);
    setSelectedAttemptId(null);
    setSelectedLegIndex(null);
    setCurrentStepIndex(1);

    setIsCreatingScenario(true);
    setCreationPoints([]);
    setSelectedCreationIndex(0);
    setIsRulerEnabled(false);
    setRulerDistanceMeters(null);
    setCreationScenarioTitle("Romaneio Criado no Mapa");
    setNetworkValidationWarning(null);
    setIsValidatingRoadNetwork(false);
  }, [labRunner]);

  const handleCancelCreationScenario = useCallback(() => {
    setIsCreatingScenario(false);
    setCreationPoints([]);
    setSelectedCreationIndex(0);
    setIsRulerEnabled(false);
    setRulerDistanceMeters(null);
    setRulerSegmentsCount(0);
    setRulerPoints([]);
    setRulerPointLabels([]);
    setNetworkValidationWarning(null);
    setIsValidatingRoadNetwork(false);
  }, []);

  const handleToggleRuler = useCallback((enabled: boolean) => {
    setIsRulerEnabled(enabled);
    if (!enabled) {
      setRulerDistanceMeters(null);
      setRulerSegmentsCount(0);
      setRulerPoints([]);
      setRulerPointLabels([]);
    }
  }, []);

  const handleClearRuler = useCallback(() => {
    setRulerDistanceMeters(null);
    setRulerSegmentsCount(0);
    setRulerPoints([]);
    setRulerPointLabels([]);
    setRulerResetKey((prev) => prev + 1);
  }, []);

  const handleRulerDistanceChange = useCallback((distanceMeters: number | null) => {
    setRulerDistanceMeters(distanceMeters);
  }, []);

  const handleAddCreationPoint = useCallback((coord: Coordinate) => {
    setCreationPoints((prev) => {
      const nextIndex = prev.length + 1;
      const defaultAddress = `Rua Residencial ${nextIndex}, ${nextIndex}, Apto ${nextIndex * 10}`;
      const newPoint: DraftDeliveryPoint = {
        id: `draft_pt_${Date.now()}_${nextIndex}`,
        lat: coord.lat,
        lng: coord.lng,
        locationType: "RESIDENTIAL",
        address: defaultAddress,
      };
      const next = [...prev, newPoint];
      setSelectedCreationIndex(next.length - 1);
      return next;
    });
    setNetworkValidationWarning(null);
    setRulerDistanceMeters(null);
  }, []);

  const handleToggleCreationPointType = useCallback((index: number) => {
    setCreationPoints((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const point = prev[index];
      const nextType = point.locationType === "RESIDENTIAL" ? "COMMERCIAL" : "RESIDENTIAL";
      const isCommercial = nextType === "COMMERCIAL";
      const autoAddress = isCommercial ? `Rua Comercial ${index + 1}, ${index + 1}, Loja ${index + 1}` : `Rua Residencial ${index + 1}, ${index + 1}, Apto ${(index + 1) * 10}`;
      const address = point.address.startsWith("Rua Residencial") || point.address.startsWith("Rua Comercial") || point.address.startsWith("Ponto Marcado") ? autoAddress : point.address;
      const updated = [...prev];
      updated[index] = { ...point, locationType: nextType, address };
      return updated;
    });
  }, []);

  const handleRemoveCreationPoint = useCallback(
    (index: number) => {
      const removesLastPoint = creationPoints.length === 1 && index === 0;
      setCreationPoints((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        const next = prev.filter((_, i) => i !== index);
        setSelectedCreationIndex((curr) => Math.max(0, Math.min(curr, next.length - 1)));
        return next;
      });
      setNetworkValidationWarning(null);
      setRulerDistanceMeters(null);
      if (removesLastPoint) setIsRulerEnabled(false);
    },
    [creationPoints]
  );

  const handleClearAllCreationPoints = useCallback(() => {
    setCreationPoints([]);
    setSelectedCreationIndex(0);
    setIsRulerEnabled(false);
    setRulerDistanceMeters(null);
    setNetworkValidationWarning(null);
  }, []);

  const handleUpdateCreationPointCoordinate = useCallback((index: number, coordinate: Coordinate) => {
    setCreationPoints((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const updated = [...prev];
      const current = updated[index];
      updated[index] = {
        ...current,
        lat: coordinate.lat,
        lng: coordinate.lng,
      };
      return updated;
    });
  }, []);

  const handleSaveCreatedScenario = useCallback(async () => {
    if (creationPoints.length < 2) {
      alert("O romaneio deve conter pelo menos 2 pontos para ser salvo e roteirizado.");
      return;
    }

    setIsValidatingRoadNetwork(true);
    setNetworkValidationWarning(null);

    const coords = creationPoints.map((p) => ({ lat: p.lat, lng: p.lng }));
    const bbox = bboxFromPoints(coords, 600);
    const coverage = bboxFromPoints(coords, CACHE_COVERAGE_MARGIN_METERS) ?? undefined;
    if (!bbox) {
      setNetworkValidationWarning("Não foi possível calcular a área de cobertura dos pontos.");
      setIsValidatingRoadNetwork(false);
      return;
    }

    let graph: RoadGraph | null = null;
    try {
      const cached = await getCachedGraph(bbox, { coverage });
      if (cached && cached.coords.size > 0) {
        graph = cached;
      } else {
        const result = await loadRoadGraph(bbox, { coverage });
        graph = result.graph ?? null;
      }
    } catch (err) {
      console.warn("[routing-lab] Erro ao consultar malha viária OSM para validação:", err);
    }

    if (!graph || graph.coords.size === 0) {
      setNetworkValidationWarning("Não foi possível carregar a malha viária OSM da região. Verifique sua conexão com a internet.");
      setIsValidatingRoadNetwork(false);
      return;
    }

    const unreachablePoints: number[] = [];
    creationPoints.forEach((pt, idx) => {
      const nearest = nearestNode(graph!, { lat: pt.lat, lng: pt.lng });
      if (!nearest.node || nearest.dist > 250) {
        unreachablePoints.push(idx + 1);
      }
    });

    if (unreachablePoints.length > 0) {
      setNetworkValidationWarning(
        `Atenção: Os pontos #${unreachablePoints.join(", #")} estão a mais de 250m de qualquer via navegável mapeada no OpenStreetMap. Reposicione ou remova os pontos isolados para continuar.`
      );
      setIsValidatingRoadNetwork(false);
      return;
    }

    const cleanTitle = creationScenarioTitle.trim() || `Romaneio Criado (${creationPoints.length} paradas)`;
    let newScenario: Scenario;
    try {
      newScenario = createScenarioFromPoints({
        id: `custom_scen_${Date.now()}`,
        title: cleanTitle,
        importedAt: new Date().toISOString(),
        points: creationPoints,
      });
    } catch (error) {
      setNetworkValidationWarning(error instanceof Error ? error.message : "Não foi possível criar o romaneio.");
      setIsValidatingRoadNetwork(false);
      return;
    }

    try {
      await saveScenario(newScenario);
    } catch (err) {
      console.warn("[routing-lab] Aviso ao persistir cenário criado no IndexedDB:", err);
    }

    clearActiveLabSession();
    scenarioLoadRef.current++;
    setBaseScenario(newScenario);
    scenarioIdentityRef.current = newScenario;
    setEndpoints({ start: { kind: "free" }, end: { kind: "free" } });
    setGroupingConfig(createDefaultGroupingConfig({ enabled: false }));
    setScopeMode("universe");
    labRunner.resetRun();
    labRunner.clearReference();
    setSelectedAttemptId(null);
    setSelectedLegIndex(null);
    setCurrentStepIndex(1);

    setIsCreatingScenario(false);
    setCreationPoints([]);
    setSelectedCreationIndex(0);
    setIsRulerEnabled(false);
    setRulerDistanceMeters(null);
    setNetworkValidationWarning(null);
    setIsValidatingRoadNetwork(false);
  }, [creationPoints, creationScenarioTitle, labRunner]);

  const handleExportSpreadsheet = useCallback(() => {
    if (!isScenarioExportable(scenario)) return;
    const bytes = exportScenarioToRawSpreadsheet(scenario);
    const fileName = getExportSpreadsheetFileName(scenario);
    downloadBinaryFile(fileName, bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }, [scenario]);

  const handleSetStartEndpoint = useCallback((deliveryId: string) => {
    setEndpoints((prev) => ({
      ...prev,
      start: { kind: "fixedDelivery", deliveryId },
      end: prev.end.kind === "returnToOrigin" ? { kind: "free" } : prev.end,
    }));
  }, []);

  const handleSetExternalStartCoordinate = useCallback((coord: Coordinate) => {
    setEndpoints((prev) => ({
      ...prev,
      start: {
        kind: "externalCoordinate",
        externalCoordinate: coord,
      },
    }));
  }, []);

  const handleClearStartEndpoint = useCallback(() => {
    setEndpoints((prev) => ({
      ...prev,
      start: {
        kind: "free",
      },
      end: prev.end.kind === "returnToOrigin" ? { kind: "free" } : prev.end,
    }));
  }, []);

  const handleStartRun = async () => {
    if (scenario.deliveries.length === 0) {
      alert("Nenhum romaneio carregado. Importe uma planilha ou crie entregas no mapa antes de executar.");
      return;
    }

    if (executableRecipeIds.length === 0) {
      console.warn("[routing-lab] Tentativa de execução bloqueada: nenhuma receita compatível selecionada.");
      return;
    }

    const runId = `run_${new Date().toISOString().replace(/[:.]/g, "-")}`;
    console.info(`[routing-lab] Preparando rodada "${runId}" para o cenário "${scenario.title}" (motor="${routingEngine}", ${executableRecipeIds.length} receitas)...`);

    const runScenario = scenario;
    const currentGraph = await loadGraphForScenario(runScenario);
    if (executableScenarioRef.current !== runScenario) return;

    let fingerprint = "synthetic_geodesic_v1";
    if (scenarioIdentityRef.current !== baseScenario) return;
    if (currentGraph && currentGraph.coords && currentGraph.coords.size > 0) {
      fingerprint = computeRoadGraphFingerprint(currentGraph);
      console.info(`[routing-lab] Rodada com malha viária OSM (${currentGraph.coords.size} nós). Fingerprint: ${fingerprint.slice(0, 8)}...`);
    } else {
      console.info("[routing-lab] Nenhuma malha viária OSM disponível. O executor utilizará o provedor sintético/geodésico estimado.");
    }

    if (routingEngine === "local-time") {
      const changed = changedTimeCostKeys(assumptions.timeCosts);
      console.info(`[routing-lab] A* por tempo: ${changed.length === 0 ? "custos padrão" : `${changed.length} custo(s) alterado(s): ${changed.join(", ")}`}.`);
    }

    labRunner.startRun({
      runId,
      scenario: projectExecutableScenario(scenario),
      reference: baseScenario.referenceRoute,
      roadGraphFingerprint: routingEngine === "valhalla" ? "valhalla:local" : routingEngine === "local-time" ? `${fingerprint}:time` : fingerprint,
      recipeIds: executableRecipeIds,
      customRecipes: customRecipes.map(createRecipeSnapshot),
      groupingConfig,
      formula,
      endpoints,
      roadGraph: currentGraph,
      assumptions,
      routingEngine,
      anchorSolver,
    });
  };

  const handleExportCurrentRun = () => {
    if (!labRunner.manifest) return;
    const currentScenario = baseScenario.observedTravelPaths ? { ...scenario, observedTravelPaths: baseScenario.observedTravelPaths } : scenario;
    const pkgJson = exportExperimentPackage(labRunner.manifest, currentScenario);

    const blob = new Blob([pkgJson], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `experimento-${labRunner.manifest.runId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportHistoryRun = (manifestToExport: typeof labRunner.manifest) => {
    if (!manifestToExport) return;
    const targetScenario = manifestToExport.scenario ?? scenario;
    const pkgJson = exportExperimentPackage(manifestToExport, targetScenario);

    const blob = new Blob([pkgJson], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `experimento-${manifestToExport.runId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPackage = async (file: File) => {
    const loadToken = ++scenarioLoadRef.current;
    try {
      const text = await file.text();
      const pkg = importExperimentPackage(text);
      if (loadToken !== scenarioLoadRef.current) return;

      // Carrega para o estado atual
      setBaseScenario(pkg.scenario);
      scenarioIdentityRef.current = pkg.scenario;
      graphRequestRef.current++;
      setRoadGraph(null);
      labRunner.clearReference();
      setScopeMode(pkg.scenario.importOrigin === "configured-route" ? "universe" : (pkg.scenario.comparisonScope?.mode ?? "universe"));
      setFormula(pkg.manifest.formula);
      if (pkg.manifest.endpoints) {
        setEndpoints(pkg.manifest.endpoints);
      }
      if (pkg.manifest.groupingConfig) {
        setGroupingConfig(createDefaultGroupingConfig(pkg.manifest.groupingConfig));
      }
      setSelectedAttemptId(null);
      setSelectedLegIndex(null);
      setCurrentStepIndex(1);
      labRunner.setManifest(pkg.manifest);
      await persistRun(pkg.manifest);
      setIsHistoryOpen(false);
      alert(`Pacote "${file.name}" importado e verificado com integridade SHA-256.`);
    } catch (err) {
      alert(`Falha ao importar pacote: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleSelectLeg = useCallback((_leg: RouteLeg, index: number) => {
    setSelectedLegIndex(index);
    setCurrentStepIndex(index + 1);
    setIsInspectorDismissed(false);
  }, []);

  const displayedAttempts = useMemo(() => {
    if (labRunner.manifest) return labRunner.manifest.attempts;
    return labRunner.referenceAttempt ? [...labRunner.completedAttempts, labRunner.referenceAttempt] : labRunner.completedAttempts;
  }, [labRunner.manifest, labRunner.completedAttempts, labRunner.referenceAttempt]);
  const activeAttemptId =
    selectedAttemptId && displayedAttempts.some((a) => a.attemptId === selectedAttemptId) ? selectedAttemptId : (displayedAttempts.find((a) => a.status === "completed")?.attemptId ?? null);
  const focusedAttempt = displayedAttempts.find((a) => a.attemptId === activeAttemptId) ?? null;
  const reference = displayedAttempts.find(isReferenceAttempt) ?? null;

  const totalLegs = focusedAttempt?.legs?.length ?? 0;

  const activeLegIndex = useMemo(() => {
    if (totalLegs === 0) return null;
    if (selectedLegIndex !== null) {
      return Math.max(0, Math.min(selectedLegIndex, totalLegs - 1));
    }
    const stepIdx = currentStepIndex ? currentStepIndex - 1 : 0;
    return Math.max(0, Math.min(stepIdx, totalLegs - 1));
  }, [totalLegs, selectedLegIndex, currentStepIndex]);

  const activeLeg = useMemo(() => {
    if (activeLegIndex === null || !focusedAttempt?.legs) return null;
    return focusedAttempt.legs[activeLegIndex] ?? null;
  }, [activeLegIndex, focusedAttempt]);

  const handleSaveObservedTravelSample = useCallback(
    async (sample: ObservedTravelSampleInput) => {
      if (!activeLeg) throw new Error("Não há trecho ativo para associar a medição.");
      const updatedScenario: Scenario = {
        ...baseScenario,
        observedTravelPaths: addObservedTravelSample(baseScenario.observedTravelPaths, activeLeg, sample),
      };
      await saveScenario(updatedScenario);
      setBaseScenario(updatedScenario);
      scenarioIdentityRef.current = updatedScenario;
    },
    [activeLeg, baseScenario]
  );

  const handleDeleteObservedTravelSample = useCallback(
    async (measurementId: string) => {
      if (!activeLeg) return;
      const remaining = removeObservedTravelSample(baseScenario.observedTravelPaths, activeLeg, measurementId);
      const updatedScenario: Scenario = { ...baseScenario, observedTravelPaths: remaining.length > 0 ? remaining : undefined };
      await saveScenario(updatedScenario);
      setBaseScenario(updatedScenario);
      scenarioIdentityRef.current = updatedScenario;
    },
    [activeLeg, baseScenario]
  );

  const handlePrevLeg = useCallback(() => {
    if (activeLegIndex !== null && activeLegIndex > 0) {
      const prevIdx = activeLegIndex - 1;
      setSelectedLegIndex(prevIdx);
      setCurrentStepIndex(prevIdx + 1);
      setIntentionalLegNavigationTrigger((prev) => prev + 1);
    }
  }, [activeLegIndex]);

  const handleNextLeg = useCallback(() => {
    if (activeLegIndex !== null && totalLegs > 0 && activeLegIndex < totalLegs - 1) {
      const nextIdx = activeLegIndex + 1;
      setSelectedLegIndex(nextIdx);
      setCurrentStepIndex(nextIdx + 1);
      setIntentionalLegNavigationTrigger((prev) => prev + 1);
    }
  }, [activeLegIndex, totalLegs]);

  // Estado de inspeção de parada focada e navegação interna entre endereços
  const [focusedStopId, setFocusedStopId] = useState<string | null>(null);
  const [focusedAddressIndex, setFocusedAddressIndex] = useState<number>(0);

  const destStopForLeg = useMemo(() => {
    const toId = activeLeg?.toDeliveryId;
    if (!toId || !focusedAttempt?.stops) return null;
    return focusedAttempt.stops.find((s) => s.id === toId || s.deliveryIds.includes(toId)) ?? null;
  }, [activeLeg, focusedAttempt]);

  const focusedStopInfo = useMemo<StopInspectionInfo | null>(() => {
    if (!focusedStopId || !focusedAttempt?.stops) return null;
    const rawStopIndex = focusedAttempt.stops.findIndex((s) => s.id === focusedStopId);
    if (rawStopIndex === -1) return null;
    const stop = focusedAttempt.stops[rawStopIndex];

    const routeOrder = focusedAttempt.routeSequence
      ? focusedAttempt.routeSequence.indexOf(stop.id) !== -1
        ? focusedAttempt.routeSequence.indexOf(stop.id) + 1
        : focusedAttempt.routeSequence.indexOf(stop.deliveryIds[0]) !== -1
          ? focusedAttempt.routeSequence.indexOf(stop.deliveryIds[0]) + 1
          : undefined
      : undefined;
    const stopSeqNumber = routeOrder ?? stop.importedSequence ?? rawStopIndex + 1;

    const totalWalkLegs = stop.deliveryIds.length + 1;
    const addrIdx = Math.min(Math.max(0, focusedAddressIndex), Math.max(0, totalWalkLegs - 1));

    const isReturnLeg = addrIdx === stop.deliveryIds.length;
    const activeDelId = !isReturnLeg ? stop.deliveryIds[addrIdx] : undefined;
    const activeDelivery = activeDelId ? scenario.deliveries.find((d) => d.id === activeDelId) : undefined;
    const prevDelId = addrIdx > 0 ? stop.deliveryIds[addrIdx - 1] : undefined;
    const prevDelivery = prevDelId ? scenario.deliveries.find((d) => d.id === prevDelId) : undefined;

    // Identifica nós de origem e destino da perna pedestre com endereços formatados sem cortes
    const formatDeliveryAddress = (del?: NormalizedDelivery | null): string => {
      if (!del) return "";
      const raw = del.packages.find((p) => p.addressRaw)?.addressRaw ?? del.notes ?? del.pointId ?? "";
      return formatFriendlyAddress(raw);
    };

    const anchorAddressRaw = stop.anchor.streetName ?? stop.notes ?? "Âncora";
    const anchorFriendly = formatFriendlyAddress(anchorAddressRaw);

    let fromLabel: string;
    let toLabel: string;
    let prevCoord: { lat: number; lng: number };
    let destCoord: { lat: number; lng: number };

    if (addrIdx === 0) {
      fromLabel = `🚗 Âncora (Veículo): ${anchorFriendly}`;
      const toFriendly = activeDelivery ? formatDeliveryAddress(activeDelivery) : `Endereço 1`;
      toLabel = `📍 Endereço 1: ${toFriendly}`;
      prevCoord = stop.anchor.position;
      destCoord = activeDelivery?.coordinate ?? stop.anchor.position;
    } else if (!isReturnLeg) {
      const fromFriendly = prevDelivery ? formatDeliveryAddress(prevDelivery) : `Endereço ${addrIdx}`;
      fromLabel = `📍 Endereço ${addrIdx}: ${fromFriendly}`;
      const toFriendly = activeDelivery ? formatDeliveryAddress(activeDelivery) : `Endereço ${addrIdx + 1}`;
      toLabel = `📍 Endereço ${addrIdx + 1}: ${toFriendly}`;
      prevCoord = prevDelivery?.coordinate ?? stop.anchor.position;
      destCoord = activeDelivery?.coordinate ?? stop.anchor.position;
    } else {
      const fromFriendly = prevDelivery ? formatDeliveryAddress(prevDelivery) : `Endereço ${stop.deliveryIds.length}`;
      fromLabel = `📍 Endereço ${stop.deliveryIds.length}: ${fromFriendly}`;
      toLabel = `🚗 Âncora (Retorno ao Veículo): ${anchorFriendly}`;
      prevCoord = prevDelivery?.coordinate ?? stop.anchor.position;
      destCoord = stop.anchor.position;
    }

    // Métricas da parada e segmento pedestre ativo
    const stopMetric = focusedAttempt.stopMetrics?.find((m) => m.stopId === stop.id);
    const activeSegment = stopMetric?.walkSegments?.[addrIdx];
    const isNetworkSegment = activeSegment ? activeSegment.evidence?.category === "network" || activeSegment.isConnected : false;
    const legDist = activeSegment?.distanceMeters ?? computeHaversineMeters(prevCoord, destCoord);
    const legDuration = activeSegment?.durationSeconds ?? Math.round(legDist / (assumptions.walkingSpeedMps || 1.0));
    const segmentStreetNames = activeSegment?.streetNames && activeSegment.streetNames.length > 0 ? activeSegment.streetNames : undefined;

    const memberDeliveries = stop.deliveryIds.map((dId) => scenario.deliveries.find((d) => d.id === dId)).filter((d): d is NormalizedDelivery => d !== undefined);
    const distancesToAnchor = memberDeliveries.map((del) => computeHaversineMeters(stop.anchor.position, del.coordinate));
    const maxDistToAnchor = distancesToAnchor.length > 0 ? Math.max(...distancesToAnchor) : 0;

    // Caminhada da parada e do trecho como a conta usou: rede + trecho final (TASK-BG-043); sem rodada, linha reta
    const stopWalk = stopMetric ? stopWalkTotals(stopMetric) : undefined;
    const walkLeg = stopMetric?.walkLegs?.[addrIdx];
    let walkMeters = stopWalk?.totalMeters;
    let walkSeconds = stopWalk?.walkingSeconds;
    if (!stopWalk) {
      let circMeters = 0;
      let curr = stop.anchor.position;
      for (const m of memberDeliveries) {
        circMeters += computeHaversineMeters(curr, m.coordinate);
        curr = m.coordinate;
      }
      if (memberDeliveries.length > 0) {
        circMeters += computeHaversineMeters(curr, stop.anchor.position);
      }
      walkMeters = circMeters;
      walkSeconds = Math.round(circMeters / (assumptions.walkingSpeedMps || 1.0));
    }

    const delServiceSeconds = activeDelivery ? computeDeliveryServiceSeconds(activeDelivery, assumptions).serviceSeconds : 0;
    const stopServiceSeconds = stopMetric?.serviceSeconds ?? memberDeliveries.reduce((sum, d) => sum + computeDeliveryServiceSeconds(d, assumptions).serviceSeconds, 0);
    const stopOverheadSeconds = stopMetric?.overheadSeconds ?? assumptions.stopOverheadSeconds;
    const stopTotalSeconds = (walkSeconds ?? 0) + stopServiceSeconds + stopOverheadSeconds;

    return {
      stop,
      stopIndex: stopSeqNumber - 1,
      totalStops: focusedAttempt.stops.length,
      activeAddressIndex: addrIdx,
      totalAddresses: totalWalkLegs,
      activeDelivery,
      legFrom: fromLabel,
      legTo: toLabel,
      legFromCoordinate: prevCoord,
      legToCoordinate: destCoord,
      walkingDistanceMeters: legDist,
      walkingDurationSeconds: legDuration,
      isWalkingStreet: activeSegment ? isNetworkSegment : true,
      streetNames: segmentStreetNames,
      deliveryServiceSeconds: delServiceSeconds,
      deliveryPackageCount: activeDelivery?.packages?.length ?? 1,
      stopWalkMeters: walkMeters,
      stopWalkSeconds: walkSeconds,
      stopServiceSeconds,
      stopOverheadSeconds,
      stopTotalSeconds,
      searchRadiusMeters: groupingConfig?.searchRadiusMeters ?? groupingConfig?.maxWalkingRadiusMeters ?? 150,
      maxDistToAnchorMeters: maxDistToAnchor,
      walkLeg,
      stopWalk,
    };
  }, [focusedStopId, focusedAddressIndex, focusedAttempt, scenario, assumptions, groupingConfig]);

  const activeExecutedEndpoints = useMemo(() => {
    return labRunner.manifest?.endpoints ?? endpoints;
  }, [labRunner.manifest?.endpoints, endpoints]);

  const activeExecutedScenario = useMemo(() => {
    return labRunner.manifest?.scenario ?? scenario;
  }, [labRunner.manifest?.scenario, scenario]);

  const activeExecutedFormula = useMemo(() => {
    return labRunner.manifest?.formula ?? formula;
  }, [labRunner.manifest?.formula, formula]);

  const activeExecutedGroupingConfig = useMemo(() => {
    return labRunner.manifest?.groupingConfig ?? groupingConfig;
  }, [labRunner.manifest?.groupingConfig, groupingConfig]);

  // Atendimento do romaneio executado, com as premissas gravadas na rodada (TASK-BG-067).
  const executedServiceSummary = useMemo(
    () => summarizeDeliveryService(activeExecutedScenario.deliveries, { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, ...(labRunner.manifest?.assumptions ?? assumptions) }),
    [activeExecutedScenario.deliveries, labRunner.manifest?.assumptions, assumptions]
  );

  const vehicleLegLabels = useMemo(() => {
    if (!activeLeg || !focusedAttempt) return { fromLabel: undefined, toLabel: undefined };

    const formatStopOrDelivery = (id: string | null): string => {
      if (!id) return "Partida / Retorno";
      if (id === "start-external") return "Partida 🚗";

      // 1. Parada agrupada ou singleton associada
      const stop = focusedAttempt.stops?.find((s) => s.id === id || s.deliveryIds.includes(id));
      if (stop) {
        let routeOrder: number | undefined = undefined;
        if (focusedAttempt.routeSequence && focusedAttempt.routeSequence.length > 0) {
          const stopIdx = focusedAttempt.routeSequence.indexOf(stop.id);
          if (stopIdx !== -1) {
            routeOrder = stopIdx + 1;
          } else {
            const memberIdx = focusedAttempt.routeSequence.findIndex((seqId) => stop.deliveryIds.includes(seqId));
            if (memberIdx !== -1) {
              routeOrder = memberIdx + 1;
            }
          }
        }
        const fallbackOrder = focusedAttempt.stops ? focusedAttempt.stops.indexOf(stop) + 1 : undefined;
        const seqNum = routeOrder ?? fallbackOrder ?? stop.importedSequence ?? 1;

        const targetDel =
          activeExecutedScenario.deliveries.find((d) => d.id === id) ??
          activeExecutedScenario.deliveries.find((d) => d.id === stop.deliveryIds[0]) ??
          scenario.deliveries.find((d) => d.id === id) ??
          scenario.deliveries.find((d) => d.id === stop.deliveryIds[0]);
        const friendlyAddr = formatFriendlyAddress(targetDel?.notes || targetDel?.pointId || stop.anchor.streetName || stop.notes || "");
        return `Parada #${seqNum} — ${friendlyAddr}`;
      }

      // 2. Entrega avulsa
      const del = activeExecutedScenario.deliveries.find((d) => d.id === id) ?? scenario.deliveries.find((d) => d.id === id);
      if (del) {
        let routeOrder: number | undefined = undefined;
        if (focusedAttempt.routeSequence && focusedAttempt.routeSequence.length > 0) {
          const delIdx = focusedAttempt.routeSequence.indexOf(del.id);
          if (delIdx !== -1) {
            routeOrder = delIdx + 1;
          }
        }
        const seqNum = routeOrder ?? del.importedSequence ?? 1;
        const friendlyAddr = formatFriendlyAddress(del.notes || del.pointId || del.id);
        return `Parada #${seqNum} — ${friendlyAddr}`;
      }

      return formatFriendlyAddress(id.replace("del_", ""));
    };

    const isStartOrigin = !activeLeg.fromDeliveryId || activeLeg.fromDeliveryId === "start-external";
    const fromLabel = isStartOrigin ? "Partida 🚗" : formatStopOrDelivery(activeLeg.fromDeliveryId);

    const isReturnDest = !activeLeg.toDeliveryId;
    const toLabel = isReturnDest ? "Retorno 🏁" : formatStopOrDelivery(activeLeg.toDeliveryId);

    return { fromLabel, toLabel };
  }, [activeLeg, focusedAttempt, activeExecutedScenario.deliveries, scenario.deliveries]);

  const activeTraces = useMemo<readonly StepDecisionTrace[] | undefined>(() => {
    if (!focusedAttempt) return undefined;
    // Se o attempt tiver decisionTrace completo coincidindo com as pernas da rota
    if (focusedAttempt.decisionTrace && focusedAttempt.decisionTrace.length > 0) {
      if (!focusedAttempt.legs || focusedAttempt.decisionTrace.length >= focusedAttempt.legs.length) {
        return focusedAttempt.decisionTrace;
      }
    }
    // Fallback resiliente: sintetiza trilha passo a passo a partir dos trechos (legs) calculados
    if (focusedAttempt.legs && focusedAttempt.legs.length > 0) {
      let cumDist = 0;
      let cumDur = 0;
      const deliveryMap = new Map(activeExecutedScenario.deliveries.map((d) => [d.id, d]));
      const stopMap = new Map(focusedAttempt.stops?.map((s) => [s.id, s]) ?? []);

      const getStopOrdinal = (s: LabStop): number => {
        if (focusedAttempt.routeSequence && focusedAttempt.routeSequence.length > 0) {
          const sIdx = focusedAttempt.routeSequence.indexOf(s.id);
          if (sIdx !== -1) return sIdx + 1;
          const mIdx = focusedAttempt.routeSequence.findIndex((seqId) => s.deliveryIds.includes(seqId));
          if (mIdx !== -1) return mIdx + 1;
        }
        if (focusedAttempt.stops) {
          const sIdx = focusedAttempt.stops.indexOf(s);
          if (sIdx !== -1) return sIdx + 1;
        }
        return s.importedSequence ?? 1;
      };

      return focusedAttempt.legs.map((leg, idx) => {
        const fromId = leg.fromDeliveryId ?? (activeExecutedEndpoints.start.kind === "externalCoordinate" ? "start-external" : "origin");
        const toId = leg.toDeliveryId ?? (activeExecutedEndpoints.start.kind === "externalCoordinate" ? "start-external" : `stop_${idx + 1}`);
        const fromDel = leg.fromDeliveryId ? deliveryMap.get(leg.fromDeliveryId) : undefined;
        const toDel = leg.toDeliveryId ? deliveryMap.get(leg.toDeliveryId) : undefined;
        const fromStop = leg.fromDeliveryId
          ? (stopMap.get(leg.fromDeliveryId) ?? focusedAttempt.stops?.find((s) => s.id === leg.fromDeliveryId || s.deliveryIds.includes(leg.fromDeliveryId!)))
          : undefined;
        const toStop = leg.toDeliveryId ? (stopMap.get(leg.toDeliveryId) ?? focusedAttempt.stops?.find((s) => s.id === leg.toDeliveryId || s.deliveryIds.includes(leg.toDeliveryId!))) : undefined;
        const legDist = leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0);
        const legDur = leg.vehicleDurationSeconds;
        cumDist += legDist;
        cumDur += legDur;

        const isReturnHop = leg.toDeliveryId === null;
        const returnTargetName = activeExecutedEndpoints.start.kind === "externalCoordinate" ? "Retorno ao Veículo / Base 🏁" : "Ponto de Partida Inicial 🚩";

        const fromStopNum = fromStop ? getStopOrdinal(fromStop) : undefined;
        const toStopNum = toStop ? getStopOrdinal(toStop) : undefined;

        const fromLabel = fromDel
          ? (fromDel.pointId ?? fromDel.id.replace("del_", ""))
          : fromStop
            ? fromStop.deliveryIds.length > 1
              ? `Parada Agrupada #${fromStopNum} (${fromStop.deliveryIds.length} endereços)`
              : `Parada #${fromStopNum}`
            : activeExecutedEndpoints.start.kind === "externalCoordinate"
              ? "Ponto de Partida do Veículo 🚗"
              : fromId.replace("del_", "");
        const toLabel = isReturnHop
          ? returnTargetName
          : toDel
            ? (toDel.pointId ?? toDel.id.replace("del_", ""))
            : toStop
              ? toStop.deliveryIds.length > 1
                ? `Parada Agrupada #${toStopNum} (${toStop.deliveryIds.length} endereços)`
                : `Parada #${toStopNum}`
              : toId.replace("del_", "");

        const fromCoord =
          fromDel?.coordinate ?? fromStop?.anchor.position ?? (activeExecutedEndpoints.start.kind === "externalCoordinate" ? activeExecutedEndpoints.start.externalCoordinate : undefined);
        const toCoord =
          toDel?.coordinate ??
          toStop?.anchor.position ??
          (isReturnHop
            ? activeExecutedEndpoints.start.kind === "externalCoordinate"
              ? activeExecutedEndpoints.start.externalCoordinate
              : activeExecutedScenario.deliveries[0]?.coordinate
            : undefined);
        const straightDist = fromCoord && toCoord ? computeHaversineMeters(fromCoord, toCoord) : undefined;

        const candidate: CandidateEvaluation = {
          deliveryId: toId,
          pointId: toDel?.pointId ?? (toStop ? `Parada #${toStopNum}` : isReturnHop ? "Veículo / Base 🚗" : undefined),
          coordinate: toCoord,
          notes: toDel?.notes ?? toStop?.notes,
          distanceMeters: leg.vehicleDistanceMeters,
          straightLineDistanceMeters: straightDist,
          roadPathCoordinates: leg.vehiclePathCoordinates,
          metricUsed: "road" as const,
          durationSeconds: leg.vehicleDurationSeconds,
          cost: leg.vehicleDistanceMeters,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
          reason: isReturnHop ? "Retorno ao ponto de partida do veículo (circuito fechado)" : "Sequência percorrida na rodada da receita",
        };

        const distStr = legDist >= 1000 ? `${(legDist / 1000).toFixed(2)} km` : `${Math.round(legDist)} m`;
        const cleanFromLabel = fromLabel.startsWith("Parada #") || fromLabel.startsWith("Ponto de Partida") ? fromLabel : `Parada #${fromLabel}`;
        const cleanToLabel = toLabel.startsWith("Parada #") || toLabel.startsWith("Retorno") ? toLabel : `Parada #${toLabel}`;

        return {
          kind: "reconstructed_sequence",
          stepIndex: idx + 1,
          fromDeliveryId: fromId,
          chosenDeliveryId: toId,
          candidatesEvaluated: [candidate],
          rationale: isReturnHop
            ? `Passo Final #${idx + 1}: Retorno de ${cleanFromLabel} ➔ ${toLabel} (${distStr}).`
            : idx === 0 && activeExecutedEndpoints.start.kind === "externalCoordinate"
              ? `Passo #1: Deslocamento inicial de ${fromLabel} ➔ ${cleanToLabel} (${distStr}).`
              : `Trecho #${idx + 1}: De ${cleanFromLabel} ➔ Para ${cleanToLabel} (${distStr}).`,
          cumulativeDistanceMeters: cumDist,
          cumulativeDurationSeconds: cumDur,
        };
      });
    }
    return undefined;
  }, [focusedAttempt, activeExecutedScenario.deliveries, activeExecutedEndpoints]);

  const activeStepTrace = useMemo(() => {
    if (!activeTraces || activeTraces.length === 0) return null;
    const clamped = Math.max(1, Math.min(currentStepIndex, activeTraces.length));
    return activeTraces[clamped - 1] ?? null;
  }, [activeTraces, currentStepIndex]);

  const [isFullReportCopied, setIsFullReportCopied] = useState(false);

  const getFullMarkdownReport = useCallback((): string => {
    return generateFullLabReport({
      manifest: labRunner.manifest,
      scenario: activeExecutedScenario,
      endpoints: activeExecutedEndpoints,
      formula: activeExecutedFormula,
      groupingConfig: activeExecutedGroupingConfig,
      assumptions,
      attempts: displayedAttempts,
      focusedAttemptId: activeAttemptId,
      activeTraces,
      routingEngine,
      roadGraphInfo,
      roadGraphStatus,
      observedTravelPaths: baseScenario.observedTravelPaths ?? [],
    });
  }, [
    labRunner.manifest,
    activeExecutedScenario,
    activeExecutedEndpoints,
    activeExecutedFormula,
    activeExecutedGroupingConfig,
    assumptions,
    displayedAttempts,
    activeAttemptId,
    activeTraces,
    routingEngine,
    roadGraphInfo,
    roadGraphStatus,
    baseScenario.observedTravelPaths,
  ]);

  const handleDownloadFullReport = useCallback(() => {
    const reportText = getFullMarkdownReport();
    const cleanScenarioName = (scenario.title || "cenario").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const runTimestamp = labRunner.manifest?.runId ?? new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `dossie-roteirizacao-${cleanScenarioName}-${runTimestamp}.md`;
    downloadFile(filename, reportText);
  }, [getFullMarkdownReport, scenario.title, labRunner.manifest?.runId]);

  const handleCopyFullReport = useCallback(async () => {
    const reportText = getFullMarkdownReport();
    const ok = await copyToClipboard(reportText);
    if (ok) {
      setIsFullReportCopied(true);
      setTimeout(() => setIsFullReportCopied(false), 2500);
    }
  }, [getFullMarkdownReport]);

  return (
    <div className="routing-lab-page flex flex-col min-h-screen bg-background text-foreground w-full">
      {/* Remove o limite de 900px da casca móvel (.app-frame) para expandir o laboratório na tela do PC */}
      <style>{`
        body:has(.routing-lab-page) .app-frame {
          max-inline-size: 100% !important;
          max-width: 100% !important;
          width: 100% !important;
        }
        body:has(.routing-lab-page) nav.app-frame {
          max-inline-size: 100% !important;
          max-width: 100% !important;
          width: 100% !important;
        }
      `}</style>

      {/* 1. Cabeçalho */}
      <ExperimentHeader
        scenario={scenario}
        endpoints={endpoints}
        status={labRunner.status}
        error={labRunner.error}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onExport={handleExportCurrentRun}
        onReset={handleResetSession}
        canExport={!!labRunner.manifest}
      />

      {/* Alerta de Falha de Execução da Rodada */}
      {labRunner.status === "failed" && labRunner.error && (
        <div className="bg-red-50 text-red-900 px-4 py-3 text-sm border-b border-red-200 flex items-start gap-2.5 shadow-xs animate-in fade-in duration-200">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold">Falha na execução:</span> {labRunner.error}
          </div>
          <button type="button" onClick={labRunner.resetRun} className="text-xs font-semibold text-red-700 hover:text-red-900 underline ml-2 shrink-0 cursor-pointer">
            Dispensar
          </button>
        </div>
      )}

      {/* Alerta de Quota Excedida (se houver) */}
      {isQuotaExceeded && (
        <div className="bg-amber-100 text-amber-900 px-4 py-2 text-xs border-b border-amber-200">
          Aviso de armazenamento local: o limite de espaço do navegador foi atingido. Os dados da rodada estão sendo retidos temporariamente em memória.
        </div>
      )}

      {/* 2. Conteúdo Principal */}
      <main className="flex-1 p-4 md:p-6 lg:p-8 space-y-6 w-full max-w-[1920px] mx-auto">
        {/* Painel Superior: Configuração e Controle em Grade Ampla de PC */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Coluna da Esquerda: Cenário, Extremos e Políticas (5 colunas no xl) */}
          <div className="xl:col-span-5 space-y-4">
            <ScenarioEditor
              currentScenario={scenario}
              baseScenario={baseScenario}
              scopeMode={scopeMode}
              onToggleScope={handleToggleScope}
              onSelectScenario={handleSelectScenario}
              endpoints={endpoints}
              onChangeEndpoints={setEndpoints}
              onSetStartEndpoint={handleSetStartEndpoint}
              disabled={labRunner.status === "running"}
              onStartEditingScenario={handleToggleEditingScenario}
              isEditingScenario={isEditingScenario}
              onStartCreatingScenario={handleStartCreatingScenario}
              isCreatingScenario={isCreatingScenario}
              isExportable={isScenarioExportable(scenario)}
              onExportSpreadsheet={handleExportSpreadsheet}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <EndpointControls
                scenario={scenario}
                endpoints={endpoints}
                onChange={setEndpoints}
                disabled={labRunner.status === "running"}
                isPickingStartCoordinate={isPickingStartCoordinate}
                onTogglePickStartCoordinate={setIsPickingStartCoordinate}
              />
              <GroupingControls config={groupingConfig} onChange={setGroupingConfig} disabled={labRunner.status === "running"} />
            </div>
          </div>

          {/* Coluna da Direita: Catálogo de Receitas e Painel de Execução (7 colunas no xl) */}
          <div className="xl:col-span-7 space-y-4">
            <RecipeCatalog
              allRecipes={allRecipes}
              selectedRecipeIds={selectedRecipeIds}
              onToggleRecipe={handleToggleRecipe}
              onSelectAll={handleSelectAllRecipes}
              onDeselectAll={handleDeselectAllRecipes}
              onSaveCustomRecipe={handleSaveCustomRecipe}
              onDeleteCustomRecipe={handleDeleteCustomRecipe}
              disabled={labRunner.status === "running"}
              requestedMode={requestedMode}
              objectiveFormula={formula}
              hasPedestrianData={true}
            />
            <RunControls
              status={labRunner.status}
              progress={labRunner.progress}
              selectedCount={scenario.deliveries.length === 0 ? 0 : executableRecipeIds.length}
              formula={formula}
              roadGraphStatus={roadGraphStatus}
              roadGraphInfo={roadGraphInfo}
              routingEngine={routingEngine}
              onRoutingEngineChange={setRoutingEngine}
              anchorSolver={anchorSolver}
              onAnchorSolverChange={setAnchorSolver}
              valhallaStatus={valhallaStatus}
              onDownloadRoadGraph={() => void loadGraphForScenario(scenario, true)}
              onSaveRoadGraph={() => void handleSaveRoadGraph()}
              onLoadRoadGraphFile={(file) => void handleLoadRoadGraphFile(file)}
              localGraphCommand={localGraphCommand}
              onRun={handleStartRun}
              onCancel={labRunner.cancelRun}
              onOpenFormulaEditor={() => setIsFormulaEditorOpen(true)}
              onOpenValhallaConfig={() => setIsValhallaConfigOpen(true)}
              isValhallaCustomized={isValhallaCustomized}
            />
          </div>
        </div>

        {parameterOriginNotice && (
          <p role="status" className="text-xs text-muted-foreground">
            {parameterOriginNotice}
          </p>
        )}
        {labRunner.referenceError && <p role="alert">{labRunner.referenceError}</p>}

        {/* Painel do Meio: Mapa em Largura Total e Inspeção Flutuante */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Visualização Espacial dos Trajetos</h2>
            {activeLeg && activeLegIndex !== null && (
              <span className="text-xs text-primary font-medium">
                Trecho #{activeLegIndex + 1} em inspeção ({((activeLeg.vehicleDistanceMeters + (activeLeg.walkDistanceMeters || 0)) / 1000).toFixed(2)} km)
              </span>
            )}
          </div>

          <div className="relative w-full rounded-lg border border-border overflow-hidden">
            <LaboratoryMap
              scenario={scenario}
              executedScenario={labRunner.manifest?.scenario}
              graphStatusText={roadGraphInfo ?? undefined}
              endpoints={isPickingStartCoordinate || !labRunner.manifest ? endpoints : activeExecutedEndpoints}
              attempts={displayedAttempts}
              selectedAttemptId={activeAttemptId}
              activeStepTrace={activeStepTrace}
              activeSequence={focusedAttempt?.routeSequence}
              groupingConfig={activeExecutedGroupingConfig}
              pinNumberingMode={pinNumberingMode}
              onTogglePinNumberingMode={setPinNumberingMode}
              showFullRoute={showFullRoute}
              showStepRoute={showStepRoute}
              showActiveWalkLeg={showActiveWalkLeg}
              showWalkCircuits={showWalkCircuits}
              showRoadDiscarded={showRoadDiscarded}
              showStraightDiscarded={showStraightDiscarded}
              showDiscardedCandidates={showDiscardedCandidates}
              expandedStopIds={expandedStopIds}
              onToggleExpandStop={handleToggleExpandStop}
              intentionalLegNavigationTrigger={intentionalLegNavigationTrigger}
              isPickingStartCoordinate={isPickingStartCoordinate}
              onCancelPickStartCoordinate={() => setIsPickingStartCoordinate(false)}
              onSelectLeg={handleSelectLeg}
              onSelectAttempt={(id) => {
                setSelectedAttemptId(id);
              }}
              onSetStartEndpoint={labRunner.manifest || displayedAttempts.some((a) => !isReferenceAttempt(a)) ? undefined : handleSetStartEndpoint}
              onSetExternalStartCoordinate={
                isPickingStartCoordinate || (!labRunner.manifest && !displayedAttempts.some((a) => !isReferenceAttempt(a)))
                  ? (coord) => {
                      handleSetExternalStartCoordinate(coord);
                      if (isPickingStartCoordinate) {
                        setIsPickingStartCoordinate(false);
                      }
                    }
                  : undefined
              }
              onClearStartEndpoint={handleClearStartEndpoint}
              assumptions={assumptions}
              focusedStopId={focusedStopId}
              focusedAddressIndex={focusedAddressIndex}
              onFocusStop={(stopId, addrIdx) => {
                setFocusedStopId(stopId);
                setFocusedAddressIndex(addrIdx ?? 0);
                setIsInspectorDismissed(false);
              }}
              isEditingScenario={isEditingScenario}
              excludedDeliveryIds={excludedDeliveryIds}
              editingDeliveryIndex={editingDeliveryIndex}
              onSelectEditingDeliveryIndex={setEditingDeliveryIndex}
              isCreatingScenario={isCreatingScenario}
              creationPoints={creationPoints}
              selectedCreationIndex={selectedCreationIndex}
              onAddCreationPoint={handleAddCreationPoint}
              onSelectCreationIndex={setSelectedCreationIndex}
              onUpdateCreationPointCoordinate={handleUpdateCreationPointCoordinate}
              isRulerEnabled={isRulerEnabled}
              onRulerDistanceChange={handleRulerDistanceChange}
              onRulerSegmentsChange={setRulerSegmentsCount}
              onRulerPointsChange={setRulerPoints}
              onRulerPointLabelsChange={setRulerPointLabels}
              onToggleRuler={handleToggleRuler}
              rulerResetKey={rulerResetKey}
            />

            {/* Criador de Romaneio Flutuante Sobre o Mapa (TASK-RF-082) */}
            {isCreatingScenario && (
              <div className="absolute bottom-4 left-4 z-400 max-w-md max-h-[calc(100%-2rem)] flex flex-col shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150">
                <ScenarioCreatorCard
                  points={creationPoints}
                  selectedIndex={selectedCreationIndex}
                  scenarioTitle={creationScenarioTitle}
                  onTitleChange={setCreationScenarioTitle}
                  onSelectIndex={setSelectedCreationIndex}
                  onToggleType={handleToggleCreationPointType}
                  onRemovePoint={handleRemoveCreationPoint}
                  onClearAll={handleClearAllCreationPoints}
                  onCancel={handleCancelCreationScenario}
                  onSave={handleSaveCreatedScenario}
                  isValidatingNetwork={isValidatingRoadNetwork}
                  networkValidationWarning={networkValidationWarning}
                  isRulerEnabled={isRulerEnabled}
                  rulerDistanceMeters={rulerDistanceMeters}
                  rulerSegmentsCount={rulerSegmentsCount}
                  rulerBreakdown={rulerBreakdown}
                  rulerCalibration={rulerCalibration}
                  onChangeRulerCalibration={setRulerCalibration}
                  onToggleRuler={handleToggleRuler}
                  onClearRuler={handleClearRuler}
                />
              </div>
            )}

            {/* Editor de Romaneio Flutuante Sobre o Mapa (mesmo slot do LegInspector) */}
            {isEditingScenario && (
              <div className="absolute bottom-4 left-4 z-400 max-w-md shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150">
                <ScenarioMapEditor
                  scenario={baseScenario}
                  excludedDeliveryIds={excludedDeliveryIds}
                  advanceDirection={advanceDirection}
                  onAdvanceDirectionChange={setAdvanceDirection}
                  onToggleExclude={handleToggleExcludeDelivery}
                  selectedIndex={editingDeliveryIndex}
                  onSelectIndex={setEditingDeliveryIndex}
                  onPruneToLimit={handlePruneToLimit}
                  onCancel={handleCancelEditingScenario}
                  onSave={handleSaveEditedScenario}
                />
              </div>
            )}

            {/* Inspeção do Trecho ou Parada Flutuante Sobre o Mapa (quando não estiver editando ou criando romaneio) */}
            {!isEditingScenario && !isCreatingScenario && ((activeLeg && activeLegIndex !== null) || focusedStopInfo) && !isInspectorDismissed && (
              <div className="absolute bottom-4 left-4 z-400 max-w-lg shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150">
                <LegInspector
                  leg={activeLeg}
                  legIndex={activeLegIndex}
                  totalLegs={totalLegs}
                  onPrevLeg={handlePrevLeg}
                  onNextLeg={handleNextLeg}
                  focusedStop={focusedStopInfo}
                  onPrevAddress={() => setFocusedAddressIndex((i) => Math.max(0, i - 1))}
                  onNextAddress={() => setFocusedAddressIndex((i) => (focusedStopInfo ? Math.min((focusedStopInfo.totalAddresses ?? 1) - 1, i + 1) : i))}
                  onClearFocusedStop={() => setFocusedStopId(null)}
                  isStopExpanded={focusedStopInfo ? expandedStopIds.has(focusedStopInfo.stop.id) : false}
                  onToggleExpandStop={handleToggleExpandStop}
                  onInspectStopAddresses={
                    destStopForLeg
                      ? () => {
                          setFocusedStopId(destStopForLeg.id);
                          setFocusedAddressIndex(0);
                          setIsInspectorDismissed(false);
                        }
                      : undefined
                  }
                  fromLabelOverride={vehicleLegLabels.fromLabel}
                  toLabelOverride={vehicleLegLabels.toLabel}
                  observedTravelSamples={getObservedTravelSamples(baseScenario.observedTravelPaths, activeLeg)}
                  observedTravelPaths={baseScenario.observedTravelPaths}
                  onSaveObservedTravelSample={handleSaveObservedTravelSample}
                  onDeleteObservedTravelSample={handleDeleteObservedTravelSample}
                  stopOverheadSeconds={assumptions.stopOverheadSeconds}
                  walkingSpeedMps={assumptions.walkingSpeedMps}
                  onClose={() => setIsInspectorDismissed(true)}
                />
              </div>
            )}
            {!isEditingScenario && !isCreatingScenario && ((activeLeg && activeLegIndex !== null) || focusedStopInfo) && isInspectorDismissed && (
              <button
                type="button"
                onClick={() => setIsInspectorDismissed(false)}
                className="absolute bottom-4 left-4 z-400 px-2.5 py-1.5 rounded-lg border border-border bg-card/90 backdrop-blur-sm shadow-md hover:bg-card text-xs font-medium text-foreground cursor-pointer flex items-center gap-1.5 select-none"
                title="Reabrir painel de inspeção"
              >
                <span>
                  {focusedStopInfo
                    ? `🔍 Trecho a Pé #${(focusedStopInfo.activeAddressIndex ?? 0) + 1}/${focusedStopInfo.totalAddresses ?? 1} (Parada #${focusedStopInfo.stopIndex + 1})`
                    : `🔍 Navegar Trecho #${activeLegIndex! + 1}/${totalLegs}`}
                </span>
              </button>
            )}
          </div>

          {/* Barra de Ativação / Desativação de Linhas do Mapa */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 bg-muted/40 border border-border/80 rounded-md text-xs">
            <span className="font-semibold text-muted-foreground mr-1">Camadas do Mapa:</span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input type="checkbox" checked={showFullRoute} onChange={(e) => setShowFullRoute(e.target.checked)} className="rounded border-input text-blue-600 focus:ring-blue-500 h-3.5 w-3.5" />
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-blue-600 inline-block rounded-full" />
                <span className="text-foreground">Rota contínua completa (azul)</span>
              </span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showStepRoute}
                onChange={(e) => setShowStepRoute(e.target.checked)}
                className="rounded border-input text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5"
              />
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-emerald-500 inline-block rounded-full" />
                <span className="text-foreground">Passo ativo (verde)</span>
              </span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showRoadDiscarded}
                onChange={(e) => setShowRoadDiscarded(e.target.checked)}
                className="rounded border-input text-purple-600 focus:ring-purple-500 h-3.5 w-3.5"
              />
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-purple-600 inline-block border-b border-dashed border-purple-600" />
                <span className="text-foreground">Malha viária descartada (pontilhado roxo)</span>
              </span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showStraightDiscarded}
                onChange={(e) => setShowStraightDiscarded(e.target.checked)}
                className="rounded border-input text-amber-500 focus:ring-amber-500 h-3.5 w-3.5"
              />
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-amber-500 inline-block border-b border-dashed border-amber-500" />
                <span className="text-foreground">Linhas retas aéreas (pontilhado âmbar)</span>
              </span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showActiveWalkLeg}
                onChange={(e) => setShowActiveWalkLeg(e.target.checked)}
                className="rounded border-input text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5"
              />
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-emerald-500 inline-block rounded-full" />
                <span className="text-foreground">Trecho a pé ativo (verde)</span>
              </span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showWalkCircuits}
                onChange={(e) => setShowWalkCircuits(e.target.checked)}
                className="rounded border-input text-orange-500 focus:ring-orange-500 h-3.5 w-3.5"
              />
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-orange-500 inline-block border-b border-dashed border-orange-500" />
                <span className="text-foreground">Circuitos a pé completos (laranja)</span>
              </span>
            </label>
          </div>
        </div>

        {/* 1. Resultados da Rodada (Primeiro card imediatamente abaixo do mapa) */}
        <div className="space-y-3">
          <ComparisonTable
            attempts={displayedAttempts}
            formula={activeExecutedFormula}
            selectedAttemptId={activeAttemptId}
            onSelectAttempt={(id) => {
              setSelectedAttemptId(id);
            }}
            scenarioDeliveryCount={activeExecutedScenario?.deliveries.length}
            routingEngine={routingEngine}
            assumptions={assumptions}
            serviceSummary={executedServiceSummary}
            runRoadGraphFingerprint={labRunner.manifest?.roadGraphFingerprint}
          />
          <ObservedTravelCalibration attempts={displayedAttempts} observedTravelPaths={baseScenario.observedTravelPaths ?? []} />
        </div>

        {/* 2. Barra de Ações Analíticas e Dossiê para IA */}
        {(reference || displayedAttempts.some((a) => a.status === "completed")) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-card shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-md bg-primary/10 text-primary">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-foreground">Dossiê Analítico da Rodada (Logs para IA e Auditoria)</h3>
                <p className="text-[11px] text-muted-foreground">
                  Documento unificado em Markdown com todas as variáveis matemáticas da fórmula, malha viária, ranking comparativo, sequência e explicabilidade de passos.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadFullReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer shadow-xs"
                title="Baixar dossiê analítico completo em Markdown (.md) para o computador"
              >
                <Download className="h-3.5 w-3.5 text-primary" />
                <span>Baixar Dossiê (.md)</span>
              </button>
              <button
                type="button"
                onClick={handleCopyFullReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary transition-colors cursor-pointer shadow-xs"
                title="Copiar dossiê completo para a área de transferência para colar no chat da IA"
              >
                {isFullReportCopied ? <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{isFullReportCopied ? "Dossiê Copiado!" : "Copiar Dossiê para IA"}</span>
              </button>
            </div>
          </div>
        )}

        {/* 3. Painel de Explicabilidade Algorítmica e Sequência Completa */}
        {focusedAttempt && focusedAttempt.status === "completed" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Explicabilidade Algorítmica e Sequência Completa ({focusedAttempt.recipeName})</h2>
              <span className="text-xs text-muted-foreground font-mono">
                {(focusedAttempt.routeSequence?.length ?? 0) +
                  (activeExecutedEndpoints.start.kind === "externalCoordinate" ? 1 : 0) +
                  (activeExecutedEndpoints.start.kind === "externalCoordinate" && activeExecutedEndpoints.end.kind === "returnToOrigin" ? 1 : 0)}{" "}
                itens no itinerário {activeExecutedEndpoints.start.kind === "externalCoordinate" && activeExecutedEndpoints.end.kind === "returnToOrigin" ? "(circuito fechado 🔄)" : ""} ·{" "}
                {focusedAttempt.legs?.length ?? 0} trechos
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <StepNavigator
                traces={activeTraces}
                currentStepIndex={currentStepIndex}
                onStepChange={(newStep) => {
                  setCurrentStepIndex(newStep);
                  setSelectedLegIndex(newStep - 1);
                }}
                showRoadDiscarded={showRoadDiscarded}
                onToggleRoadDiscarded={setShowRoadDiscarded}
                showStraightDiscarded={showStraightDiscarded}
                onToggleStraightDiscarded={setShowStraightDiscarded}
                showDiscardedCandidates={showDiscardedCandidates}
                onToggleDiscardedCandidates={setShowDiscardedCandidates}
              />

              <RouteDetailsList
                scenario={activeExecutedScenario}
                routeSequence={focusedAttempt.routeSequence}
                legs={focusedAttempt.legs}
                stops={focusedAttempt.stops}
                currentStepIndex={currentStepIndex}
                endpoints={activeExecutedEndpoints}
                onSelectStep={(step) => {
                  setCurrentStepIndex(step);
                  setSelectedLegIndex(step - 1);
                }}
              />
            </div>
            <RouteReadingPanel scenario={activeExecutedScenario} attempt={focusedAttempt} />
          </div>
        )}
      </main>

      {/* 3. Modais */}
      <FormulaEditorModal
        isOpen={isFormulaEditorOpen}
        formula={formula}
        onClose={() => setIsFormulaEditorOpen(false)}
        onSave={(newFormula) => {
          setFormula(newFormula);
          labRunner.reevaluateRun(newFormula);
        }}
      />

      <ValhallaConfigModal
        isOpen={isValhallaConfigOpen}
        // Cada motor tem a sua aba; o A* por tempo ignora a velocidade do carro (TASK-RF-091, TASK-RF-101).
        routingEngine={routingEngine}
        assumptions={assumptions}
        onClose={() => setIsValhallaConfigOpen(false)}
        onSave={(nextAssumptions) => {
          setAssumptions(nextAssumptions);
          saveLabAssumptions(nextAssumptions);
        }}
      />

      <ExperimentHistoryModal
        isOpen={isHistoryOpen}
        savedRuns={savedRuns}
        isLoading={isLoadingHistory}
        onClose={() => setIsHistoryOpen(false)}
        onLoadRun={async (loadedManifest) => {
          const loadToken = ++scenarioLoadRef.current;
          let presentation: Scenario | null = null;
          try {
            if (loadedManifest.scenario) {
              const storedScenario = await getScenario(loadedManifest.scenario.id);
              presentation = storedScenario?.observedTravelPaths?.length ? { ...loadedManifest.scenario, observedTravelPaths: storedScenario.observedTravelPaths } : loadedManifest.scenario;
            } else {
              // Legado sem cenário embutido: exige título e contagem, para não associar outro arquivo à rodada.
              const allScenarios = await listScenarios();
              presentation = allScenarios.find((s) => s.title === loadedManifest.scenarioName && s.deliveries.length === loadedManifest.deliveryCount) ?? null;
            }
          } catch {
            presentation = loadedManifest.scenario ?? null;
          }
          if (loadToken !== scenarioLoadRef.current) return;
          labRunner.setManifest(loadedManifest);
          setFormula(loadedManifest.formula);
          if (presentation) {
            setBaseScenario(presentation);
            scenarioIdentityRef.current = presentation;
            graphRequestRef.current++;
            setRoadGraph(null);
            labRunner.clearReference();
            setScopeMode(loadedManifest.scenario?.comparisonScope?.mode ?? presentation.comparisonScope?.mode ?? "universe");
          }
          if (loadedManifest.endpoints) {
            setEndpoints(loadedManifest.endpoints);
          }
          setSelectedAttemptId(null);
          setSelectedLegIndex(null);
          setCurrentStepIndex(1);
        }}
        onDeleteRun={removeRun}
        onExportRun={handleExportHistoryRun}
        onImportPackage={handleImportPackage}
      />
    </div>
  );
};

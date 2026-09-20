/**
 * browser/LaboratoryPage.tsx - Página principal da Bancada Visual do Laboratório de Roteirização.
 *
 * Reúne o gerenciador de cenários, catálogo de receitas, editor de fórmulas, controles de extremos,
 * painel de execução com Web Worker desacoplado, mapa interativo e tabela comparativa de deltas.
 */

import { useState, useMemo, useCallback, useEffect } from "react";
import type { Scenario, ScenarioEndpoints, RouteLeg } from "../core/types";
import type { Recipe } from "../core/recipe";
import type { FormulaDefinition } from "../formulas/definition";
import { LabRegistry } from "../core/registry";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
import type { StepDecisionTrace, CandidateEvaluation } from "../core/trace";
import { computeHaversineMeters } from "../core/trace";
import { useLabRunner } from "./hooks/useLabRunner";
import { useLabStorage } from "./hooks/useLabStorage";
import { exportExperimentPackage, importExperimentPackage } from "./importExport";
import { bboxFromPoints } from "../../../src/utils/routing/osm";
import { getCachedGraph } from "../../../src/services/graphCache";
import { computeRoadGraphFingerprint } from "../node/snapshotAdapter";
import type { RoadGraph } from "../../../src/utils/routing/graph";

// Componentes da Bancada
import { ExperimentHeader } from "./components/ExperimentHeader";
import { ScenarioEditor } from "./components/ScenarioEditor";
import { generateSyntheticScenario } from "./syntheticScenarios";
import { EndpointControls } from "./components/EndpointControls";
import { FutureGroupingControls } from "./components/FutureGroupingControls";
import { RecipeCatalog } from "./components/RecipeCatalog";
import { FormulaEditorModal } from "./components/FormulaEditorModal";
import { RunControls } from "./components/RunControls";
import { LaboratoryMap } from "./components/LaboratoryMap";
import { LegInspector } from "./components/LegInspector";
import { ComparisonTable } from "./components/ComparisonTable";
import { ExperimentHistoryModal } from "./components/ExperimentHistoryModal";
import { StepNavigator } from "./components/StepNavigator";
import { RouteDetailsList } from "./components/RouteDetailsList";

import { saveActiveLabSession, loadActiveLabSession, clearActiveLabSession, listScenarios } from "./storage";

export const LaboratoryPage = () => {
  const initialSession = useMemo(() => loadActiveLabSession(), []);

  // 1. Estado do Cenário e Extremos (persistidos contra navegação entre abas)
  const [scenario, setScenario] = useState<Scenario>(() => initialSession?.scenario ?? generateSyntheticScenario(15, "Cenário Médio (15 entregas)"));

  const [endpoints, setEndpoints] = useState<ScenarioEndpoints>(() => initialSession?.endpoints ?? { start: { kind: "free" }, end: { kind: "free" } });

  // 2. Estado de Fórmulas e Registro de Receitas
  const [formula, setFormula] = useState<FormulaDefinition>(() => initialSession?.formula ?? PRESET_VEHICLE_DISTANCE);
  const [customRecipes, setCustomRecipes] = useState<readonly Recipe[]>([]);
  const baseRegistry = useMemo(() => new LabRegistry(), []);

  const allRecipes = useMemo(() => {
    return [...baseRegistry.listRecipes(), ...customRecipes];
  }, [baseRegistry, customRecipes]);

  const [selectedRecipeIds, setSelectedRecipeIds] = useState<readonly string[]>(
    () => initialSession?.selectedRecipeIds ?? ["imported-order-individual", "nearest-neighbor-road-v1", "two-opt-directed-v1"]
  );

  // 3. Modais e Seleções Interativas
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isFormulaEditorOpen, setIsFormulaEditorOpen] = useState(false);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(() => initialSession?.selectedAttemptId ?? null);
  const [selectedLeg, setSelectedLeg] = useState<RouteLeg | null>(null);
  const [selectedLegIndex, setSelectedLegIndex] = useState<number | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(() => initialSession?.currentStepIndex ?? 1);
  const [showDiscardedCandidates, setShowDiscardedCandidates] = useState<boolean>(true);
  const [showRoadDiscarded, setShowRoadDiscarded] = useState<boolean>(true);
  const [showStraightDiscarded, setShowStraightDiscarded] = useState<boolean>(true);
  const [pinNumberingMode, setPinNumberingMode] = useState<"route" | "original">("route");

  // 4. Persistência Isolada
  const { savedRuns, isLoading: isLoadingHistory, isQuotaExceeded, persistRun, removeRun } = useLabStorage();

  // 5. Motor de Execução (Web Worker)
  const labRunner = useLabRunner({
    onRunCompleted: (manifest) => {
      void persistRun(manifest);
    },
  });

  // Restaura manifesto salvo da sessão ativa se existir
  useEffect(() => {
    if (initialSession?.manifest && !labRunner.manifest) {
      labRunner.setManifest(initialSession.manifest);
    }
  }, [initialSession, labRunner]);

  // Persiste a sessão ativa continuamente para não perder estado ao trocar de abas
  useEffect(() => {
    saveActiveLabSession({
      scenario,
      endpoints,
      formula,
      selectedRecipeIds,
      manifest: labRunner.manifest,
      selectedAttemptId,
      currentStepIndex,
    });
  }, [scenario, endpoints, formula, selectedRecipeIds, labRunner.manifest, selectedAttemptId, currentStepIndex]);

  // 6. Handlers de Ações
  const handleToggleRecipe = (recipeId: string) => {
    setSelectedRecipeIds((prev) => (prev.includes(recipeId) ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]));
  };

  const handleSelectAllRecipes = () => {
    setSelectedRecipeIds(allRecipes.map((r) => r.id));
  };

  const handleDeselectAllRecipes = () => {
    setSelectedRecipeIds([]);
  };

  const handleSaveCustomRecipe = (newRecipe: Recipe) => {
    setCustomRecipes((prev) => [...prev, newRecipe]);
    setSelectedRecipeIds((prev) => [...prev, newRecipe.id]);
  };

  const handleResetSession = () => {
    clearActiveLabSession();
    labRunner.resetRun();
    const defaultScenario = generateSyntheticScenario(15, "Cenário Médio (15 entregas)");
    setScenario(defaultScenario);
    setEndpoints({ start: { kind: "free" }, end: { kind: "free" } });
    setFormula(PRESET_VEHICLE_DISTANCE);
    setSelectedRecipeIds(["imported-order-individual", "nearest-neighbor-road-v1", "two-opt-directed-v1"]);
    setSelectedAttemptId(null);
    setSelectedLeg(null);
    setSelectedLegIndex(null);
    setCurrentStepIndex(1);
  };

  const handleStartRun = async () => {
    const runId = `run_${new Date().toISOString().replace(/[:.]/g, "-")}`;
    console.info(`[routing-lab] Preparando rodada "${runId}" para o cenário "${scenario.title}"...`);

    let roadGraph: RoadGraph | null = null;
    let fingerprint = "synthetic_geodesic_v1";

    try {
      if (scenario.deliveries.length > 0) {
        const coords = scenario.deliveries.map((d) => ({
          lat: d.coordinate.lat,
          lng: d.coordinate.lng,
        }));
        const bbox = bboxFromPoints(coords, 600);
        if (bbox) {
          console.info(`[routing-lab] Verificando malha viária em cache para bbox (${bbox.south.toFixed(4)}, ${bbox.west.toFixed(4)}, ${bbox.north.toFixed(4)}, ${bbox.east.toFixed(4)})...`);
          roadGraph = await getCachedGraph(bbox);
          if (roadGraph && roadGraph.coords.size > 0) {
            fingerprint = computeRoadGraphFingerprint(roadGraph);
            console.info(`[routing-lab] Malha viária em cache encontrada (${roadGraph.coords.size} nós). Fingerprint: ${fingerprint.slice(0, 8)}...`);
          } else {
            console.info("[routing-lab] Nenhuma malha viária OSM em cache para esta região. O executor utilizará o provedor sintético/geodésico estimado.");
          }
        }
      }
    } catch (err) {
      console.warn("[routing-lab] Não foi possível consultar o cache de malha viária:", err);
    }

    labRunner.startRun({
      runId,
      scenario,
      roadGraphFingerprint: fingerprint,
      recipeIds: selectedRecipeIds,
      formula,
      endpoints,
      roadGraph,
    });
  };

  const handleExportCurrentRun = () => {
    if (!labRunner.manifest) return;
    const pkgJson = exportExperimentPackage(labRunner.manifest, scenario);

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
    try {
      const text = await file.text();
      const pkg = importExperimentPackage(text);

      // Carrega para o estado atual
      setScenario(pkg.scenario);
      setFormula(pkg.manifest.formula);
      if (pkg.manifest.endpoints) {
        setEndpoints(pkg.manifest.endpoints);
      }
      setSelectedAttemptId(null);
      setSelectedLeg(null);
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

  const handleSelectLeg = useCallback((leg: RouteLeg, index: number) => {
    setSelectedLeg(leg);
    setSelectedLegIndex(index);
    setCurrentStepIndex(index + 1);
  }, []);

  const displayedAttempts = useMemo(() => {
    if (labRunner.manifest) {
      return labRunner.manifest.attempts;
    }
    return labRunner.completedAttempts;
  }, [labRunner.manifest, labRunner.completedAttempts]);

  const activeAttemptId = useMemo(() => {
    if (selectedAttemptId && displayedAttempts.some((a) => a.attemptId === selectedAttemptId)) {
      return selectedAttemptId;
    }
    // Quando nenhum ID específico é selecionado, retorna null para o mapa exibir todas as rotas concluídas
    return null;
  }, [selectedAttemptId, displayedAttempts]);

  const focusedAttempt = useMemo(() => {
    if (activeAttemptId) {
      return displayedAttempts.find((a) => a.attemptId === activeAttemptId) ?? null;
    }
    return displayedAttempts.find((a) => a.status === "completed") ?? null;
  }, [activeAttemptId, displayedAttempts]);

  const activeTraces = useMemo<readonly StepDecisionTrace[] | undefined>(() => {
    if (!focusedAttempt) return undefined;
    if (focusedAttempt.decisionTrace && focusedAttempt.decisionTrace.length > 0) {
      return focusedAttempt.decisionTrace;
    }
    // Fallback resiliente: sintetiza trilha passo a passo a partir dos trechos (legs) calculados
    if (focusedAttempt.legs && focusedAttempt.legs.length > 0) {
      let cumDist = 0;
      let cumDur = 0;
      const deliveryMap = new Map(scenario.deliveries.map((d) => [d.id, d]));

      return focusedAttempt.legs.map((leg, idx) => {
        const fromId = leg.fromDeliveryId ?? "origin";
        const toId = leg.toDeliveryId ?? `stop_${idx + 1}`;
        const fromDel = leg.fromDeliveryId ? deliveryMap.get(leg.fromDeliveryId) : undefined;
        const toDel = leg.toDeliveryId ? deliveryMap.get(leg.toDeliveryId) : undefined;
        const legDist = leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0);
        const legDur = leg.vehicleDurationSeconds;
        cumDist += legDist;
        cumDur += legDur;

        const straightDist = fromDel?.coordinate && toDel?.coordinate ? computeHaversineMeters(fromDel.coordinate, toDel.coordinate) : undefined;

        const fromLabel = fromDel ? (fromDel.pointId ?? fromDel.id.replace("del_", "")) : fromId.replace("del_", "");
        const toLabel = toDel ? (toDel.pointId ?? toDel.id.replace("del_", "")) : toId.replace("del_", "");

        const candidate: CandidateEvaluation = {
          deliveryId: toId,
          pointId: toDel?.pointId,
          coordinate: toDel?.coordinate,
          notes: toDel?.notes,
          distanceMeters: leg.vehicleDistanceMeters,
          straightLineDistanceMeters: straightDist,
          roadPathCoordinates: leg.vehiclePathCoordinates,
          metricUsed: "road" as const,
          durationSeconds: leg.vehicleDurationSeconds,
          cost: leg.vehicleDistanceMeters,
          chosen: true,
          rank: 1,
          deltaMeters: 0,
          reason: "Sequência percorrida na rodada da receita",
        };

        const distStr = legDist >= 1000 ? `${(legDist / 1000).toFixed(2)} km` : `${Math.round(legDist)} m`;

        return {
          stepIndex: idx + 1,
          fromDeliveryId: fromId,
          chosenDeliveryId: toId,
          candidatesEvaluated: [candidate],
          rationale: `Trecho #${idx + 1}: De Parada #${fromLabel} ➔ Para Parada #${toLabel} (${distStr}).`,
          cumulativeDistanceMeters: cumDist,
          cumulativeDurationSeconds: cumDur,
        };
      });
    }
    return undefined;
  }, [focusedAttempt, scenario.deliveries]);

  const activeStepTrace = useMemo(() => {
    if (!activeTraces || activeTraces.length === 0) return null;
    const clamped = Math.max(1, Math.min(currentStepIndex, activeTraces.length));
    return activeTraces[clamped - 1] ?? null;
  }, [activeTraces, currentStepIndex]);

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
        status={labRunner.status}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onExport={handleExportCurrentRun}
        onReset={handleResetSession}
        canExport={!!labRunner.manifest}
      />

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
              onSelectScenario={(newScen) => {
                setScenario(newScen);
                setSelectedAttemptId(null);
                setSelectedLeg(null);
                setSelectedLegIndex(null);
                setCurrentStepIndex(1);
              }}
              disabled={labRunner.status === "running"}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <EndpointControls scenario={scenario} endpoints={endpoints} onChange={setEndpoints} disabled={labRunner.status === "running"} />
              <FutureGroupingControls />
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
              disabled={labRunner.status === "running"}
            />
            <RunControls
              status={labRunner.status}
              progress={labRunner.progress}
              selectedCount={selectedRecipeIds.length}
              formula={formula}
              onRun={handleStartRun}
              onCancel={labRunner.cancelRun}
              onOpenFormulaEditor={() => setIsFormulaEditorOpen(true)}
            />
          </div>
        </div>

        {/* Painel do Meio: Mapa em Largura Total e Inspeção Flutuante */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Visualização Espacial dos Trajetos</h2>
            {selectedLeg && selectedLegIndex !== null && (
              <span className="text-xs text-primary font-medium">
                Trecho #{selectedLegIndex + 1} em inspeção ({((selectedLeg.vehicleDistanceMeters + (selectedLeg.walkDistanceMeters || 0)) / 1000).toFixed(2)} km)
              </span>
            )}
          </div>

          <div className="relative w-full rounded-lg border border-border overflow-hidden">
            <LaboratoryMap
              scenario={scenario}
              endpoints={endpoints}
              attempts={displayedAttempts}
              selectedAttemptId={activeAttemptId}
              activeStepTrace={activeStepTrace}
              activeSequence={focusedAttempt?.routeSequence}
              pinNumberingMode={pinNumberingMode}
              onTogglePinNumberingMode={setPinNumberingMode}
              showRoadDiscarded={showRoadDiscarded}
              showStraightDiscarded={showStraightDiscarded}
              showDiscardedCandidates={showDiscardedCandidates}
              onSelectLeg={handleSelectLeg}
              onSelectAttempt={setSelectedAttemptId}
            />

            {/* Inspeção do Trecho Flutuante Sobre o Mapa (não aperta o mapa lateralmente) */}
            {selectedLeg && selectedLegIndex !== null && (
              <div className="absolute bottom-4 left-4 z-[400] max-w-sm w-full shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150">
                <LegInspector
                  leg={selectedLeg}
                  legIndex={selectedLegIndex}
                  onClose={() => {
                    setSelectedLeg(null);
                    setSelectedLegIndex(null);
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Painel de Explicabilidade Algorítmica e Sequência Completa */}
        {focusedAttempt && focusedAttempt.status === "completed" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Explicabilidade Algorítmica e Sequência Completa ({focusedAttempt.recipeName})</h2>
              <span className="text-xs text-muted-foreground font-mono">{focusedAttempt.routeSequence?.length ?? 0} paradas percorridas</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <StepNavigator
                traces={activeTraces}
                currentStepIndex={currentStepIndex}
                onStepChange={(newStep) => {
                  setCurrentStepIndex(newStep);
                  if (focusedAttempt.legs && focusedAttempt.legs.length >= newStep) {
                    setSelectedLeg(focusedAttempt.legs[newStep - 1]);
                    setSelectedLegIndex(newStep - 1);
                  }
                }}
                showRoadDiscarded={showRoadDiscarded}
                onToggleRoadDiscarded={setShowRoadDiscarded}
                showStraightDiscarded={showStraightDiscarded}
                onToggleStraightDiscarded={setShowStraightDiscarded}
                showDiscardedCandidates={showDiscardedCandidates}
                onToggleDiscardedCandidates={setShowDiscardedCandidates}
              />

              <RouteDetailsList
                scenario={scenario}
                routeSequence={focusedAttempt.routeSequence}
                legs={focusedAttempt.legs}
                currentStepIndex={currentStepIndex}
                onSelectStep={(step) => {
                  setCurrentStepIndex(step);
                  if (focusedAttempt.legs && focusedAttempt.legs.length >= step) {
                    setSelectedLeg(focusedAttempt.legs[step - 1]);
                    setSelectedLegIndex(step - 1);
                  }
                }}
              />
            </div>
          </div>
        )}

        {/* Painel Inferior: Resultados Comparativos */}
        <div className="space-y-3">
          <ComparisonTable attempts={displayedAttempts} formula={formula} selectedAttemptId={activeAttemptId} onSelectAttempt={setSelectedAttemptId} />
        </div>
      </main>

      {/* 3. Modais */}
      <FormulaEditorModal
        isOpen={isFormulaEditorOpen}
        formula={formula}
        onClose={() => setIsFormulaEditorOpen(false)}
        onSave={(newFormula) => {
          setFormula(newFormula);
          if (labRunner.manifest) {
            labRunner.reevaluateRun(newFormula);
          }
        }}
      />

      <ExperimentHistoryModal
        isOpen={isHistoryOpen}
        savedRuns={savedRuns}
        isLoading={isLoadingHistory}
        onClose={() => setIsHistoryOpen(false)}
        onLoadRun={async (loadedManifest) => {
          labRunner.setManifest(loadedManifest);
          setFormula(loadedManifest.formula);
          if (loadedManifest.scenario) {
            setScenario(loadedManifest.scenario);
          } else {
            try {
              const allScenarios = await listScenarios();
              const matched = allScenarios.find((s) => s.title === loadedManifest.scenarioName || s.deliveries.length === loadedManifest.deliveryCount);
              if (matched) {
                setScenario(matched);
              }
            } catch {
              // ignore
            }
          }
          if (loadedManifest.endpoints) {
            setEndpoints(loadedManifest.endpoints);
          }
          setSelectedAttemptId(null);
          setSelectedLeg(null);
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

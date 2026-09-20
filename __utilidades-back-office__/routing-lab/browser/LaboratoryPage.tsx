/**
 * browser/LaboratoryPage.tsx - Página principal da Bancada Visual do Laboratório de Roteirização.
 *
 * Reúne o gerenciador de cenários, catálogo de receitas, editor de fórmulas, controles de extremos,
 * painel de execução com Web Worker desacoplado, mapa interativo e tabela comparativa de deltas.
 */

import { useState, useMemo, useCallback } from "react";
import type { Scenario, ScenarioEndpoints, RouteLeg } from "../core/types";
import type { Recipe } from "../core/recipe";
import type { FormulaDefinition } from "../formulas/definition";
import { LabRegistry } from "../core/registry";
import { PRESET_VEHICLE_DISTANCE } from "../formulas/presets";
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

export const LaboratoryPage = () => {
  // 1. Estado do Cenário e Extremos
  const [scenario, setScenario] = useState<Scenario>(() => generateSyntheticScenario(15, "Cenário Médio (15 entregas)"));

  const [endpoints, setEndpoints] = useState<ScenarioEndpoints>({
    start: { kind: "free" },
    end: { kind: "free" },
  });

  // 2. Estado de Fórmulas e Registro de Receitas
  const [formula, setFormula] = useState<FormulaDefinition>(PRESET_VEHICLE_DISTANCE);
  const [customRecipes, setCustomRecipes] = useState<readonly Recipe[]>([]);
  const baseRegistry = useMemo(() => new LabRegistry(), []);

  const allRecipes = useMemo(() => {
    return [...baseRegistry.listRecipes(), ...customRecipes];
  }, [baseRegistry, customRecipes]);

  const [selectedRecipeIds, setSelectedRecipeIds] = useState<readonly string[]>(["imported-order-individual", "nearest-neighbor-road-v1", "two-opt-directed-v1"]);

  // 3. Modais e Seleções Interativas
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isFormulaEditorOpen, setIsFormulaEditorOpen] = useState(false);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [selectedLeg, setSelectedLeg] = useState<RouteLeg | null>(null);
  const [selectedLegIndex, setSelectedLegIndex] = useState<number | null>(null);

  // 4. Persistência Isolada
  const { savedRuns, isLoading: isLoadingHistory, isQuotaExceeded, persistRun, removeRun } = useLabStorage();

  // 5. Motor de Execução (Web Worker)
  const labRunner = useLabRunner({
    onRunCompleted: (manifest) => {
      void persistRun(manifest);
    },
  });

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
    const pkgJson = exportExperimentPackage(manifestToExport, scenario);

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

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* 1. Cabeçalho */}
      <ExperimentHeader
        scenario={scenario}
        status={labRunner.status}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onExport={handleExportCurrentRun}
        onReset={labRunner.resetRun}
        canExport={!!labRunner.manifest}
      />

      {/* Alerta de Quota Excedida (se houver) */}
      {isQuotaExceeded && (
        <div className="bg-amber-100 text-amber-900 px-4 py-2 text-xs border-b border-amber-200">
          Aviso de armazenamento local: o limite de espaço do navegador foi atingido. Os dados da rodada estão sendo retidos temporariamente em memória.
        </div>
      )}

      {/* 2. Conteúdo Principal */}
      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Painel Superior: Configuração em Grade */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-4">
            <ScenarioEditor currentScenario={scenario} onSelectScenario={setScenario} disabled={labRunner.status === "running"} />
            <EndpointControls scenario={scenario} endpoints={endpoints} onChange={setEndpoints} disabled={labRunner.status === "running"} />
            <FutureGroupingControls />
          </div>

          <div className="space-y-4">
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

        {/* Painel do Meio: Mapa e Inspeção */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Visualização Espacial dos Trajetos</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <LaboratoryMap
                scenario={scenario}
                endpoints={endpoints}
                attempts={displayedAttempts}
                selectedAttemptId={activeAttemptId}
                onSelectLeg={handleSelectLeg}
                onSelectAttempt={setSelectedAttemptId}
              />
            </div>
            <div>
              <LegInspector
                leg={selectedLeg}
                legIndex={selectedLegIndex}
                onClose={() => {
                  setSelectedLeg(null);
                  setSelectedLegIndex(null);
                }}
              />
            </div>
          </div>
        </div>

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
        onLoadRun={(loadedManifest) => {
          labRunner.setManifest(loadedManifest);
          setFormula(loadedManifest.formula);
        }}
        onDeleteRun={removeRun}
        onExportRun={handleExportHistoryRun}
        onImportPackage={handleImportPackage}
      />
    </div>
  );
};

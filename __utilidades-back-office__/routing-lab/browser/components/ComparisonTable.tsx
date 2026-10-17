/**
 * browser/components/ComparisonTable.tsx - Tabela comparativa e ranking de tentativas do laboratório.
 *
 * Suporta separação por modalidades (Individuais, Agrupadas Multimodais e Referências),
 * ordenação estrita do melhor para o pior score com badges de colocação (#1, #2...),
 * métricas detalhadas de paradas e tempos, e dossiê reconciliado de trade-off no topo.
 */

import { Fragment, useState, useMemo } from "react";
import { resolveRunRoutingEngine, type LabRunAttempt } from "../../core/manifest";
import type { FormulaDefinition } from "../../formulas/definition";
import type { RoutingEngineId, OperationalAssumptions } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { BarChart3, Eye, CheckCircle2, AlertOctagon, XCircle, Clock, Copy, Check, Trophy, Scale, Car, Footprints, Layers, Sparkles } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { generateComparisonReport } from "../../core/exportReport";
import { formatDuration } from "../../core/formatDuration";
import { copyToClipboard } from "../exportUtils";
import { routeWalkMeters } from "../../core/walkBreakdown";
import { signalsLoadedOf } from "../../core/timeAudit";
import { computeCohortWinners, evaluateAttemptEligibility } from "../../core/eligibility";
import { buildComparisonMatrix, COMPARISON_SECTIONS, type ComparisonColumn, type ComparisonRow, type ComparisonSectionId } from "../../core/comparisonColumns";
import type { DeliveryServiceSummary } from "../../core/evaluateGrouped";
import { categorizeAttempt, groupAttemptsByCategory, computeTradeOffDossier, type AttemptCategory } from "../../core/categorization";
import { isReferenceAttempt, summarizeEvidenceGaps, type ReferenceRunAttempt } from "../../core/referenceEvaluation";

export interface ComparisonTableProps {
  readonly attempts: readonly LabRunAttempt[];
  readonly formula: FormulaDefinition;
  readonly selectedAttemptId?: string | null;
  readonly onSelectAttempt: (attemptId: string) => void;
  readonly defaultBaselineRecipeId?: string;
  readonly scenarioDeliveryCount?: number;
  readonly routingEngine?: RoutingEngineId;
  readonly assumptions?: Partial<OperationalAssumptions>;
  /** Atendimento do romaneio da rodada (`N × base + M × adicional`), para detalhar a linha Entrega (TASK-BG-067). */
  readonly serviceSummary?: DeliveryServiceSummary;
  /** Fingerprint da malha gravado no manifesto da rodada; codifica o motor usado (TASK-BG-069). */
  readonly runRoadGraphFingerprint?: string;
}

function ReferenceCards({ reference, selected, onSelect }: { reference: ReferenceRunAttempt; selected: boolean; onSelect: () => void }) {
  const provenance = reference.referenceProvenance;
  const metrics = reference.metrics;
  const gaps = summarizeEvidenceGaps(reference);
  const parameterLabels: Record<string, string> = {
    walkingSpeedMps: "Velocidade a pé (km/h)",
    vehicleSpeedKmH: "Velocidade do veículo (km/h)",
    baseDeliverySeconds: "Entrega base (s)",
    additionalPackageSeconds: "Pacote adicional (s)",
    stopOverheadSeconds: "Tempo de parada (s)",
    accessPolicy: "Política de acesso",
    serviceTimeModel: "Modelo de serviço",
  };
  return (
    <section aria-label="Referência humana avaliada" className="rounded-lg border border-purple-500/30 bg-card p-4 space-y-3">
      <h3 className="font-semibold text-sm">{provenance.routeName}</h3>
      <p className="text-xs text-muted-foreground">
        {provenance.evaluationSource === "network" ? "Avaliação viária" : "Avaliação geodésica"} · sequência e agrupamentos humanos preservados · fora do ranking.
      </p>
      {provenance.hasEditedAnchors && <p className="text-xs text-purple-600">Referência com âncoras ajustadas manualmente.</p>}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
        {[
          ["Paradas do roteiro", metrics?.stopCount ?? reference.stops?.length],
          ["Endereços planejados", `${provenance.coverage.plannedDeliveryCount} / ${provenance.coverage.universeDeliveryCount}`],
          ["Distância de veículo", fmtDist(metrics?.vehicleDistanceMeters)],
          ["Distância a pé", fmtDist(routeWalkMeters(metrics))],
          ["Tempo de entrega", fmtDur(metrics?.serviceSeconds)],
          ["Tempo total do roteiro", fmtDur(metrics?.totalModeledTimeSeconds)],
          ["Score experimental", Number.isFinite(reference.score) ? reference.score?.toFixed(1) : "N/D"],
        ].map(([label, value]) => (
          <div key={label} className="rounded border border-border p-2">
            <p className="text-muted-foreground">{label}</p>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Prova de rede: veículo {gaps.vehicleLegs.total - gaps.vehicleLegs.unproven}/{gaps.vehicleLegs.total} trechos; caminhada {gaps.walkSegments.total - gaps.walkSegments.unproven}/
        {gaps.walkSegments.total} segmentos.
      </p>
      {!provenance.coverage.isComplete && <p className="text-xs text-amber-600">Roteiro parcial: há endereços fora dos grupos configurados; deltas indisponíveis.</p>}
      <ul className="text-xs text-muted-foreground">
        {provenance.parameterSources.map((parameter) => (
          <li key={parameter.key}>
            {parameterLabels[parameter.key]}:{" "}
            {typeof parameter.value === "number" ? Number((parameter.key === "walkingSpeedMps" ? parameter.value * 3.6 : parameter.value).toFixed(3)) : parameter.value} ·{" "}
            {parameter.source === "app" ? "JSON do app" : "laboratório"}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        A bancada usa os extremos escolhidos no card 2, tempo de parada, acesso predial e unidades de atendimento próprios. Trechos sem prova viária podem usar estimativa com fator 1,35; por isso os
        totais podem diferir do app.
      </p>
      <details className="text-xs">
        <summary>Perfil exportado pelo app · informativo</summary>
        {provenance.appConfig ? <pre>{JSON.stringify(provenance.appConfig, null, 2)}</pre> : <p>Perfil original indisponível no arquivo legado.</p>}
      </details>
      {reference.error && <p role="alert">{reference.error}</p>}
      {reference.diagnostics?.map((diagnostic, index) => (
        <p key={index} className="text-xs text-amber-600">
          {diagnostic}
        </p>
      ))}
      <button type="button" aria-pressed={selected} onClick={onSelect} className="rounded border border-border px-3 py-1.5 text-xs hover:bg-muted">
        Ver no mapa
      </button>
    </section>
  );
}

type TabCategory = "all" | AttemptCategory;

type EffectiveEngine = "valhalla" | "local" | "local-time" | "synthetic";

const ENGINE_INFO: Record<EffectiveEngine, { label: string; testId: string; tone: string; dot: string; description: string }> = {
  valhalla: {
    label: "Valhalla (Local)",
    testId: "engine-badge-valhalla",
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    dot: "bg-emerald-500",
    description: "Matriz N×N e geometrias multi-stop via serviço local C++ (porta 8002)",
  },
  "local-time": {
    label: "A* por tempo",
    testId: "engine-badge-local-time",
    tone: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30",
    dot: "bg-blue-500",
    description: "Protótipo (TASK-SPIKE-006): grafo viário OSM, A* por tempo com classe da via, conversões e semáforos estimados",
  },
  local: {
    label: "Local (A*)",
    testId: "engine-badge-local",
    tone: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30",
    dot: "bg-blue-500",
    description: "Grafo viário OSM e A* executados no navegador / Node.js",
  },
  synthetic: {
    label: "Geodésico (Sintético)",
    testId: "engine-badge-synthetic",
    tone: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
    dot: "bg-amber-500",
    description: "Linhas geodésicas com estimativa de desvio urbano",
  },
};

const SECTION_ACCENT: Record<ComparisonSectionId, string> = {
  score: "bg-emerald-500",
  distance: "bg-blue-500",
  time: "bg-amber-500",
  execution: "bg-purple-500",
};

function fmtDist(meters?: number | null): string {
  if (meters === undefined || meters === null || Number.isNaN(meters)) return "—";
  if (!Number.isFinite(meters)) return "Infinito";
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${meters.toFixed(0)} m`;
}

// Duração: o formatador único do laboratório (TASK-BG-066). Alias local para manter os pontos de uso.
const fmtDur = formatDuration;

export const ComparisonTable = ({
  attempts,
  formula,
  selectedAttemptId,
  onSelectAttempt,
  defaultBaselineRecipeId = "imported-order-individual",
  scenarioDeliveryCount,
  routingEngine,
  assumptions,
  serviceSummary,
  runRoadGraphFingerprint,
}: ComparisonTableProps) => {
  const [baselineAttemptId, setBaselineAttemptId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabCategory>("all");
  const [ruler, setRuler] = useState<"operational" | "experimental">("operational");
  const [isCopied, setIsCopied] = useState(false);
  const [expandedNames, setExpandedNames] = useState<ReadonlySet<string>>(new Set());
  // Falha da receita com o motivo inteiro num popup, com cópia (TASK-BG-093).
  const [errorAttempt, setErrorAttempt] = useState<LabRunAttempt | null>(null);
  const [isErrorCopied, setIsErrorCopied] = useState(false);

  const reference = attempts.find(isReferenceAttempt);
  const withoutRoadGraph = attempts.some((attempt) => summarizeEvidenceGaps(attempt).withoutRoadGraph);
  // Motor da rodada pela evidência gravada (fingerprint e trechos); a seleção da tela só vale sem evidência (TASK-BG-069).
  const effectiveEngine: EffectiveEngine = resolveRunRoutingEngine({
    roadGraphFingerprint: runRoadGraphFingerprint,
    attempts,
    selected: routingEngine,
    fallback: withoutRoadGraph ? "synthetic" : "local",
  });
  const engine = ENGINE_INFO[effectiveEngine];

  // Categorização das tentativas
  const categorized = useMemo(() => groupAttemptsByCategory(attempts), [attempts]);

  // Dossiê de trade-off (Melhor Individual vs Melhor Agrupada)
  const tradeOff = useMemo(() => computeTradeOffDossier(attempts), [attempts]);

  // Baseline padrão: busca explicitamente a receita de baseline concluída
  const defaultBaselineAttempt = reference ?? attempts.find((a) => a.recipeId === defaultBaselineRecipeId && a.status === "completed");
  const effectiveBaselineId = baselineAttemptId ?? defaultBaselineAttempt?.attemptId ?? null;
  const baselineAttempt = attempts.find((a) => a.attemptId === effectiveBaselineId);

  // Matriz do comparativo (TASK-BG-067): receitas da aba nas colunas, ranking sobre todas as tentativas.
  const matrix = useMemo(() => {
    const sourceList: readonly LabRunAttempt[] = activeTab === "all" ? attempts : categorized[activeTab];
    return buildComparisonMatrix(sourceList, { formula, ruler, baselineAttemptId: effectiveBaselineId, serviceSummary, rankAmong: attempts });
  }, [activeTab, attempts, categorized, formula, ruler, effectiveBaselineId, serviceSummary]);

  const toggleName = (attemptId: string) =>
    setExpandedNames((current) => {
      const next = new Set(current);
      if (next.has(attemptId)) next.delete(attemptId);
      else next.add(attemptId);
      return next;
    });

  const cohortWinners = computeCohortWinners(attempts);

  if (attempts.length === 0) {
    return (
      <div className="space-y-4">
        {reference && <ReferenceCards reference={reference} selected={selectedAttemptId === reference.attemptId} onSelect={() => onSelectAttempt(reference.attemptId)} />}
        <div className="p-8 text-center rounded-lg border border-dashed border-border bg-card">
          <BarChart3 className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
          <p className="text-xs text-muted-foreground">Nenhuma tentativa executada nesta rodada. Selecione as receitas e clique em &quot;Executar&quot;.</p>
        </div>
      </div>
    );
  }

  const getStatusBadge = (status: LabRunAttempt["status"]) => {
    switch (status) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3 w-3" /> Concluída
          </span>
        );
      case "budget-exhausted":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
            <Clock className="h-3 w-3" /> Orçamento
          </span>
        );
      case "incompatible":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-700 dark:text-purple-300">
            <AlertOctagon className="h-3 w-3" /> Incompatível
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <XCircle className="h-3 w-3" /> Cancelada
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-destructive">
            <XCircle className="h-3 w-3" /> Falhou
          </span>
        );
    }
  };

  const getCategoryBadge = (category: AttemptCategory) => {
    switch (category) {
      case "individual":
        return (
          <span
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
            title="Receita veicular individual (ponto a ponto)"
          >
            <Car className="h-2.5 w-2.5" /> Individual
          </span>
        );
      case "grouped":
        return (
          <span
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
            title="Receita multimodal agrupada (veículo + caminhada a pé)"
          >
            <Footprints className="h-2.5 w-2.5" /> Agrupada
          </span>
        );
      case "reference":
        return (
          <span
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20"
            title="Referência humana ou baseline bruta"
          >
            <Layers className="h-2.5 w-2.5" /> Referência
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {reference && <ReferenceCards reference={reference} selected={selectedAttemptId === reference.attemptId} onSelect={() => onSelectAttempt(reference.attemptId)} />}
      {withoutRoadGraph && <p className="text-xs text-amber-600">Rodada sem malha viária · distâncias e tempos geodésicos estimados.</p>}
      {attempts.some((a) => signalsLoadedOf(a.legs ?? []) === 0) && (
        // A Overpass nao respondeu: o A* por tempo rodou sem espera de semaforo (TASK-RF-091).
        <p data-testid="no-signals-warning" className="text-xs text-amber-600 dark:text-amber-400">
          Rodada sem semáforos: a Overpass não respondeu e o tempo do veículo não inclui espera em semáforo. Rode de novo para carregar.
        </p>
      )}
      <div className="text-xs space-y-2">
        <p>Melhor desta rodada, sob este protocolo; sem promoção automática. A referência humana serve à comparação; não orienta a construção das receitas.</p>
        <p>Operacional: menor tempo total completo. Experimental: score sob a mesma fórmula de avaliação.</p>
        <button type="button" aria-pressed={ruler === "operational"} onClick={() => setRuler("operational")}>
          Ranking operacional
        </button>
        {" · "}
        <button type="button" aria-pressed={ruler === "experimental"} onClick={() => setRuler("experimental")}>
          Ranking experimental
        </button>
        {cohortWinners.map((cohort, idx) => (
          <p key={cohort.cohort}>
            Coorte {idx + 1}: individual {attempts.find((a) => a.attemptId === cohort.individual)?.recipeName ?? "sem candidato elegível"}; agrupada{" "}
            {attempts.find((a) => a.attemptId === cohort.grouped)?.recipeName ?? "sem candidato elegível"}. {cohort.tiedAttemptIds.length > 1 ? "Empate entre candidatos; ordem estável por ID." : ""}
          </p>
        ))}
      </div>
      {/* 1. Painel Superior: Dossiê Reconciliado e Cards de Destaque */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Card 1: Melhor Individual */}
        <div className="rounded-lg border border-border bg-card p-3.5 shadow-xs space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Car className="h-3.5 w-3.5" /> Melhor Individual
            </span>
            {tradeOff.bestIndividual && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-[10px]">
                <Trophy className="h-2.5 w-2.5" /> #1 Individual
              </span>
            )}
          </div>
          {tradeOff.bestIndividual ? (
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-foreground truncate max-w-[180px]" title={tradeOff.bestIndividual.recipeName}>
                  {tradeOff.bestIndividual.recipeName}
                  {tradeOff.bestIndividual.recipeVersion && (
                    <span className="text-muted-foreground font-mono font-normal ml-1">
                      ({tradeOff.bestIndividual.recipeVersion.toLowerCase().startsWith("v") ? tradeOff.bestIndividual.recipeVersion : `v${tradeOff.bestIndividual.recipeVersion}`})
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-mono font-bold text-foreground">
                  {tradeOff.bestIndividual.score?.toFixed(1)} {formula.unit}
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground space-y-0.5 font-mono">
                <div>
                  🚗 Veículo: {fmtDist(tradeOff.bestIndividual.metrics?.vehicleDistanceMeters)} ({fmtDur(tradeOff.bestIndividual.metrics?.vehicleTravelSeconds)})
                </div>
                <div>⏱️ Tempo Total: {fmtDur(tradeOff.bestIndividual.metrics?.totalModeledTimeSeconds)}</div>
              </div>
              <button
                type="button"
                onClick={() => onSelectAttempt(tradeOff.bestIndividual!.attemptId)}
                className="mt-1 w-full py-1 px-2 text-[11px] font-medium rounded border border-border bg-muted/40 hover:bg-muted text-foreground transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <Eye className="h-3 w-3" /> Visualizar Rota
              </button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic py-3">Nenhuma receita individual elegível executada.</p>
          )}
        </div>

        {/* Card 2: Melhor Agrupada */}
        <div className="rounded-lg border border-border bg-card p-3.5 shadow-xs space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Footprints className="h-3.5 w-3.5" /> Melhor Agrupada
            </span>
            {tradeOff.bestGrouped && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">
                <Trophy className="h-2.5 w-2.5" /> #1 Agrupada
              </span>
            )}
          </div>
          {tradeOff.bestGrouped ? (
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-foreground truncate max-w-[180px]" title={tradeOff.bestGrouped.recipeName}>
                  {tradeOff.bestGrouped.recipeName}
                  {tradeOff.bestGrouped.recipeVersion && (
                    <span className="text-muted-foreground font-mono font-normal ml-1">
                      ({tradeOff.bestGrouped.recipeVersion.toLowerCase().startsWith("v") ? tradeOff.bestGrouped.recipeVersion : `v${tradeOff.bestGrouped.recipeVersion}`})
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-mono font-bold text-foreground">
                  {tradeOff.bestGrouped.score?.toFixed(1)} {formula.unit}
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground space-y-0.5 font-mono">
                <div>
                  📍 Paradas: {tradeOff.bestGrouped.metrics?.stopCount ?? tradeOff.bestGrouped.stops?.length ?? "—"}
                  {scenarioDeliveryCount ? ` (de ${scenarioDeliveryCount} entregas)` : ""}
                </div>
                <div>
                  🚗 Veic: {fmtDist(tradeOff.bestGrouped.metrics?.vehicleDistanceMeters)} · 🚶 A pé: {fmtDist(routeWalkMeters(tradeOff.bestGrouped.metrics))}
                </div>
                <div>⏱️ Tempo Total: {fmtDur(tradeOff.bestGrouped.metrics?.totalModeledTimeSeconds)}</div>
              </div>
              <button
                type="button"
                onClick={() => onSelectAttempt(tradeOff.bestGrouped!.attemptId)}
                className="mt-1 w-full py-1 px-2 text-[11px] font-medium rounded border border-border bg-muted/40 hover:bg-muted text-foreground transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <Eye className="h-3 w-3" /> Visualizar Rota
              </button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic py-3">Nenhuma receita agrupada elegível executada.</p>
          )}
        </div>

        {/* Card 3: Balanço e Trade-off Reconciliado */}
        <div className="rounded-lg border border-border bg-card p-3.5 shadow-xs space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-600 dark:text-purple-400">
              <Scale className="h-3.5 w-3.5" /> Balanço Multimodal (Trade-off)
            </span>
            {tradeOff.winnerCategory && (
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  tradeOff.winnerCategory === "grouped"
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : tradeOff.winnerCategory === "individual"
                      ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                <Sparkles className="h-2.5 w-2.5" />
                {tradeOff.winnerCategory === "grouped" ? "Agrupada Vence" : tradeOff.winnerCategory === "individual" ? "Individual Vence" : "Empate"}
              </span>
            )}
          </div>
          {tradeOff.bestIndividual && tradeOff.bestGrouped && tradeOff.vehicleDistanceDeltaMeters !== null ? (
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Deslocamento Veicular:</span>
                <span className={`font-mono font-semibold ${(tradeOff.vehicleDistanceDeltaMeters ?? 0) <= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                  {(tradeOff.vehicleDistanceDeltaMeters ?? 0) <= 0 ? "Economia de " : "Acréscimo de "}
                  {fmtDist(Math.abs(tradeOff.vehicleDistanceDeltaMeters ?? 0))}
                  {tradeOff.vehicleDistanceDeltaPercent !== null ? ` (${tradeOff.vehicleDistanceDeltaPercent.toFixed(1)}%)` : ""}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Custo de Caminhada:</span>
                <span className="font-mono text-foreground">
                  {tradeOff.walkingDistanceDeltaMeters !== null && tradeOff.walkingDistanceDeltaMeters >= 0 ? "+" : ""}
                  {fmtDist(tradeOff.walkingDistanceDeltaMeters)} ({tradeOff.walkingTimeDeltaSeconds !== null && tradeOff.walkingTimeDeltaSeconds >= 0 ? "+" : ""}
                  {fmtDur(tradeOff.walkingTimeDeltaSeconds)})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Consolidação de Paradas:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  {tradeOff.stopCountReduction !== null
                    ? `${-tradeOff.stopCountReduction} paradas (${tradeOff.stopCountReductionPercent === null ? "—" : (-tradeOff.stopCountReductionPercent).toFixed(0)}%)`
                    : "—"}
                </span>
              </div>
              <div className="pt-1 border-t border-border/60 text-[10px] text-muted-foreground italic leading-tight">{tradeOff.verdictExplanation}</div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic py-3">{tradeOff.verdictExplanation}</p>
          )}
        </div>
      </div>

      {/* 2. Tabela Comparativa com Tabs de Categorias */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {/* Barra Superior com Título, Tabs e Ações */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-3 border-b border-border bg-muted/20">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-foreground">
                {LAB_LABELS.SECTIONS.RESULTS} ({attempts.length})
              </h3>
            </div>

            {/* Tabs de Filtro de Categorias */}
            <div className="flex items-center rounded-md border border-border bg-background p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  activeTab === "all" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Todas ({attempts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("individual")}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  activeTab === "individual" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                🚗 Individuais ({categorized.individual.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("grouped")}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  activeTab === "grouped" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                🚶📦 Agrupadas ({categorized.grouped.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("reference")}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  activeTab === "reference" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                👤 Referências ({categorized.reference.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground self-end sm:self-auto">
            {/* Motor e fórmula da rodada, sempre visíveis no cabeçalho (TASK-BG-067) */}
            <span data-testid={engine.testId} title={engine.description} className={cn("inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-semibold", engine.tone)}>
              <span className={cn("h-2 w-2 rounded-full", engine.dot)} aria-hidden="true" />
              <span className="font-normal opacity-80">Motor:</span>
              <span>{engine.label}</span>
            </span>
            <span data-testid="formula-badge" title={formula.description ?? formula.name} className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-0.5 text-[10px]">
              <span className="text-muted-foreground">Fórmula:</span>
              <span className="font-semibold text-foreground">{formula.name}</span>
              <span className="font-mono text-muted-foreground">({formula.unit})</span>
            </span>
            {effectiveEngine === "valhalla" && (
              <span
                data-testid="valhalla-costing-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] bg-primary/10 text-primary font-medium border border-primary/20"
                title="Premissas operacionais do Valhalla aplicadas nas rotas"
              >
                <span>Valhalla:</span>
                <span className="font-mono">
                  {/* Semáforo fora: sem efeito no Valhalla 3.9 (medido; TASK-BG-063). Manobra só pesa na escolha do caminho. */}
                  {assumptions?.valhallaAdvanced?.auto?.top_speed ?? 50} km/h · manobra {assumptions?.valhallaAdvanced?.auto?.maneuver_penalty ?? 5}s (escolha do caminho, fora do tempo)
                </span>
              </span>
            )}
            {selectedAttemptId && (
              <button type="button" onClick={() => onSelectAttempt("")} className="text-primary hover:underline font-medium cursor-pointer">
                Selecionar primeira rota
              </button>
            )}
            <div>
              Baseline de comparação: <span className="font-semibold text-foreground">{baselineAttempt?.recipeName ?? "Nenhum"}</span>
            </div>
            <button
              type="button"
              onClick={async () => {
                const text = generateComparisonReport(attempts, formula, { ruler, baselineAttemptId: effectiveBaselineId, serviceSummary, engineLabel: engine.label });
                const ok = await copyToClipboard(text);
                if (ok) {
                  setIsCopied(true);
                  setTimeout(() => setIsCopied(false), 2000);
                }
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
              title="Copiar relatório comparativo dos resultados em Markdown para IA"
            >
              {isCopied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
              <span>{isCopied ? "Copiado!" : "Copiar Log"}</span>
            </button>
          </div>
        </div>

        {/* Matriz comparativa: receitas nas colunas, métricas nas linhas (TASK-BG-067) */}
        {matrix.columns.length === 0 ? (
          <p className="py-6 text-center text-xs italic text-muted-foreground">Nenhuma receita encontrada para a categoria selecionada.</p>
        ) : (
          <>
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className="sticky left-0 z-10 min-w-[200px] bg-card text-[11px] uppercase tracking-wide">
                    Métrica
                  </TableHead>
                  {matrix.columns.map((column) => renderColumnHead(column))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {COMPARISON_SECTIONS.map((section) => {
                  const rows = matrix.rows.filter((row) => row.section === section.id);
                  if (rows.length === 0) return null;
                  return (
                    <Fragment key={section.id}>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableCell colSpan={matrix.columns.length + 1} className="py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          <span className={cn("mr-2 inline-block h-3 w-1 rounded-full align-middle", SECTION_ACCENT[section.id])} aria-hidden="true" />
                          {section.label}
                        </TableCell>
                      </TableRow>
                      {rows.map((row) => (
                        <TableRow key={row.id} data-testid={`row-${row.id}`}>
                          <TableHead
                            scope="row"
                            className={cn("sticky left-0 z-10 h-auto bg-card py-2 font-medium text-foreground", row.level === "parcel" && "pl-6 font-normal text-muted-foreground")}
                          >
                            {row.level === "parcel" ? `· ${row.label}` : row.label}
                            {row.hint && <span className="block text-[10px] font-normal text-muted-foreground">{row.hint}</span>}
                          </TableHead>
                          {renderRowCells(row)}
                        </TableRow>
                      ))}
                    </Fragment>
                  );
                })}
                <TableRow className="hover:bg-transparent" data-testid="row-actions">
                  <TableHead scope="row" className="sticky left-0 z-10 bg-card font-medium text-foreground">
                    Ações
                  </TableHead>
                  {matrix.columns.map((column) => {
                    const id = column.attempt.attemptId;
                    const isSelected = id === selectedAttemptId;
                    return (
                      <TableCell key={id} className={cn("text-center", columnTint(column))}>
                        <div className="flex flex-col items-center gap-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn("h-7 w-7", isSelected && "bg-primary/10 text-primary ring-1 ring-primary/40")}
                            onClick={() => onSelectAttempt(isSelected ? "" : id)}
                            aria-pressed={isSelected}
                            aria-label={`Ver ${column.shortName} no mapa`}
                            title={isSelected ? "Tentativa ativa exibida no mapa (clique para alternar)" : "Visualizar trajeto desta receita no mapa"}
                          >
                            <Eye aria-hidden="true" />
                          </Button>
                          {!column.isBaseline && column.attempt.status === "completed" && (
                            <Button type="button" variant="link" size="sm" className="h-auto p-0 text-[10px] text-muted-foreground" onClick={() => setBaselineAttemptId(id)}>
                              Definir base
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    );
                  })}
                </TableRow>
              </TableBody>
            </Table>
            <div className="flex flex-wrap items-center gap-4 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/60" aria-hidden="true" /> Melhor valor da linha (entre as receitas)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-border bg-background" aria-hidden="true" /> Igual nas receitas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-purple-500/30" aria-hidden="true" /> Referência (fora do ranking)
              </span>
            </div>
          </>
        )}
      </div>
      <Dialog open={errorAttempt !== null} onOpenChange={(open) => !open && setErrorAttempt(null)}>
        <DialogContent className="max-w-2xl">
          <DialogTitle>
            {LAB_LABELS.ATTEMPT_ERROR.TITLE} {errorAttempt?.recipeName}
          </DialogTitle>
          <DialogDescription>{LAB_LABELS.ATTEMPT_ERROR.DESCRIPTION}</DialogDescription>
          <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted/40 p-3 font-mono text-xs text-foreground">{errorAttempt?.error}</pre>
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              onClick={async () => {
                if (!errorAttempt?.error) return;
                const ok = await copyToClipboard(`Receita: ${errorAttempt.recipeName} (${errorAttempt.recipeId})\nStatus: falhou\n\n${errorAttempt.error}`);
                if (ok) setIsErrorCopied(true);
              }}
            >
              {isErrorCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{isErrorCopied ? LAB_LABELS.ATTEMPT_ERROR.COPIED : LAB_LABELS.ATTEMPT_ERROR.COPY}</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  function columnTint(column: ComparisonColumn): string | undefined {
    if (column.isReference) return "bg-purple-500/5";
    if (column.rank === 1) return "bg-emerald-500/5";
    return undefined;
  }

  function renderColumnHead(column: ComparisonColumn) {
    const id = column.attempt.attemptId;
    const expanded = expandedNames.has(id);
    const reasons = evaluateAttemptEligibility(column.attempt).reasons;
    return (
      <TableHead
        key={id}
        scope="col"
        data-testid={`column-${id}`}
        className={cn(
          "h-auto min-w-[120px] py-3 text-center align-bottom",
          column.isReference && "bg-purple-500/10",
          column.rank === 1 && "border-t-2 border-t-emerald-500 bg-emerald-500/5",
          id === selectedAttemptId && "ring-1 ring-inset ring-primary/40"
        )}
      >
        <div className="flex flex-col items-center gap-1">
          {column.isReference ? (
            <span className="text-[10px] font-semibold text-purple-700 dark:text-purple-300">Ref</span>
          ) : column.rank === 1 ? (
            <Badge className="border-transparent bg-emerald-500/15 px-2 py-0 text-[10px] text-emerald-700 dark:text-emerald-300">{column.isTie ? "Empate #1" : "1º colocado"}</Badge>
          ) : column.rank ? (
            <span className="font-mono text-[10px] text-muted-foreground">{column.rank}º</span>
          ) : (
            <span className="text-[10px] text-muted-foreground">—</span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-auto whitespace-normal px-1 py-0 text-sm font-semibold text-foreground underline decoration-dotted underline-offset-4"
            title={column.fullName}
            aria-expanded={expanded}
            onClick={() => toggleName(id)}
          >
            {expanded ? column.fullName : column.shortName}
          </Button>
          <div className="flex items-center gap-1">
            {getCategoryBadge(categorizeAttempt(column.attempt))}
            {!column.isReference && column.attempt.recipeVersion && (
              <span
                data-testid={`badge-version-${id}`}
                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-muted/60 text-muted-foreground border border-border"
                title={`Versão da receita: ${column.attempt.recipeVersion}`}
              >
                {column.attempt.recipeVersion.toLowerCase().startsWith("v") ? column.attempt.recipeVersion : `v${column.attempt.recipeVersion}`}
              </span>
            )}
          </div>
          {column.isBaseline && <span className="text-[9px] font-bold text-primary">BASELINE</span>}
          {column.isReference ? (
            <span className="text-[10px] font-normal text-muted-foreground">Fora do ranking · referência avaliada</span>
          ) : column.attempt.status !== "completed" ? (
            <>
              <span title={reasons.join("; ")}>{getStatusBadge(column.attempt.status)}</span>
              {column.attempt.status === "failed" && column.attempt.error && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 px-2 text-[10px]"
                  aria-label={`${LAB_LABELS.ATTEMPT_ERROR.VIEW_ARIA} ${column.attempt.recipeName}`}
                  onClick={() => {
                    setIsErrorCopied(false);
                    setErrorAttempt(column.attempt);
                  }}
                >
                  {LAB_LABELS.ATTEMPT_ERROR.VIEW}
                </Button>
              )}
            </>
          ) : column.rank === null ? (
            <span className="text-[10px] font-normal text-amber-700 dark:text-amber-300" title={reasons.join("; ")}>
              Fora do ranking
            </span>
          ) : null}
        </div>
      </TableHead>
    );
  }

  function renderCell(cell: ComparisonRow["cells"][number], column: ComparisonColumn, key: string) {
    return (
      <TableCell key={key} className={cn("text-center font-mono tabular-nums", columnTint(column))}>
        <span className={cn(cell.best && "rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300")}>{cell.text}</span>
        {cell.detail && <span className="block text-[10px] text-muted-foreground">{cell.detail}</span>}
      </TableCell>
    );
  }

  function renderRowCells(row: ComparisonRow) {
    const merge = row.merge;
    if (!merge) return matrix.columns.map((column, i) => renderCell(row.cells[i]!, column, column.attempt.attemptId));
    const covered = matrix.columns.slice(merge.start, merge.start + merge.span);
    const scopeText = merge.scope === "all" ? `igual em todas (${merge.span})` : covered.some((c) => c.isReference) ? `igual em ${merge.span}, com a referência` : `igual nas ${merge.span} receitas`;
    const pill = (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-0.5 text-[11px] text-foreground">
        <span className="font-semibold">{merge.text}</span>
        {merge.detail && <span className="text-muted-foreground">· {merge.detail}</span>}
        <span className="text-muted-foreground">· {scopeText}</span>
      </span>
    );
    return matrix.columns.flatMap((column, i) => {
      if (i === merge.start) {
        return [
          <TableCell key="merged" colSpan={merge.span} className="bg-muted/30 text-center">
            {pill}
          </TableCell>,
        ];
      }
      if (i > merge.start && i < merge.start + merge.span) return [];
      return [renderCell(row.cells[i]!, column, column.attempt.attemptId)];
    });
  }
};

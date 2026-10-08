/**
 * browser/components/ComparisonTable.tsx - Tabela comparativa e ranking de tentativas do laboratório.
 *
 * Suporta separação por modalidades (Individuais, Agrupadas Multimodais e Referências),
 * ordenação estrita do melhor para o pior score com badges de colocação (#1, #2...),
 * métricas detalhadas de paradas e tempos, e dossiê reconciliado de trade-off no topo.
 */

import { useState, useMemo } from "react";
import type { LabRunAttempt } from "../../core/manifest";
import type { FormulaDefinition } from "../../formulas/definition";
import type { RoutingEngineId, OperationalAssumptions } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { BarChart3, Eye, CheckCircle2, AlertOctagon, XCircle, Clock, Copy, Check, Trophy, Scale, Car, Footprints, Layers, Sparkles, Package } from "lucide-react";
import { generateComparisonReport } from "../../core/exportReport";
import { copyToClipboard } from "../exportUtils";
import { routeWalkMeters } from "../../core/walkBreakdown";
import { signalsLoadedOf, sumTimeBreakdown, timeBreakdownLines } from "../../core/timeAudit";
import { rankLabAttempts, comparisonRanks, isComparisonTie, comparisonCohort, computeCohortWinners, canCompareMetrics, evaluateAttemptEligibility } from "../../core/eligibility";
import { categorizeAttempt, groupAttemptsByCategory, computeTradeOffDossier, type AttemptCategory } from "../../core/categorization";
import { isReferenceAttempt, canCompareWithReference, summarizeEvidenceGaps, type ReferenceRunAttempt } from "../../core/referenceEvaluation";

export interface ComparisonTableProps {
  readonly attempts: readonly LabRunAttempt[];
  readonly formula: FormulaDefinition;
  readonly selectedAttemptId?: string | null;
  readonly onSelectAttempt: (attemptId: string) => void;
  readonly defaultBaselineRecipeId?: string;
  readonly scenarioDeliveryCount?: number;
  readonly routingEngine?: RoutingEngineId;
  readonly assumptions?: Partial<OperationalAssumptions>;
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

function fmtDist(meters?: number | null): string {
  if (meters === undefined || meters === null || Number.isNaN(meters)) return "—";
  if (!Number.isFinite(meters)) return "Infinito";
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${meters.toFixed(0)} m`;
}

function fmtDur(seconds?: number | null): string {
  if (seconds === undefined || seconds === null || Number.isNaN(seconds)) return "—";
  if (!Number.isFinite(seconds)) return "—";
  if (seconds >= 3600) {
    const totalMinutes = Math.round(seconds / 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h}h ${m}min`;
  }
  if (seconds >= 60) {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return s > 0 ? `${m}min ${s}s` : `${m} min`;
  }
  return `${Math.round(seconds)} s`;
}

export const ComparisonTable = ({
  attempts,
  formula,
  selectedAttemptId,
  onSelectAttempt,
  defaultBaselineRecipeId = "imported-order-individual",
  scenarioDeliveryCount,
  routingEngine,
  assumptions,
}: ComparisonTableProps) => {
  const [baselineAttemptId, setBaselineAttemptId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabCategory>("all");
  const [ruler, setRuler] = useState<"operational" | "experimental">("operational");
  const [isCopied, setIsCopied] = useState(false);

  const reference = attempts.find(isReferenceAttempt);
  const withoutRoadGraph = attempts.some((attempt) => summarizeEvidenceGaps(attempt).withoutRoadGraph);
  const hasValhallaEvidence = attempts.some((a) => a.legs?.some((l) => l.evidence?.providerId === "valhalla"));
  const effectiveEngine: "valhalla" | "local" | "local-time" | "synthetic" =
    routingEngine === "valhalla" || hasValhallaEvidence ? "valhalla" : routingEngine === "local-time" ? "local-time" : routingEngine === "local" || !withoutRoadGraph ? "local" : "synthetic";

  // Categorização das tentativas
  const categorized = useMemo(() => groupAttemptsByCategory(attempts), [attempts]);

  // Dossiê de trade-off (Melhor Individual vs Melhor Agrupada)
  const tradeOff = useMemo(() => computeTradeOffDossier(attempts), [attempts]);

  // Baseline padrão: busca explicitamente a receita de baseline concluída
  const defaultBaselineAttempt = reference ?? attempts.find((a) => a.recipeId === defaultBaselineRecipeId && a.status === "completed");
  const effectiveBaselineId = baselineAttemptId ?? defaultBaselineAttempt?.attemptId ?? null;
  const baselineAttempt = attempts.find((a) => a.attemptId === effectiveBaselineId);
  const baselineScore = baselineAttempt?.score ?? null;

  // Ordenação dentro do filtro ativo: elegíveis pelo menor score primeiro, inelegíveis no final
  const attemptsToDisplay = useMemo(() => {
    let sourceList: readonly LabRunAttempt[];
    if (activeTab === "all") {
      sourceList = attempts;
    } else {
      sourceList = categorized[activeTab];
    }
    const ranked = rankLabAttempts(sourceList, { profile: "strict", ruler });
    return [...ranked.rankedEligible, ...ranked.ineligible];
  }, [activeTab, attempts, categorized, ruler]);

  const rankMap = useMemo(() => comparisonRanks(attempts, { profile: "strict", ruler }), [attempts, ruler]);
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
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-muted/40 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground font-medium">Motor de rotas:</span>
          {effectiveEngine === "valhalla" ? (
            <span
              data-testid="engine-badge-valhalla"
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Valhalla (Local)
            </span>
          ) : effectiveEngine === "local-time" ? (
            <span
              data-testid="engine-badge-local-time"
              title="Protótipo (TASK-SPIKE-006): tempo com classe da via, conversões e semáforos estimados"
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/30"
            >
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              A* por tempo
            </span>
          ) : effectiveEngine === "local" ? (
            <span
              data-testid="engine-badge-local"
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/30"
            >
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              Local (A*)
            </span>
          ) : (
            <span
              data-testid="engine-badge-synthetic"
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30"
            >
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Geodésico (Sintético)
            </span>
          )}
        </div>
        <div className="text-[11px] text-muted-foreground">
          {effectiveEngine === "valhalla"
            ? "Matriz N×N e geometrias multi-stop via serviço local C++ (porta 8002)"
            : effectiveEngine === "local-time"
              ? "Grafo viário OSM, A* por tempo com conversões e semáforos do OSM (valores estimados)"
              : effectiveEngine === "local"
                ? "Grafo viário OSM e A* executados no navegador / Node.js"
                : "Linhas geodésicas com estimativa de desvio urbano"}
        </div>
      </div>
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
            {effectiveEngine === "valhalla" && (
              <span
                data-testid="valhalla-costing-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] bg-primary/10 text-primary font-medium border border-primary/20"
                title="Premissas operacionais do Valhalla aplicadas nas rotas"
              >
                <span>Valhalla:</span>
                <span className="font-mono">
                  {assumptions?.valhallaAdvanced?.auto?.top_speed ?? 50} km/h · semáforo {assumptions?.valhallaAdvanced?.auto?.traffic_signal_penalty ?? 15}s · manobra{" "}
                  {assumptions?.valhallaAdvanced?.auto?.maneuver_penalty ?? 5}s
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
                const text = generateComparisonReport(attempts, formula);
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

        {/* Tabela de Dados */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 px-3 w-10 text-center">
                  #
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Receita
                </th>
                <th scope="col" className="py-2.5 px-2">
                  Modalidade
                </th>
                <th scope="col" className="py-2.5 px-2">
                  Status
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  Score ({formula.unit})
                </th>
                <th scope="col" className="py-2.5 px-2 text-center">
                  Paradas
                </th>
                <th scope="col" className="py-2.5 px-2.5 text-right" title="Distância total percorrida somando veículo e caminhada a pé (malha viária)">
                  Dist. Total (veículo + a pé)
                </th>
                <th scope="col" className="py-2.5 px-2.5 text-right" title="Distância viária percorrida pelo veículo (malha viária)">
                  Dist. Veículo (malha viária)
                </th>
                <th scope="col" className="py-2.5 px-2.5 text-right" title="Caminhada a pé como a conta usa: rede de ruas até o ponto em frente a cada endereço + trecho final até o pino">
                  Dist. Caminhada (rede + trecho final)
                </th>
                <th scope="col" className="py-2.5 px-2.5 text-right">
                  Tempo Total
                </th>
                <th scope="col" className="py-2.5 px-2 text-right">
                  Tempo Veículo
                </th>
                <th scope="col" className="py-2.5 px-2 text-right">
                  Tempo a Pé
                </th>
                <th scope="col" className="py-2.5 px-2 text-right">
                  Operações / CPU
                </th>
                <th scope="col" className="py-2.5 px-2 text-center">
                  Delta %
                </th>
                <th scope="col" className="py-2.5 px-3 text-center">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {attemptsToDisplay.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-6 text-center text-muted-foreground italic">
                    Nenhuma receita encontrada para a categoria selecionada.
                  </td>
                </tr>
              ) : (
                attemptsToDisplay.map((attempt) => {
                  const isSelected = attempt.attemptId === selectedAttemptId;
                  const isBaseline = attempt.attemptId === effectiveBaselineId;
                  const score = attempt.score;
                  const metrics = attempt.metrics;
                  const category = categorizeAttempt(attempt);
                  const isReference = category === "reference";
                  const rankNumber = rankMap.get(attempt.attemptId);

                  let deltaPercent: string | null = null;
                  let isBetter = false;
                  if (
                    baselineAttempt &&
                    (isReferenceAttempt(baselineAttempt) ? canCompareWithReference(attempt, baselineAttempt) : canCompareMetrics(attempt, baselineAttempt)) &&
                    attempt.comparisonContext?.formulaFingerprint === baselineAttempt.comparisonContext?.formulaFingerprint &&
                    score !== undefined &&
                    baselineScore !== null &&
                    Number.isFinite(score) &&
                    Number.isFinite(baselineScore) &&
                    baselineScore > 0
                  ) {
                    const diff = ((score - baselineScore) / baselineScore) * 100;
                    deltaPercent = `${diff > 0 ? "+" : ""}${diff.toFixed(1)}%`;
                    isBetter = diff < 0; // Para métricas de custo/tempo/distância, menor é melhor
                  }

                  const stopCount = metrics?.stopCount ?? attempt.stops?.length ?? (category === "grouped" ? "—" : (attempt.routeSequence?.length ?? "—"));
                  const totalDistance = metrics ? metrics.vehicleDistanceMeters + metrics.walkStreetMeters + metrics.estimatedAccessMeters : undefined;

                  return (
                    <tr key={attempt.attemptId} className={`hover:bg-muted/30 transition-colors ${isSelected ? "bg-primary/5 font-medium" : ""}`}>
                      {/* Posição no Ranking */}
                      <td className="py-2 px-3 text-center">
                        {isReference ? (
                          <span
                            className="inline-flex items-center justify-center px-1.5 py-0.2 rounded text-[10px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20"
                            title="Referência de base (não disputa ranking algorítmico)"
                          >
                            Ref
                          </span>
                        ) : rankNumber ? (
                          rankNumber === 1 ? (
                            <span className="inline-flex items-center justify-center px-1 py-0.2 rounded text-[10px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400">
                              {isComparisonTie(attempt, attempts, { ruler }) ? "Empate #1" : "🏆 #1"}
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center text-[11px] font-mono text-muted-foreground">#{rankNumber}</span>
                          )
                        ) : (
                          <span className="text-muted-foreground text-[11px]">—</span>
                        )}
                      </td>

                      {/* Nome da Receita */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">{attempt.recipeName}</span>
                          <span className="text-[10px] px-1 py-0.2 rounded bg-muted text-muted-foreground font-mono">v{attempt.recipeVersion}</span>
                          {isBaseline && <span className="text-[9px] px-1 py-0.2 rounded bg-primary/20 text-primary font-bold">BASELINE</span>}
                        </div>
                      </td>

                      {/* Modalidade */}
                      <td className="py-2.5 px-2">
                        {getCategoryBadge(category)}
                        <span className="block text-[10px]">
                          {comparisonCohort(attempt) ? `Coorte ${cohortWinners.findIndex((c) => c.cohort === comparisonCohort(attempt)) + 1}` : "Comparabilidade não comprovada"}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-2">
                        {getStatusBadge(attempt.status)}
                        <span className="block text-[10px]" title={evaluateAttemptEligibility(attempt).reasons.join("; ")}>
                          {isReferenceAttempt(attempt) ? "Fora do ranking · referência avaliada" : evaluateAttemptEligibility(attempt).reasons[0]}
                        </span>
                      </td>

                      {/* Score */}
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        {score !== undefined && Number.isFinite(score) ? score.toLocaleString(undefined, { maximumFractionDigits: 1 }) : "—"}
                      </td>

                      {/* Paradas Físicas */}
                      <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">
                        {stopCount !== "—" ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Package className="h-3 w-3 opacity-60" /> {stopCount}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>

                      {/* Distância Total (veículo + a pé) */}
                      <td className="py-2.5 px-2.5 text-right font-mono font-semibold text-foreground">{fmtDist(totalDistance)}</td>

                      {/* Distância Veicular */}
                      <td className="py-2.5 px-2.5 text-right font-mono text-muted-foreground">{fmtDist(metrics?.vehicleDistanceMeters)}</td>

                      {/* Distância a Pé */}
                      <td className="py-2.5 px-2 text-right font-mono text-muted-foreground">{fmtDist(routeWalkMeters(metrics))}</td>

                      {/* Tempo Total Modelado */}
                      <td
                        className="py-2.5 px-2.5 text-right font-mono font-semibold text-foreground"
                        title={
                          metrics ? `Trânsito: ${fmtDur(metrics.vehicleTravelSeconds)} · Caminhada: ${fmtDur(metrics.walkingSeconds)} · Atendimento: ${fmtDur(metrics.serviceSeconds)}` : undefined
                        }
                      >
                        {fmtDur(metrics?.totalModeledTimeSeconds)}
                      </td>

                      {/* Tempo Veículo (no A* por tempo, aberto por tipo: TASK-RF-091) */}
                      <td className="py-2.5 px-2 text-right font-mono text-muted-foreground">
                        {fmtDur(metrics?.vehicleTravelSeconds)}
                        {(() => {
                          const parcels = sumTimeBreakdown(attempt.legs ?? []);
                          if (!parcels) return null;
                          return (
                            <div data-testid={`time-breakdown-${attempt.attemptId}`} className="text-[10px] text-muted-foreground/80 whitespace-nowrap" title={timeBreakdownLines(parcels).join(" · ")}>
                              🚦 {parcels.signals.count} · ↱ {parcels.rightTurns.count} · ↰ {parcels.leftTurns.count} · ↺ {parcels.uTurns.count}
                            </div>
                          );
                        })()}
                      </td>

                      {/* Tempo a Pé */}
                      <td className="py-2.5 px-2 text-right font-mono text-muted-foreground">{fmtDur(metrics?.walkingSeconds)}</td>

                      {/* Operações / Duração CPU */}
                      <td className="py-2.5 px-2 text-right font-mono text-muted-foreground text-[11px]">
                        <div>{attempt.operationsUsed.toLocaleString()} ops</div>
                        <div className="text-[10px] text-muted-foreground/70">{attempt.durationMs !== undefined ? `${attempt.durationMs} ms` : "—"}</div>
                      </td>

                      {/* Delta % */}
                      <td className="py-2.5 px-2 text-center font-mono">
                        {isBaseline ? (
                          <span className="text-muted-foreground text-[11px]">0.0%</span>
                        ) : deltaPercent ? (
                          <span className={`text-[11px] font-semibold ${isBetter ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>{deltaPercent}</span>
                        ) : (
                          "—"
                        )}
                      </td>

                      {/* Ações */}
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectAttempt(isSelected ? "" : attempt.attemptId)}
                            title={isSelected ? "Tentativa ativa exibida no mapa (clique para alternar)" : "Visualizar trajeto desta receita no mapa"}
                            className={`p-1 rounded transition-colors ${isSelected ? "text-primary bg-primary/10 ring-1 ring-primary/40" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                            aria-pressed={isSelected}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {!isBaseline && attempt.status === "completed" && (
                            <button type="button" onClick={() => setBaselineAttemptId(attempt.attemptId)} className="text-[10px] text-muted-foreground hover:text-foreground underline">
                              Definir Base
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

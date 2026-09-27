/**
 * browser/components/StepNavigator.tsx - Navegador passo a passo e explicabilidade algorítmica.
 *
 * Permite avançar perna por perna, inspecionando exatamente os dados avaliados pelo algoritmo,
 * as alternativas concorrentes analisadas e o motivo da escolha ou descarte.
 */

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, HelpCircle, CheckCircle2, XCircle, AlertTriangle, Copy, Check } from "lucide-react";
import type { StepDecisionTrace } from "../../core/trace";
import { generateStepTraceReport } from "../../core/exportReport";
import { copyToClipboard } from "../exportUtils";

export interface StepNavigatorProps {
  readonly traces?: readonly StepDecisionTrace[];
  readonly currentStepIndex: number;
  readonly onStepChange: (newStepIndex: number) => void;
  readonly showRoadDiscarded?: boolean;
  readonly onToggleRoadDiscarded?: (show: boolean) => void;
  readonly showStraightDiscarded?: boolean;
  readonly onToggleStraightDiscarded?: (show: boolean) => void;
  /** Compatibilidade */
  readonly showDiscardedCandidates?: boolean;
  readonly onToggleDiscardedCandidates?: (show: boolean) => void;
  readonly className?: string;
}

export const StepNavigator: React.FC<StepNavigatorProps> = ({
  traces,
  currentStepIndex,
  onStepChange,
  showRoadDiscarded = true,
  onToggleRoadDiscarded,
  showStraightDiscarded = true,
  onToggleStraightDiscarded,
  showDiscardedCandidates,
  onToggleDiscardedCandidates,
  className = "",
}) => {
  const [isCopied, setIsCopied] = useState(false);

  if (!traces || traces.length === 0) {
    return <div className={`p-4 rounded-lg border border-border bg-card text-muted-foreground text-xs text-center ${className}`}>Nenhuma trilha de decisão algorítmica capturada para esta rota.</div>;
  }

  const effectiveRoadDiscarded = showRoadDiscarded ?? showDiscardedCandidates ?? true;
  const effectiveStraightDiscarded = showStraightDiscarded ?? showDiscardedCandidates ?? true;

  const totalSteps = traces.length;
  const clampedStep = Math.max(1, Math.min(currentStepIndex, totalSteps));
  const currentTrace = traces[clampedStep - 1];

  const handlePrev = () => {
    if (clampedStep > 1) {
      onStepChange(clampedStep - 1);
    }
  };

  const handleNext = () => {
    if (clampedStep < totalSteps) {
      onStepChange(clampedStep + 1);
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) {
      onStepChange(val);
    }
  };

  const formatDistance = (meters?: number): string => {
    if (meters === undefined || isNaN(meters)) return "—";
    return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${meters.toFixed(0)} m`;
  };

  const formatDuration = (seconds?: number): string => {
    if (seconds === undefined || isNaN(seconds)) return "—";
    const mins = Math.round(seconds / 60);
    return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}min` : `${mins} min`;
  };

  const isReconstructed = currentTrace?.kind === "reconstructed_sequence";

  return (
    <div className={`rounded-lg border border-border bg-card p-4 space-y-4 shadow-sm ${className}`}>
      {/* Cabeçalho e Controles de Navegação */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-primary" aria-hidden="true" />
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">{isReconstructed ? "Sequência Explicada Passo a Passo" : "Explicabilidade Algorítmica Passo a Passo"}</h3>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${
                isReconstructed ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
              }`}
            >
              {isReconstructed ? "Sequência Explicada" : "Decisão Observada"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const text = generateStepTraceReport(traces);
              const ok = await copyToClipboard(text);
              if (ok) {
                setIsCopied(true);
                setTimeout(() => setIsCopied(false), 2000);
              }
            }}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
            title="Copiar trilha completa de explicabilidade em Markdown para IA"
          >
            {isCopied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
            <span>{isCopied ? "Copiado!" : "Copiar Trilha"}</span>
          </button>

          <button
            type="button"
            onClick={handlePrev}
            disabled={clampedStep <= 1}
            className="p-1.5 rounded-md border border-border bg-background hover:bg-muted text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="Passo anterior"
            aria-label="Passo anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="text-xs font-mono font-medium px-2 py-1 bg-muted rounded border border-border text-foreground">
            Passo {clampedStep} de {totalSteps}
          </span>

          <button
            type="button"
            onClick={handleNext}
            disabled={clampedStep >= totalSteps}
            className="p-1.5 rounded-md border border-border bg-background hover:bg-muted text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="Próximo passo"
            aria-label="Próximo passo"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Slider e Toggles de Camadas do Mapa */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Início</span>
          <span>Deslize para navegar pelas pernas da rota</span>
          <span>Fim</span>
        </div>
        <input type="range" min={1} max={totalSteps} value={clampedStep} onChange={handleSliderChange} className="w-full accent-primary cursor-pointer" aria-label="Controle deslizante de passo" />

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
          <label className="flex items-center gap-2 font-medium text-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={effectiveRoadDiscarded}
              onChange={(e) => {
                onToggleRoadDiscarded?.(e.target.checked);
                onToggleDiscardedCandidates?.(e.target.checked);
              }}
              className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
            />
            <span className="w-3.5 h-1 bg-purple-600 rounded inline-block" />
            <span>Malha viária dos descartados (pontilhado roxo)</span>
          </label>

          <label className="flex items-center gap-2 font-medium text-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={effectiveStraightDiscarded}
              onChange={(e) => {
                onToggleStraightDiscarded?.(e.target.checked);
                onToggleDiscardedCandidates?.(e.target.checked);
              }}
              className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
            />
            <span className="w-3.5 h-1 bg-amber-500 rounded inline-block" />
            <span>Linhas retas aéreas (pontilhado âmbar)</span>
          </label>
        </div>
      </div>

      {/* Cartão de Justificativa e Estatísticas Acumuladas */}
      <div className="rounded-md border border-primary/20 bg-primary/5 p-3 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-foreground">
            Origem:{" "}
            {!currentTrace.fromDeliveryId || currentTrace.fromDeliveryId === "start-external" || currentTrace.fromDeliveryId === "origin"
              ? "Ponto de Partida do Veículo 🚗"
              : currentTrace.fromDeliveryId.startsWith("stop_")
                ? `Parada #${currentTrace.fromDeliveryId.replace("stop_", "").replace("pt-del_", "").replace("del_", "")}`
                : currentTrace.fromDeliveryId.replace("del_", "")}
            {" ➔ "}
            Destino Escolhido:{" "}
            {currentTrace.chosenDeliveryId === "start-external" || currentTrace.chosenDeliveryId.endsWith("-return")
              ? "Retorno ao Veículo / Base 🏁"
              : currentTrace.chosenDeliveryId.startsWith("stop_")
                ? `Parada #${currentTrace.chosenDeliveryId.replace("stop_", "").replace("pt-del_", "").replace("del_", "")}`
                : currentTrace.chosenDeliveryId.replace("del_", "")}
          </div>
          <div className="flex items-center gap-3 text-muted-foreground">
            <span>
              Acumulado: <strong className="text-foreground">{formatDistance(currentTrace.cumulativeDistanceMeters)}</strong>
            </span>
            <span>
              Tempo: <strong className="text-foreground">{formatDuration(currentTrace.cumulativeDurationSeconds)}</strong>
            </span>
          </div>
        </div>

        <p className="text-foreground leading-relaxed">{currentTrace.rationale}</p>
      </div>

      {/* Tabela Comparativa de Opções Avaliadas */}
      <div className="space-y-2">
        {currentTrace.candidatesEvaluated.some((c) => c.metricUsed === "straight_line" || c.reason?.includes("sem malha") || c.reason?.includes("geodésica")) && (
          <div className="flex items-start gap-2 p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-medium">
            <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Atenção:</strong> Esta rodada foi calculada sem malha viária OSM carregada. As distâncias abaixo são estimativas geodésicas (Haversine 1.25x) e os traçados no mapa seguem linhas
              retas diretas entre as paradas.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-foreground">
            {isReconstructed
              ? "Trecho Percorrido na Rota:"
              : currentTrace.candidatesEvaluated.length > 1
                ? `Opções Avaliadas pelo Algoritmo (${currentTrace.candidatesEvaluated.length}):`
                : "Trecho Percorrido na Rota:"}
          </h4>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            {isReconstructed
              ? "● Sequência explicada a posteriori (não representa busca heurística com descarte)"
              : currentTrace.candidatesEvaluated.length > 1
                ? "● Em verde: métrica utilizada pelo algoritmo neste passo"
                : "● Trilha sequencial estruturada a partir dos trechos da rota"}
          </span>
        </div>

        <div className="overflow-x-auto border border-border rounded-md">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted text-muted-foreground border-b border-border">
              <tr>
                <th className="py-2 px-2.5 font-medium">Rank</th>
                <th className="py-2 px-2.5 font-medium">Parada</th>
                <th className="py-2 px-2.5 font-medium">
                  {currentTrace.candidatesEvaluated.some((c) => c.metricUsed === "straight_line" || c.reason?.includes("geodésica")) ? "Distância Estimada (Geodésica 1.25x)" : "Malha Viária (Ruas)"}
                </th>
                <th className="py-2 px-2.5 font-medium">Linha Reta (Aérea)</th>
                <th className="py-2 px-2.5 font-medium">Diferença (Δ)</th>
                <th className="py-2 px-2.5 font-medium">Justificativa / Motivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {currentTrace.candidatesEvaluated.map((c) => {
                const label =
                  c.pointId ??
                  (c.deliveryId === "start-external"
                    ? "Veículo / Base 🚗"
                    : c.deliveryId.endsWith("-return")
                      ? "Retorno ao Veículo 🏁"
                      : c.deliveryId.startsWith("stop_")
                        ? `Parada #${c.deliveryId.replace("stop_", "").replace("pt-del_", "").replace("del_", "")}`
                        : c.deliveryId.replace("del_", ""));
                const isWinner = c.chosen;
                const isRoadDecisive = c.metricUsed !== "straight_line";
                const deltaStr =
                  c.deltaMeters !== undefined && c.deltaMeters > 0 ? `+${Math.round(c.deltaMeters)} m` : c.deltaMeters !== undefined && c.deltaMeters < 0 ? `${Math.round(c.deltaMeters)} m` : "—";

                return (
                  <tr key={c.deliveryId} className={`transition-colors ${isWinner ? "bg-emerald-500/10 font-medium" : "hover:bg-muted/40"}`}>
                    <td className="py-2 px-2.5">
                      <div className="flex items-center gap-1.5">
                        {isWinner ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5 text-amber-500/80" aria-hidden="true" />}
                        <span>#{c.rank}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2.5">
                      <span className="font-semibold text-foreground">{label}</span>
                      {c.notes && <span className="block text-[10px] text-muted-foreground truncate max-w-[140px]">{c.notes}</span>}
                    </td>
                    {/* Distância na Malha Viária */}
                    <td className="py-2 px-2.5">
                      {isRoadDecisive ? (
                        <span
                          className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 font-mono bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-500/30 text-[11px]"
                          title="Distância na malha viária utilizada na decisão do algoritmo"
                        >
                          ✓ {formatDistance(c.distanceMeters)}
                        </span>
                      ) : (
                        <span className="font-mono text-muted-foreground text-[11px]">{formatDistance(c.distanceMeters)}</span>
                      )}
                    </td>
                    {/* Distância em Linha Reta */}
                    <td className="py-2 px-2.5">
                      {!isRoadDecisive ? (
                        <span
                          className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 font-mono bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-500/30 text-[11px]"
                          title="Distância em linha reta utilizada na decisão do algoritmo"
                        >
                          ✓ {formatDistance(c.straightLineDistanceMeters)}
                        </span>
                      ) : (
                        <span className="font-mono text-muted-foreground text-[11px]">{formatDistance(c.straightLineDistanceMeters)}</span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-muted-foreground">{deltaStr}</td>
                    <td className="py-2 px-2.5 text-muted-foreground text-[11px]">{c.reason ?? (isWinner ? "Opção escolhida" : "Descartado")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

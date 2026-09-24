/**
 * browser/components/ComparisonTable.tsx - Tabela comparativa e ranking de tentativas do laboratório.
 */

import { useState } from "react";
import type { LabRunAttempt } from "../../core/manifest";
import type { FormulaDefinition } from "../../formulas/definition";
import { LAB_LABELS } from "../labels";
import { BarChart3, Eye, CheckCircle2, AlertOctagon, XCircle, Clock, Copy, Check } from "lucide-react";
import { generateComparisonReport } from "../../core/exportReport";
import { copyToClipboard } from "../exportUtils";

export interface ComparisonTableProps {
  readonly attempts: readonly LabRunAttempt[];
  readonly formula: FormulaDefinition;
  readonly selectedAttemptId?: string | null;
  readonly onSelectAttempt: (attemptId: string) => void;
  readonly defaultBaselineRecipeId?: string;
}

export const ComparisonTable = ({ attempts, formula, selectedAttemptId, onSelectAttempt, defaultBaselineRecipeId = "imported-order-individual" }: ComparisonTableProps) => {
  const [baselineAttemptId, setBaselineAttemptId] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  if (attempts.length === 0) {
    return (
      <div className="p-8 text-center rounded-lg border border-dashed border-border bg-card">
        <BarChart3 className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
        <p className="text-xs text-muted-foreground">Nenhuma tentativa executada nesta rodada. Selecione as receitas e clique em &quot;Executar&quot;.</p>
      </div>
    );
  }

  // Baseline padrão: busca explicitamente a receita de baseline (ex: imported-order-individual) concluída
  const defaultBaselineAttempt = attempts.find((a) => a.recipeId === defaultBaselineRecipeId && a.status === "completed");
  const effectiveBaselineId = baselineAttemptId ?? defaultBaselineAttempt?.attemptId ?? null;
  const baselineAttempt = attempts.find((a) => a.attemptId === effectiveBaselineId);
  const baselineScore = baselineAttempt?.score ?? null;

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
            <Clock className="h-3 w-3" /> Orçamento Esgotado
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

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-foreground">
            {LAB_LABELS.SECTIONS.RESULTS} ({attempts.length} tentativas)
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          {selectedAttemptId && (
            <button type="button" onClick={() => onSelectAttempt("")} className="text-primary hover:underline font-medium cursor-pointer">
              Exibir todas as rotas no mapa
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

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
            <tr>
              <th scope="col" className="py-2.5 px-3">
                Receita
              </th>
              <th scope="col" className="py-2.5 px-3">
                Status
              </th>
              <th scope="col" className="py-2.5 px-3 text-right">
                Score ({formula.unit})
              </th>
              <th scope="col" className="py-2.5 px-3 text-right">
                Distância Veicular
              </th>
              <th scope="col" className="py-2.5 px-3 text-right">
                Tempo Modelado
              </th>
              <th scope="col" className="py-2.5 px-3 text-right">
                Operações
              </th>
              <th scope="col" className="py-2.5 px-3 text-right">
                Duração
              </th>
              <th scope="col" className="py-2.5 px-3 text-center">
                Delta %
              </th>
              <th scope="col" className="py-2.5 px-3 text-center">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {attempts.map((attempt) => {
              const isSelected = attempt.attemptId === selectedAttemptId;
              const isBaseline = attempt.attemptId === effectiveBaselineId;
              const score = attempt.score;
              const metrics = attempt.metrics;

              let deltaPercent: string | null = null;
              let isBetter = false;
              if (score !== undefined && baselineScore !== null && Number.isFinite(score) && Number.isFinite(baselineScore) && baselineScore > 0) {
                const diff = ((score - baselineScore) / baselineScore) * 100;
                deltaPercent = `${diff > 0 ? "+" : ""}${diff.toFixed(1)}%`;
                isBetter = diff < 0; // Para métricas de custo/tempo/distância, menor é melhor
              }

              return (
                <tr key={attempt.attemptId} className={`hover:bg-muted/30 transition-colors ${isSelected ? "bg-primary/5 font-medium" : ""}`}>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-foreground">{attempt.recipeName}</span>
                      <span className="text-[10px] px-1 py-0.2 rounded bg-muted text-muted-foreground font-mono">v{attempt.recipeVersion}</span>
                      {isBaseline && <span className="text-[9px] px-1 py-0.2 rounded bg-primary/20 text-primary font-bold">BASELINE</span>}
                    </div>
                  </td>

                  <td className="py-2.5 px-3">{getStatusBadge(attempt.status)}</td>

                  <td className="py-2.5 px-3 text-right font-mono font-semibold">
                    {score !== undefined && Number.isFinite(score) ? score.toLocaleString(undefined, { maximumFractionDigits: 1 }) : "—"}
                  </td>

                  <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                    {metrics?.vehicleDistanceMeters !== undefined && Number.isFinite(metrics.vehicleDistanceMeters) ? `${(metrics.vehicleDistanceMeters / 1000).toFixed(2)} km` : "—"}
                  </td>

                  <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                    {metrics?.totalModeledTimeSeconds !== undefined && Number.isFinite(metrics.totalModeledTimeSeconds) ? `${(metrics.totalModeledTimeSeconds / 60).toFixed(1)} min` : "—"}
                  </td>

                  <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">{attempt.operationsUsed.toLocaleString()}</td>

                  <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">{attempt.durationMs !== undefined ? `${attempt.durationMs} ms` : "—"}</td>

                  <td className="py-2.5 px-3 text-center font-mono">
                    {isBaseline ? (
                      <span className="text-muted-foreground text-[11px]">0.0%</span>
                    ) : deltaPercent ? (
                      <span className={`text-[11px] font-semibold ${isBetter ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>{deltaPercent}</span>
                    ) : (
                      "—"
                    )}
                  </td>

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
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

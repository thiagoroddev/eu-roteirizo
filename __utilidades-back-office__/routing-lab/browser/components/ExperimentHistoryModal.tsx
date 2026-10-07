/**
 * browser/components/ExperimentHistoryModal.tsx - Modal de histórico de rodadas e importação/exportação.
 *
 * Apresenta as rodadas anteriores com identificação visual rica:
 * - Nome limpo do romaneio/cenário
 * - Badge "EDITADO" para romaneios podados interativamente
 * - Código AT (últimos 4 caracteres da rota, ex.: ES9Q, 9D6V)
 * - Bairro predominante identificado nas entregas
 * - Quantidade de entregas ATIVAS reais na rodada (sem herdar contagens originais obsoletas)
 * - Filtro rápido de busca por texto
 */

import { useState, useMemo } from "react";
import type { LabRunManifest } from "../../core/manifest";
import { LAB_LABELS } from "../labels";
import { History, X, Trash2, Download, Upload, CheckCircle2, FolderOpen, Search, Scissors, MapPin, Package, Navigation } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface ExperimentHistoryModalProps {
  readonly isOpen: boolean;
  readonly savedRuns: readonly LabRunManifest[];
  readonly isLoading: boolean;
  readonly onClose: () => void;
  readonly onLoadRun: (manifest: LabRunManifest) => void;
  readonly onDeleteRun: (runId: string) => void;
  readonly onExportRun: (manifest: LabRunManifest) => void;
  readonly onImportPackage: (file: File) => void;
}

import { isManifestEdited, formatScenarioDisplayName, extractShortAtCode, extractManifestNeighborhood, getRoutingEngineLabel, sortRunsNewestFirst } from "../historyHelpers";

export const ExperimentHistoryModal = ({ isOpen, savedRuns, isLoading, onClose, onLoadRun, onDeleteRun, onExportRun, onImportPackage }: ExperimentHistoryModalProps) => {
  const [searchTerm, setSearchTerm] = useState("");

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportPackage(file);
    }
  };

  const filteredRuns = useMemo(() => {
    const sortedRuns = sortRunsNewestFirst(savedRuns);
    const term = searchTerm.trim().toLowerCase();
    if (!term) return sortedRuns;

    return sortedRuns.filter((run) => {
      const displayTitle = formatScenarioDisplayName(run.scenarioName).toLowerCase();
      const rawTitle = run.scenarioName.toLowerCase();
      const runId = run.runId.toLowerCase();
      const formula = run.formula.name.toLowerCase();
      const { shortAt } = extractShortAtCode(run);
      const neigh = extractManifestNeighborhood(run)?.toLowerCase();

      return (
        displayTitle.includes(term) || rawTitle.includes(term) || runId.includes(term) || formula.includes(term) || (shortAt && shortAt.toLowerCase().includes(term)) || (neigh && neigh.includes(term))
      );
    });
  }, [savedRuns, searchTerm]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-3xl rounded-xl border border-border bg-card p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
        {/* 1. Cabeçalho do Modal */}
        <div className="flex items-center justify-between border-b border-border pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">Histórico de Experimentos</h2>
            <span className="text-xs text-muted-foreground font-mono">
              ({savedRuns.length} {savedRuns.length === 1 ? "salvo" : "salvos"})
            </span>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted transition-colors cursor-pointer" aria-label="Fechar modal de histórico">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* 2. Barra de Ações: Importar Pacote + Filtro de Busca */}
        <div className="flex flex-col gap-2 p-3 rounded-lg bg-muted/30 border border-border shrink-0 text-xs">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="font-semibold text-foreground block">Intercâmbio de Experimentos Offline</span>
              <span className="text-muted-foreground text-[11px]">
                Carregue ou compartilhe pacotes no formato <code>eu-roteirizo/lab-experiment/v1</code>.
              </span>
            </div>

            <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 font-medium cursor-pointer transition-colors shadow-xs shrink-0">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{LAB_LABELS.ACTIONS.IMPORT}</span>
              <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          <div className="relative w-full pt-1">
            <Search className="absolute left-2.5 top-[calc(50%+2px)] -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrar por nome, AT, bairro ou fórmula..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-input bg-background text-foreground text-xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
        </div>

        {/* 3. Lista de Rodadas Salvas com Identificação Clara */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[220px]">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Carregando histórico...</div>
          ) : savedRuns.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Nenhum experimento salvo no armazenamento local.</div>
          ) : filteredRuns.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Nenhum experimento encontrado para a busca atual.</div>
          ) : (
            filteredRuns.map((run) => {
              const isEdited = isManifestEdited(run);
              const displayTitle = formatScenarioDisplayName(run.scenarioName);
              const { shortAt, fullAt } = extractShortAtCode(run);
              const neighborhood = extractManifestNeighborhood(run);

              return (
                <div
                  key={run.runId}
                  data-testid={`history-card-${run.runId}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-background hover:bg-muted/30 transition-all text-xs shadow-xs"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Linha 1: Título do Romaneio + Badges (Editado, AT, Bairro, Tentativas) */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-foreground truncate" title={run.scenarioName}>
                        {displayTitle}
                      </span>

                      {/* Badge EDITADO */}
                      {isEdited && (
                        <span
                          data-testid="badge-edited"
                          className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                        >
                          <Scissors className="h-3 w-3" aria-hidden="true" />
                          EDITADO
                        </span>
                      )}

                      {/* Código AT (últimos 4 caracteres) */}
                      {shortAt && (
                        <span
                          data-testid="badge-at"
                          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-bold text-foreground border border-border"
                          title={fullAt ? `Código AT completo: ${fullAt}` : undefined}
                        >
                          AT: {shortAt}
                        </span>
                      )}

                      <Badge data-testid="badge-engine" variant="outline" className="px-1.5 py-0.5 text-[10px]">
                        Motor: {getRoutingEngineLabel(run.roadGraphFingerprint)}
                      </Badge>

                      {/* Bairro */}
                      {neighborhood && (
                        <span data-testid="badge-neighborhood" className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                          <MapPin className="h-3 w-3 text-primary/70 shrink-0" aria-hidden="true" />
                          <span>{neighborhood}</span>
                        </span>
                      )}

                      {/* Tentativas */}
                      <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {run.attempts.length} tentativas
                      </span>
                    </div>

                    {/* Linha 2: Contagem Ativa Real de Entregas e Pacotes + Fórmula */}
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <Navigation className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <span>
                          {run.deliveryCount} {isEdited ? "paradas ativas" : "paradas"}
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-1">
                        <Package className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        <span>{run.packageCount} pacotes</span>
                      </span>

                      <span className="text-muted-foreground">
                        Fórmula: <strong className="text-foreground font-medium">{run.formula.name}</strong>
                      </span>
                    </div>

                    {/* Linha 3: Timestamp de criação e ID técnico */}
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground/70 font-mono">
                      <span>Criado em: {new Date(run.createdAt).toLocaleString("pt-BR")}</span>
                      <span>•</span>
                      <span className="truncate max-w-[200px]" title={run.runId}>
                        {run.runId}
                      </span>
                    </div>
                  </div>

                  {/* Ações na Direita */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadRun(run);
                        onClose();
                      }}
                      title="Carregar para a bancada"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-input bg-background hover:bg-muted text-foreground text-xs font-medium cursor-pointer transition-colors shadow-xs"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>Abrir</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onExportRun(run)}
                      title="Exportar pacote JSON"
                      className="p-1.5 rounded-md border border-input bg-background hover:bg-muted text-foreground cursor-pointer transition-colors"
                      aria-label={`Exportar rodada ${run.runId}`}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteRun(run.runId)}
                      title="Excluir rodada"
                      className="p-1.5 rounded-md border border-input bg-background hover:bg-destructive/10 text-destructive cursor-pointer transition-colors"
                      aria-label={`Excluir rodada ${run.runId}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 4. Rodapé do Modal */}
        <div className="flex justify-end pt-3 border-t border-border shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

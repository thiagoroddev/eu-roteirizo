/**
 * browser/components/ExperimentHistoryModal.tsx - Modal de histórico de rodadas e importação/exportação.
 */

import type { LabRunManifest } from "../../core/manifest";
import { LAB_LABELS } from "../labels";
import { History, X, Trash2, Download, Upload, CheckCircle2, FolderOpen } from "lucide-react";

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

export const ExperimentHistoryModal = ({ isOpen, savedRuns, isLoading, onClose, onLoadRun, onDeleteRun, onExportRun, onImportPackage }: ExperimentHistoryModalProps) => {
  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportPackage(file);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-2xl rounded-xl border border-border bg-card p-6 shadow-xl space-y-4 max-h-[85vh] flex flex-col">
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between border-b border-border pb-3 flex-shrink-0">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">Histórico de Experimentos</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted transition-colors">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Barra de Ações: Importar Pacote */}
        <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border flex-shrink-0 text-xs">
          <div>
            <span className="font-semibold text-foreground block">Intercâmbio de Experimentos Offline</span>
            <span className="text-muted-foreground text-[11px]">
              Carregue ou compartilhe pacotes no formato <code>eu-roteirizo/lab-experiment/v1</code>.
            </span>
          </div>

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 font-medium cursor-pointer transition-colors shadow-sm">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {LAB_LABELS.ACTIONS.IMPORT}
            <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        {/* Lista de Rodadas Salvas */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[200px]">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Carregando histórico...</div>
          ) : savedRuns.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Nenhum experimento salvo no armazenamento local.</div>
          ) : (
            savedRuns.map((run) => (
              <div key={run.runId} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted/30 transition-colors text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-semibold text-foreground truncate">{run.runId}</span>
                    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.2 rounded bg-muted text-muted-foreground font-medium">
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      {run.attempts.length} tentativas
                    </span>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    Cenário: {run.scenarioName} | Fórmula: {run.formula.name} | Criado em: {new Date(run.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadRun(run);
                      onClose();
                    }}
                    title="Carregar para a bancada"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-input bg-background hover:bg-muted text-foreground text-[11px]"
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    Abrir
                  </button>

                  <button type="button" onClick={() => onExportRun(run)} title="Exportar pacote JSON" className="p-1 rounded border border-input bg-background hover:bg-muted text-foreground">
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteRun(run.runId)}
                    title="Excluir rodada"
                    className="p-1 rounded border border-input bg-background hover:bg-destructive/10 text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé do Modal */}
        <div className="flex justify-end pt-3 border-t border-border flex-shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors">
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

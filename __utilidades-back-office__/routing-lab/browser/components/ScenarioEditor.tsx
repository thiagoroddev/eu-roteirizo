/**
 * browser/components/ScenarioEditor.tsx - Editor e seletor rápido de cenários com suporte a romaneios brutos e extremos.
 */

import { useState } from "react";
import type { ComparisonScopeMode, Scenario, ScenarioEndpoints } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { parseScenarioFile } from "../scenarioImport";
import { ComparisonScopeControls } from "./ComparisonScopeControls";
import { Button } from "@/components/ui/button";
import { MapPin, FileUp, Repeat, ArrowRight, Flag, XCircle, Pencil, PlusCircle, Download, AlertTriangle } from "lucide-react";
import { UI_LABELS } from "../../../../src/constants";

export interface ScenarioEditorProps {
  readonly currentScenario: Scenario;
  readonly baseScenario?: Scenario;
  readonly scopeMode?: ComparisonScopeMode;
  readonly onToggleScope?: (mode: ComparisonScopeMode) => void;
  readonly onSelectScenario: (scenario: Scenario) => void;
  readonly endpoints?: ScenarioEndpoints;
  readonly onChangeEndpoints?: (endpoints: ScenarioEndpoints) => void;
  readonly onSetStartEndpoint?: (deliveryId: string) => void;
  readonly disabled?: boolean;
  /** Dispara o modo de edição visual do romaneio no mapa */
  readonly onStartEditingScenario?: () => void;
  readonly isEditingScenario?: boolean;
  /** Dispara o modo de criação de romaneio do zero no mapa */
  readonly onStartCreatingScenario?: () => void;
  readonly isCreatingScenario?: boolean;
  /** Indica se o cenário ativo é exportável como planilha SPX (criado ou editado) */
  readonly isExportable?: boolean;
  /** Callback para disparar o download da planilha (.xlsx) */
  readonly onExportSpreadsheet?: () => void;
}

export const ScenarioEditor = ({
  currentScenario,
  baseScenario,
  scopeMode,
  onToggleScope,
  onSelectScenario,
  endpoints,
  onChangeEndpoints,
  onSetStartEndpoint,
  disabled = false,
  onStartEditingScenario,
  isEditingScenario = false,
  onStartCreatingScenario,
  isCreatingScenario = false,
  isExportable = false,
  onExportSpreadsheet,
}: ScenarioEditorProps) => {
  const [isImporting, setIsImporting] = useState(false);

  const totalPackages = currentScenario.deliveries.reduce((acc, d) => acc + d.packages.length, 0);

  const hasIndependentStart = endpoints?.start.kind === "externalCoordinate" && !!endpoints.start.externalCoordinate;
  const isCircular = hasIndependentStart && endpoints?.end.kind === "returnToOrigin";
  const startDeliveryId = endpoints?.start.kind === "fixedDelivery" ? endpoints.start.deliveryId : undefined;
  const startDeliveryIndex = startDeliveryId ? currentScenario.deliveries.findIndex((d) => d.id === startDeliveryId) : -1;
  const startDelivery = startDeliveryIndex >= 0 ? currentScenario.deliveries[startDeliveryIndex] : null;

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const result = await parseScenarioFile(file);
      onSelectScenario(result.scenario);
      console.info(`[routing-lab] Cenário/romaneio carregado com sucesso via "${file.name}":`, result.description);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[routing-lab] Erro ao importar romaneio "${file.name}":`, msg);
      alert(`Erro ao importar romaneio: ${msg}`);
    } finally {
      setIsImporting(false);
      event.target.value = "";
    }
  };

  const handleToggleCircular = (circular: boolean) => {
    if (!onChangeEndpoints || !endpoints) return;
    if (circular && !hasIndependentStart) {
      alert("Para ativar a rota circular, defina primeiro o ponto de partida independente do veículo clicando em qualquer área do mapa.");
      return;
    }
    onChangeEndpoints({
      ...endpoints,
      end: circular ? { kind: "returnToOrigin" } : { kind: "free" },
    });
  };

  const handleClearStartDelivery = () => {
    if (!onChangeEndpoints || !endpoints) return;
    onChangeEndpoints({
      ...endpoints,
      start: { kind: "free" },
      end: endpoints.end.kind === "returnToOrigin" ? { kind: "free" } : endpoints.end,
    });
  };

  const handleSelectStartDelivery = (deliveryId: string) => {
    if (onChangeEndpoints && endpoints) {
      onChangeEndpoints({
        ...endpoints,
        start: { kind: "fixedDelivery", deliveryId },
        end: endpoints.end.kind === "returnToOrigin" ? { kind: "free" } : endpoints.end,
      });
    }
    if (onSetStartEndpoint) {
      onSetStartEndpoint(deliveryId);
    }
  };

  return (
    <div className="p-4 rounded-lg border border-border bg-card space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">{LAB_LABELS.SECTIONS.SCENARIO}</h3>
        </div>
        <span className="text-xs text-muted-foreground font-medium">
          {currentScenario.deliveries.length === 0 ? "Nenhum romaneio ativo" : `${currentScenario.deliveries.length} entregas · ${totalPackages} pacotes`}
        </span>
      </div>

      {/* Same notice and count as the app (TASK-BG-057): packages without a usable coordinate never vanish silently. */}
      {(currentScenario.unlocatedPackageCount ?? 0) > 0 && (
        <p role="status" className="flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {UI_LABELS.ADDRESS_IDENTITY.UNLOCATED_PACKAGES(currentScenario.unlocatedPackageCount ?? 0)}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Controles de Ação de Romaneio */}
        <div className="flex flex-col justify-end gap-1">
          <label className="block text-xs font-medium text-foreground mb-1">
            <span className="inline-flex items-center gap-1">
              <Pencil className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
              Ações do Romaneio
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={isEditingScenario ? "secondary" : "outline"}
              size="sm"
              disabled={disabled || isImporting || isCreatingScenario || currentScenario.deliveries.length === 0}
              onClick={onStartEditingScenario}
              className={`flex-1 min-w-[130px] h-9 text-xs font-semibold ${isEditingScenario ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500/25" : ""}`}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{isEditingScenario ? "Editando Romaneio no Mapa..." : LAB_LABELS.SCENARIO_MAP_EDITOR.EDIT_BUTTON}</span>
            </Button>

            <Button
              type="button"
              variant={isCreatingScenario ? "secondary" : "outline"}
              size="sm"
              data-testid="create-scenario-btn"
              disabled={disabled || isImporting || isEditingScenario}
              onClick={onStartCreatingScenario}
              className={`flex-1 min-w-[120px] h-9 text-xs font-semibold ${
                isCreatingScenario ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25" : ""
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>{isCreatingScenario ? "Criando..." : LAB_LABELS.SCENARIO_CREATOR.CREATE_BUTTON}</span>
            </Button>

            {isExportable && onExportSpreadsheet && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="export-spreadsheet-btn"
                disabled={disabled || isImporting}
                onClick={onExportSpreadsheet}
                title={LAB_LABELS.EXPORT_SPREADSHEET.TOOLTIP}
                className="flex-1 min-w-[150px] h-9 text-xs font-semibold border-purple-500/40 text-purple-700 dark:text-purple-300 hover:bg-purple-500/10"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{LAB_LABELS.EXPORT_SPREADSHEET.BUTTON}</span>
              </Button>
            )}
          </div>
        </div>

        {/* Upload de Planilha Bruta ou JSON */}
        <div>
          <label htmlFor="scenario-file-upload" className="block text-xs font-medium text-foreground mb-1">
            <span className="inline-flex items-center gap-1">
              <FileUp className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              Importar Romaneio Bruto (XLSX, CSV ou JSON)
            </span>
          </label>
          <input
            id="scenario-file-upload"
            type="file"
            accept=".xlsx,.xls,.csv,.json"
            disabled={disabled || isImporting || isEditingScenario || isCreatingScenario}
            onChange={handleFileUpload}
            className="w-full text-xs text-muted-foreground file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-muted file:text-foreground hover:file:bg-muted/80 cursor-pointer"
          />
        </div>
      </div>

      {/* Indicador e Seletor de Escopo Comparável (quando há referência exportada) */}
      {baseScenario && scopeMode && onToggleScope && (
        <ComparisonScopeControls scenario={currentScenario} baseScenario={baseScenario} scopeMode={scopeMode} onToggleScope={onToggleScope} disabled={disabled} />
      )}

      {/* Controles Dinâmicos de Circuito (Circular vs. Aberto) e Ponto Inicial */}
      {onChangeEndpoints && endpoints && (
        <div className="pt-2 border-t border-border/80 grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Tipo de Circuito */}
          <div>
            <span className="block text-xs font-medium text-foreground mb-1.5">Tipo de Circuito da Rota:</span>
            <div className="grid grid-cols-2 gap-1.5 bg-muted/50 p-1 rounded-md border border-border">
              <button
                type="button"
                disabled={disabled}
                aria-pressed={!isCircular}
                onClick={() => handleToggleCircular(false)}
                className={`flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded transition-all cursor-pointer ${
                  !isCircular ? "bg-background text-foreground shadow-xs font-semibold" : "text-muted-foreground hover:text-foreground"
                }`}
                title="A rota termina na última entrega visitada (não retorna à origem)"
              >
                <ArrowRight className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
                <span>Rota Aberta</span>
              </button>
              <button
                type="button"
                disabled={disabled || !hasIndependentStart}
                aria-pressed={isCircular}
                onClick={() => handleToggleCircular(true)}
                className={`flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded transition-all cursor-pointer ${
                  !hasIndependentStart
                    ? "opacity-40 cursor-not-allowed text-muted-foreground"
                    : isCircular
                      ? "bg-background text-foreground shadow-xs font-semibold ring-1 ring-red-500/50"
                      : "text-muted-foreground hover:text-foreground"
                }`}
                title={
                  hasIndependentStart
                    ? "A rota retorna ao ponto inicial do veículo após a última entrega (circuito fechado)"
                    : "Rota circular requer ponto de partida independente (clique no mapa para posicionar o veículo fora das entregas)"
                }
              >
                <Repeat className={`h-3.5 w-3.5 ${isCircular ? "text-red-500" : "text-emerald-500"}`} aria-hidden="true" />
                <span>Rota Circular</span>
              </button>
            </div>
            {!hasIndependentStart && <span className="block text-[10px] text-muted-foreground mt-1">ℹ️ Rota circular exige veículo 🚗 posicionado no mapa fora das entregas.</span>}
          </div>

          {/* Seleção do Ponto Inicial */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-foreground flex items-center gap-1">
                <Flag className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                Ponto de Partida Inicial:
              </span>
              {startDelivery && (
                <button
                  type="button"
                  onClick={handleClearStartDelivery}
                  className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-0.5 cursor-pointer"
                  title="Liberar ponto de partida para determinação automática pelo algoritmo"
                >
                  <XCircle className="h-3 w-3 text-red-500" />
                  <span>Liberar</span>
                </button>
              )}
            </div>

            {endpoints?.start.kind === "externalCoordinate" && endpoints.start.externalCoordinate ? (
              <div className="flex items-center justify-between gap-2 p-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded text-xs text-emerald-700 dark:text-emerald-300">
                <div className="truncate flex items-center gap-1.5">
                  <span className="text-base">🚗</span>
                  <span className="truncate">
                    <strong>Ponto de Partida do Veículo:</strong> {endpoints.start.externalCoordinate.lat.toFixed(5)}, {endpoints.start.externalCoordinate.lng.toFixed(5)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClearStartDelivery}
                  className="text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2 py-0.5 rounded shrink-0 cursor-pointer"
                  title="Liberar coordenada de partida do veículo"
                >
                  Liberar
                </button>
              </div>
            ) : startDelivery ? (
              <div className="flex items-center justify-between gap-2 p-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded text-xs text-emerald-700 dark:text-emerald-300">
                <div className="truncate">
                  <span>Início Fixado: </span>
                  <strong>#{startDeliveryIndex + 1}</strong> · {startDelivery.pointId || startDelivery.id}
                  {startDelivery.notes && <span className="text-muted-foreground ml-1 font-normal truncate">({startDelivery.notes})</span>}
                </div>
                <span className="text-[10px] bg-emerald-500 text-white font-bold px-1.5 py-0.5 rounded shrink-0">PIN VERDE #1</span>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5 text-xs">
                  <select
                    disabled={disabled}
                    aria-label="Seletor de ponto inicial"
                    value=""
                    onChange={(e) => e.target.value && handleSelectStartDelivery(e.target.value)}
                    className="w-full text-xs rounded-md border border-input bg-background px-2.5 py-1.5 text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
                  >
                    <option value="">Automático pelo algoritmo (ou clique no mapa para partida livre)...</option>
                    {currentScenario.deliveries.map((d, idx) => (
                      <option key={d.id} value={d.id}>
                        #{idx + 1} - {d.pointId} {d.notes ? `(${d.notes})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                {currentScenario.referenceRoute?.startEndpoint?.externalCoordinate && endpoints?.start.kind !== "externalCoordinate" && (
                  <div className="mt-1.5 flex items-center justify-between gap-2 p-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded text-xs text-emerald-700 dark:text-emerald-300">
                    <span className="text-[11px] font-medium truncate">🚗 Ponto de partida do roteiro exportado disponível</span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        const refStart = currentScenario.referenceRoute?.startEndpoint;
                        if (!refStart?.externalCoordinate || !onChangeEndpoints || !endpoints) return;
                        onChangeEndpoints({
                          ...endpoints,
                          start: {
                            kind: "externalCoordinate",
                            externalCoordinate: refStart.externalCoordinate,
                            roadProjection: refStart.roadProjection,
                          },
                        });
                      }}
                      className="text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2 py-0.5 rounded shrink-0 cursor-pointer"
                    >
                      Usar partida original
                    </button>
                  </div>
                )}
              </>
            )}
            <p className="text-[10px] text-muted-foreground mt-1">
              💡 Dica: Clique livremente em qualquer lugar do mapa para posicionar o veículo 🚗, ou toque em um pino de entrega para fixar o início.
            </p>
          </div>
        </div>
      )}

      {/* Cartão de Cenário Ativo */}
      <div className="text-xs bg-muted/40 p-2.5 rounded border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-muted-foreground">Cenário ativo:</span>
          <strong className="text-foreground">{currentScenario.title}</strong>
          {currentScenario.sourceFileName && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-background font-mono text-[11px] text-foreground border border-border"
              title={`Arquivo: ${currentScenario.sourceFileName}`}
            >
              📁 {currentScenario.sourceFileName}
            </span>
          )}
          {currentScenario.atCodes && currentScenario.atCodes.length > 0 && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono text-[11px] font-bold border border-blue-500/25"
              title={`Código(s) AT: ${currentScenario.atCodes.join(", ")}`}
            >
              🏷️ AT: {currentScenario.atCodes.join(", ")}
            </span>
          )}
        </div>
        <div className="text-[11px] font-mono text-muted-foreground shrink-0">
          {currentScenario.parentScenarioId ? "Romaneio Editado" : currentScenario.sourceFileName ? "Romaneio Importado" : "Romaneio Padrão"}
        </div>
      </div>
    </div>
  );
};

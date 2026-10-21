/**
 * browser/components/ScenarioCreatorCard.tsx - Card flutuante sobre o mapa para criação interativa de romaneio do zero.
 */

import { useState } from "react";
import { LAB_LABELS } from "../labels";
import { DEFAULT_RULER_CALIBRATION, type RulerCalibrationConfig, type RulerTotalBreakdown } from "../../core/rulerBreakdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, X, ChevronLeft, ChevronRight, Trash2, Home, Store, Check, AlertTriangle, Loader2, Ruler, SlidersHorizontal, RotateCcw } from "lucide-react";

export interface DraftDeliveryPoint {
  id: string;
  lat: number;
  lng: number;
  locationType: "RESIDENTIAL" | "COMMERCIAL";
  address: string;
}

export interface ScenarioCreatorCardProps {
  readonly points: readonly DraftDeliveryPoint[];
  readonly selectedIndex: number;
  readonly scenarioTitle: string;
  readonly onTitleChange: (title: string) => void;
  readonly onSelectIndex: (index: number) => void;
  readonly onToggleType: (index: number) => void;
  readonly onRemovePoint: (index: number) => void;
  readonly onClearAll: () => void;
  readonly onCancel: () => void;
  readonly onSave: () => void;
  readonly isValidatingNetwork?: boolean;
  readonly networkValidationWarning?: string | null;
  readonly isRulerEnabled?: boolean;
  readonly rulerDistanceMeters?: number | null;
  readonly rulerSegmentsCount?: number;
  readonly rulerBreakdown?: RulerTotalBreakdown | null;
  readonly rulerCalibration?: RulerCalibrationConfig;
  readonly onChangeRulerCalibration?: (calibration: RulerCalibrationConfig) => void;
  readonly onToggleRuler?: (enabled: boolean) => void;
  readonly onClearRuler?: () => void;
}

export const ScenarioCreatorCard = ({
  points,
  selectedIndex,
  scenarioTitle,
  onTitleChange,
  onSelectIndex,
  onToggleType,
  onRemovePoint,
  onClearAll,
  onCancel,
  onSave,
  isValidatingNetwork = false,
  networkValidationWarning = null,
  isRulerEnabled = false,
  rulerDistanceMeters = null,
  rulerSegmentsCount = 0,
  rulerBreakdown = null,
  rulerCalibration,
  onChangeRulerCalibration,
  onToggleRuler = () => undefined,
  onClearRuler,
}: ScenarioCreatorCardProps) => {
  const [isCalibrationOpen, setIsCalibrationOpen] = useState(false);
  const activeCalibration = rulerCalibration ?? DEFAULT_RULER_CALIBRATION;

  const updateCalibration = (partial: Partial<RulerCalibrationConfig>) => {
    onChangeRulerCalibration?.({
      ...activeCalibration,
      ...partial,
    });
  };

  const totalPoints = points.length;
  const safeIndex = Math.max(0, Math.min(selectedIndex, totalPoints - 1));
  const currentPoint = totalPoints > 0 ? points[safeIndex] : null;

  const hasPrev = safeIndex > 0;
  const hasNext = safeIndex < totalPoints - 1;

  return (
    <div
      role="region"
      aria-label="Criação de Romaneio no Mapa"
      className="w-[360px] sm:w-[400px] max-w-[calc(100vw-2rem)] max-h-full rounded-xl border border-emerald-500/30 bg-background/95 backdrop-blur-md p-3.5 shadow-2xl flex flex-col gap-2.5 text-foreground overflow-hidden"
    >
      {/* Cabeçalho Fixo */}
      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h4 className="text-xs font-bold leading-tight text-foreground">{LAB_LABELS.SCENARIO_CREATOR.TITLE}</h4>
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{LAB_LABELS.SCENARIO_CREATOR.POINTS_COUNT(totalPoints)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {totalPoints > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isValidatingNetwork}
              onClick={onClearAll}
              className="h-6 px-2 text-[10px] text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 font-medium cursor-pointer"
              title="Limpar todos os pontos marcados"
            >
              Limpar todos
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onCancel}
            disabled={isValidatingNetwork}
            className="h-6 w-6 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            title="Cancelar criação"
            aria-label="Fechar criação"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Conteúdo Central Rolável (evita que o card transborde ou seja cortado) */}
      <div className="flex-1 overflow-y-auto min-h-0 space-y-2.5 pr-0.5">
        {/* Nome do Romaneio */}
        <div>
          <label htmlFor="creator-scenario-title" className="block text-[11px] font-medium text-muted-foreground mb-1">
            Nome da Rota Criada:
          </label>
          <Input
            id="creator-scenario-title"
            type="text"
            value={scenarioTitle}
            disabled={isValidatingNetwork}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={LAB_LABELS.SCENARIO_CREATOR.SCENARIO_NAME_PLACEHOLDER}
            className="h-8 text-xs bg-muted/40"
          />
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-border/80 bg-muted/20 p-2">
          <Button
            type="button"
            variant={isRulerEnabled ? "secondary" : "outline"}
            size="sm"
            aria-pressed={isRulerEnabled}
            disabled={isValidatingNetwork}
            onClick={() => onToggleRuler(!isRulerEnabled)}
            className="h-8 shrink-0 text-xs font-semibold"
          >
            <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{LAB_LABELS.SCENARIO_CREATOR.RULER_TOGGLE}</span>
          </Button>

          <div role="status" aria-label={LAB_LABELS.SCENARIO_CREATOR.RULER_DISTANCE} aria-live="polite" className="min-w-0 flex-1 text-right">
            <span className="block text-[10px] font-medium text-muted-foreground">{LAB_LABELS.SCENARIO_CREATOR.RULER_DISTANCE}</span>
            <span className="block truncate text-xs font-semibold tabular-nums text-foreground">
              {isRulerEnabled
                ? rulerDistanceMeters === null
                  ? LAB_LABELS.SCENARIO_CREATOR.RULER_WAITING
                  : `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(Math.round(rulerDistanceMeters))} m${
                      rulerSegmentsCount > 1 ? ` (${LAB_LABELS.SCENARIO_CREATOR.RULER_SEGMENTS_COUNT(rulerSegmentsCount)})` : ""
                    }`
                : "—"}
            </span>
          </div>

          {isRulerEnabled && (
            <Button
              type="button"
              variant={isCalibrationOpen ? "secondary" : "ghost"}
              size="icon"
              onClick={() => setIsCalibrationOpen(!isCalibrationOpen)}
              className="h-6 w-6 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer shrink-0"
              title="Calibração operacional e retorno ao veículo"
              aria-label={LAB_LABELS.SCENARIO_CREATOR.RULER_CALIBRATION_TOGGLE}
              aria-pressed={isCalibrationOpen}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </Button>
          )}

          {isRulerEnabled && rulerDistanceMeters !== null && onClearRuler && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClearRuler}
              className="h-6 w-6 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer shrink-0"
              title="Limpar régua (ou botão direito no mapa)"
              aria-label={LAB_LABELS.SCENARIO_CREATOR.RULER_CLEAR}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {isRulerEnabled && <p className="-mt-2 text-[10px] text-muted-foreground">{LAB_LABELS.SCENARIO_CREATOR.RULER_HINT}</p>}

        {/* Painel de Calibração Interativa da Régua (TASK-RF-109) */}
        {isRulerEnabled && isCalibrationOpen && (
          <div
            role="region"
            aria-label={LAB_LABELS.SCENARIO_CREATOR.RULER_CALIBRATION_TITLE}
            className="rounded-lg border border-border/80 bg-background/80 p-2.5 flex flex-col gap-2.5 text-xs shadow-xs animate-in fade-in duration-100"
          >
            <div className="flex items-center justify-between border-b border-border/50 pb-1.5">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                {LAB_LABELS.SCENARIO_CREATOR.RULER_CALIBRATION_TITLE}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChangeRulerCalibration?.(DEFAULT_RULER_CALIBRATION)}
                className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
                title="Restaurar parâmetros padrão"
              >
                <RotateCcw className="h-3 w-3 mr-1" />
                {LAB_LABELS.SCENARIO_CREATOR.RULER_RESET_CALIBRATION_BUTTON}
              </Button>
            </div>

            {/* Slider: Velocidade a pé */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground font-medium">{LAB_LABELS.SCENARIO_CREATOR.RULER_WALKING_SPEED_LABEL(activeCalibration.walkingSpeedMps)}</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.1}
                value={activeCalibration.walkingSpeedMps}
                onChange={(e) => updateCalibration({ walkingSpeedMps: parseFloat(e.target.value) })}
                className="w-full accent-primary h-1.5 cursor-pointer bg-muted rounded-lg"
                aria-label="Ajustar velocidade de caminhada a pé"
              />
              <div className="flex justify-between text-[9px] text-muted-foreground font-mono">
                <span>0.5 m/s</span>
                <span>1.0 m/s (padrão)</span>
                <span>2.5 m/s</span>
              </div>
            </div>

            {/* Slider: Tempo de parada veicular */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground font-medium">{LAB_LABELS.SCENARIO_CREATOR.RULER_STOP_OVERHEAD_LABEL_DYNAMIC(activeCalibration.stopOverheadSeconds)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={5}
                value={activeCalibration.stopOverheadSeconds}
                onChange={(e) => updateCalibration({ stopOverheadSeconds: parseInt(e.target.value, 10) })}
                className="w-full accent-primary h-1.5 cursor-pointer bg-muted rounded-lg"
                aria-label="Ajustar tempo de parada do veículo"
              />
              <div className="flex justify-between text-[9px] text-muted-foreground font-mono">
                <span>0s (sem parada)</span>
                <span>30s (padrão)</span>
                <span>120s</span>
              </div>
            </div>

            {/* Checkbox: Retorno ao ponto A */}
            <label className="flex items-start gap-2 pt-1 border-t border-border/40 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={activeCalibration.includeReturnToStart}
                onChange={(e) => updateCalibration({ includeReturnToStart: e.target.checked })}
                className="mt-0.5 rounded border-input text-primary accent-primary cursor-pointer"
              />
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-foreground">{LAB_LABELS.SCENARIO_CREATOR.RULER_RETURN_TO_START_LABEL}</span>
                <span className="text-[9px] text-muted-foreground">{LAB_LABELS.SCENARIO_CREATOR.RULER_RETURN_TO_START_HINT}</span>
              </div>
            </label>
          </div>
        )}

        {/* Bloco de Decomposição Temporal e Trade-off da Régua */}
        {isRulerEnabled && rulerBreakdown && rulerBreakdown.segments.length > 0 && (
          <div role="region" aria-label={LAB_LABELS.SCENARIO_CREATOR.RULER_BREAKDOWN_TITLE} className="rounded-lg border border-border/80 bg-muted/30 p-2.5 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between font-semibold text-foreground border-b border-border/50 pb-1.5">
              <span>{LAB_LABELS.SCENARIO_CREATOR.RULER_BREAKDOWN_TITLE}</span>
              <span className="text-[10px] text-muted-foreground font-normal">{LAB_LABELS.SCENARIO_CREATOR.RULER_SEGMENTS_COUNT(rulerBreakdown.segments.length)}</span>
            </div>

            {/* Lista de trechos individuais */}
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
              {rulerBreakdown.segments.map((seg, idx) => (
                <div key={`${seg.fromLabel}-${seg.toLabel}-${idx}`} className="flex flex-col gap-0.5 rounded border border-border/50 bg-background/60 p-1.5 text-[11px]">
                  <div className="flex items-center justify-between font-medium">
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      {seg.fromLabel} → {seg.toLabel} ({seg.distanceMeters} m)
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono truncate max-w-[140px]" title={seg.streetName}>
                      {seg.streetName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5 border-t border-border/40">
                    <span>
                      A pé: <strong className="text-foreground font-semibold">{seg.walkSeconds}s</strong>
                    </span>
                    <span>
                      Veículo ({seg.vehicleSpeedKmH} km/h): <strong className="text-foreground font-semibold">{seg.vehicleDriveSeconds}s</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Linha de retorno a pé ao ponto de partida quando ativado */}
            {rulerBreakdown.includeReturnToStart && rulerBreakdown.returnDistanceMeters > 0 && (
              <div className="flex items-center justify-between rounded border border-dashed border-amber-500/40 bg-amber-500/5 p-1.5 text-[11px]">
                <span className="font-semibold text-amber-700 dark:text-amber-300">
                  Retorno à partida ({rulerBreakdown.segments[0]?.fromLabel ?? "#1"}) ({rulerBreakdown.returnDistanceMeters} m)
                </span>
                <span className="text-muted-foreground">
                  A pé: <strong className="text-foreground font-semibold">+{rulerBreakdown.returnWalkSeconds}s</strong>
                </span>
              </div>
            )}

            {/* Totais comparados */}
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-border/60 text-[11px]">
              <div className="flex flex-col rounded bg-background/50 p-1.5 border border-border/40">
                <span className="text-[10px] text-muted-foreground">
                  {LAB_LABELS.SCENARIO_CREATOR.RULER_TOTAL_WALK_LABEL_DYNAMIC(
                    activeCalibration.walkingSpeedMps,
                    Boolean(rulerBreakdown.includeReturnToStart && rulerBreakdown.returnDistanceMeters > 0)
                  )}
                </span>
                <span className="text-xs font-bold text-foreground tabular-nums">{rulerBreakdown.totalWalkSeconds}s</span>
                <span className="text-[9px] text-muted-foreground">
                  {activeCalibration.walkingSpeedMps.toFixed(1)} m/s
                  {rulerBreakdown.includeReturnToStart && rulerBreakdown.returnDistanceMeters > 0 ? ` (+${rulerBreakdown.returnWalkSeconds}s volta)` : " contínuo"}
                </span>
              </div>

              <div className="flex flex-col rounded bg-background/50 p-1.5 border border-border/40">
                <span className="text-[10px] text-muted-foreground">{LAB_LABELS.SCENARIO_CREATOR.RULER_TOTAL_VEHICLE_LABEL_DYNAMIC(rulerBreakdown.stopOverheadSeconds)}</span>
                <span className="text-xs font-bold text-foreground tabular-nums">{rulerBreakdown.totalVehicleSeconds}s</span>
                <span className="text-[9px] text-muted-foreground">
                  {rulerBreakdown.totalVehicleDriveSeconds}s trânsito + {rulerBreakdown.stopOverheadSeconds}s parada
                </span>
              </div>
            </div>

            {/* Veredito do Trade-off */}
            <div
              className={`flex items-center justify-between rounded-md p-2 font-medium text-xs ${
                rulerBreakdown.advantage === "walk"
                  ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
                  : rulerBreakdown.advantage === "vehicle"
                    ? "bg-blue-500/15 border border-blue-500/30 text-blue-800 dark:text-blue-300"
                    : "bg-muted border border-border/80 text-muted-foreground"
              }`}
            >
              <span className="font-bold">
                {rulerBreakdown.advantage === "walk"
                  ? LAB_LABELS.SCENARIO_CREATOR.RULER_VERDICT_WALK_WINS(rulerBreakdown.timeDifferenceSeconds)
                  : rulerBreakdown.advantage === "vehicle"
                    ? LAB_LABELS.SCENARIO_CREATOR.RULER_VERDICT_VEHICLE_WINS(rulerBreakdown.timeDifferenceSeconds)
                    : LAB_LABELS.SCENARIO_CREATOR.RULER_VERDICT_TIED}
              </span>
            </div>
          </div>
        )}

        {/* Corpo: Quando NÃO há pontos ainda */}
        {totalPoints === 0 && (
          <div className="rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/5 p-4 text-center">
            <MapPin className="mx-auto h-6 w-6 text-emerald-500 mb-1.5 animate-bounce" />
            <p className="text-xs font-medium text-foreground">{LAB_LABELS.SCENARIO_CREATOR.CLICK_HINT}</p>
            <p className="text-[10px] text-muted-foreground mt-1">Cada clique adicionará uma entrega sequencial com coordenadas reais.</p>
          </div>
        )}

        {/* Corpo: Quando há pontos adicionados */}
        {currentPoint && (
          <div className="flex flex-col gap-2 rounded-lg border border-border/80 bg-muted/20 p-2.5">
            {/* Navegação entre pontos */}
            <div className="flex items-center justify-between gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={!hasPrev || isValidatingNetwork}
                onClick={() => onSelectIndex(safeIndex - 1)}
                className="h-7 w-7"
                aria-label="Ponto anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <span className="text-xs font-bold text-foreground">
                Ponto #{safeIndex + 1} de {totalPoints}
              </span>

              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={!hasNext || isValidatingNetwork}
                onClick={() => onSelectIndex(safeIndex + 1)}
                className="h-7 w-7"
                aria-label="Próximo ponto"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {/* Detalhes do ponto */}
            <div className="text-[11px] space-y-1">
              <div className="font-mono text-[10px] text-muted-foreground truncate">
                {currentPoint.lat.toFixed(6)}, {currentPoint.lng.toFixed(6)}
              </div>
              <div className="font-medium text-foreground line-clamp-2">{currentPoint.address}</div>
            </div>

            {/* Toggle de Tipo: Residencial (Verde) vs Comercial (Azul) */}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <Button
                type="button"
                variant={currentPoint.locationType === "RESIDENTIAL" ? "secondary" : "outline"}
                size="sm"
                disabled={isValidatingNetwork}
                onClick={() => {
                  if (currentPoint.locationType !== "RESIDENTIAL") onToggleType(safeIndex);
                }}
                className={`h-8 text-xs font-semibold gap-1.5 ${
                  currentPoint.locationType === "RESIDENTIAL"
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-xs hover:bg-emerald-500/25"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Home className={`h-3.5 w-3.5 ${currentPoint.locationType === "RESIDENTIAL" ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`} />
                <span>{LAB_LABELS.SCENARIO_CREATOR.RESIDENTIAL}</span>
              </Button>

              <Button
                type="button"
                variant={currentPoint.locationType === "COMMERCIAL" ? "secondary" : "outline"}
                size="sm"
                disabled={isValidatingNetwork}
                onClick={() => {
                  if (currentPoint.locationType !== "COMMERCIAL") onToggleType(safeIndex);
                }}
                className={`h-8 text-xs font-semibold gap-1.5 ${
                  currentPoint.locationType === "COMMERCIAL"
                    ? "border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300 shadow-xs hover:bg-blue-500/25"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Store className={`h-3.5 w-3.5 ${currentPoint.locationType === "COMMERCIAL" ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground"}`} />
                <span>{LAB_LABELS.SCENARIO_CREATOR.COMMERCIAL}</span>
              </Button>
            </div>

            {/* Botão de remoção do ponto individual */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isValidatingNetwork}
              onClick={() => onRemovePoint(safeIndex)}
              className="w-full mt-1 h-7 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 hover:text-rose-700"
            >
              <Trash2 className="h-3 w-3 mr-1.5" />
              <span>Remover este ponto da criação</span>
            </Button>
          </div>
        )}

        {/* Alerta de Validação de Malha Viária */}
        {isValidatingNetwork && (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            <span>{LAB_LABELS.SCENARIO_CREATOR.VALIDATING_NETWORK}</span>
          </div>
        )}

        {networkValidationWarning && !isValidatingNetwork && (
          <div className="flex items-start gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
            <span className="leading-snug">{networkValidationWarning}</span>
          </div>
        )}
      </div>

      {/* Ações Inferiores Fixas */}
      <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2 shrink-0">
        <Button type="button" variant="outline" size="sm" disabled={isValidatingNetwork} onClick={onCancel} className="h-8 text-xs text-muted-foreground hover:text-foreground cursor-pointer">
          {LAB_LABELS.SCENARIO_CREATOR.CANCEL}
        </Button>

        <Button
          type="button"
          variant="default"
          size="sm"
          data-testid="save-created-scenario-btn"
          disabled={totalPoints === 0 || isValidatingNetwork}
          onClick={onSave}
          className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
        >
          <Check className="h-3.5 w-3.5 mr-1 shrink-0" />
          <span className="truncate">{LAB_LABELS.SCENARIO_CREATOR.SAVE}</span>
        </Button>
      </div>
    </div>
  );
};

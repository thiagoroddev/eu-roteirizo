/**
 * browser/components/ScenarioCreatorCard.tsx - Card flutuante sobre o mapa para criação interativa de romaneio do zero.
 */

import { LAB_LABELS } from "../labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, X, ChevronLeft, ChevronRight, Trash2, Home, Store, Check, AlertTriangle, Loader2, Ruler } from "lucide-react";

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
  onToggleRuler = () => undefined,
  onClearRuler,
}: ScenarioCreatorCardProps) => {
  const totalPoints = points.length;
  const safeIndex = Math.max(0, Math.min(selectedIndex, totalPoints - 1));
  const currentPoint = totalPoints > 0 ? points[safeIndex] : null;

  const hasPrev = safeIndex > 0;
  const hasNext = safeIndex < totalPoints - 1;

  return (
    <div
      role="region"
      aria-label="Criação de Romaneio no Mapa"
      className="absolute bottom-4 left-4 z-1000 w-[360px] sm:w-[400px] max-w-[calc(100vw-2rem)] rounded-xl border border-emerald-500/30 bg-background/95 backdrop-blur-md p-4 shadow-2xl flex flex-col gap-3 text-foreground"
    >
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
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
            <Button type="button" variant="outline" size="icon" disabled={!hasPrev || isValidatingNetwork} onClick={() => onSelectIndex(safeIndex - 1)} className="h-7 w-7" aria-label="Ponto anterior">
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <span className="text-xs font-bold text-foreground">
              Ponto #{safeIndex + 1} de {totalPoints}
            </span>

            <Button type="button" variant="outline" size="icon" disabled={!hasNext || isValidatingNetwork} onClick={() => onSelectIndex(safeIndex + 1)} className="h-7 w-7" aria-label="Próximo ponto">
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

      {/* Ações Inferiores */}
      <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2">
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

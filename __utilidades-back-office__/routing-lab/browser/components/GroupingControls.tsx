/**
 * browser/components/GroupingControls.tsx - Controles executáveis de modo e limites de agrupamento (Fatia F).
 *
 * Permite ao usuário alternar entre modo individual e agrupamento prévio (cluster-first),
 * ajustando deterministicamente limites espaciais, distâncias a pé na rede e capacidades por parada.
 */

import { useId, useState } from "react";
import { DEFAULT_GROUPING_STRATEGY_ID, createDefaultGroupingConfig, type GroupingConfig } from "../../core/grouping";
import { GROUPING_STRATEGIES, getGroupingStrategy } from "../../grouping/strategies";
import { LAB_LABELS } from "../labels";
import { Layers, HelpCircle } from "lucide-react";

export interface GroupingControlsProps {
  readonly config: GroupingConfig;
  readonly onChange: (config: GroupingConfig) => void;
  readonly disabled?: boolean;
}

export const GroupingControls = ({ config, onChange, disabled = false }: GroupingControlsProps) => {
  const modeId = useId();
  const strategyId = useId();
  const searchRadiusId = useId();
  const maxWalkId = useId();
  const maxLoopId = useId();
  const maxPackagesId = useId();

  const labels = LAB_LABELS.GROUPING_CONTROLS;
  // O que o card mostra e o que a rodada aplica: os mesmos padrões de core/grouping.ts (TASK-BG-038).
  const effective = createDefaultGroupingConfig(config);
  // Texto em edição dos campos obrigatórios: vazio ou <= 0 fica só no campo, nunca vira "sem limite".
  const [drafts, setDrafts] = useState<Partial<Record<keyof GroupingConfig, string>>>({});

  type RequiredField = "searchRadiusMeters" | "maxWalkFromStopMeters" | "maxLoopStreetMeters" | "maxPackagesPerStop";
  const requiredValue = (key: RequiredField): string | number => drafts[key] ?? effective[key] ?? "";
  const clearDraft = (key: RequiredField) =>
    setDrafts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });

  const handleModeChange = (enabled: boolean) => {
    onChange({
      ...config,
      enabled,
      strategy: enabled ? (config.strategy ?? DEFAULT_GROUPING_STRATEGY_ID) : undefined,
    });
  };

  // Todos os limites do card são obrigatórios desde que a sacola ganhou padrão de 15 pacotes (TASK-BG-045).
  const handleNumberChange = (key: RequiredField, valueStr: string) => {
    const num = Number(valueStr);
    if (valueStr.trim() === "" || Number.isNaN(num) || num <= 0) {
      setDrafts((current) => ({ ...current, [key]: valueStr }));
      return;
    }
    clearDraft(key);
    onChange({
      ...config,
      [key]: num,
      ...(key === "searchRadiusMeters" ? { maxWalkingRadiusMeters: num } : {}),
    });
  };

  return (
    <div className="p-4 rounded-lg border border-border bg-card shadow-sm space-y-4">
      {/* Cabeçalho do Card */}
      <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">{labels.TITLE}</h3>
        </div>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium ${
            config.enabled ? "bg-primary/10 text-primary border border-primary/20" : "bg-muted text-muted-foreground border border-border"
          }`}
        >
          {config.enabled ? "Agrupamento Ativo" : "Individual"}
        </span>
      </div>

      {/* Modo de Agrupamento */}
      <div>
        <label htmlFor={modeId} className="block text-xs font-medium text-foreground mb-1">
          {labels.MODE}
        </label>
        <select
          id={modeId}
          disabled={disabled}
          value={config.enabled ? "cluster-first" : "none"}
          onChange={(e) => handleModeChange(e.target.value === "cluster-first")}
          className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:ring-1 focus:ring-primary disabled:opacity-60 cursor-pointer"
        >
          <option value="none">{labels.MODE_NONE}</option>
          <option value="cluster-first">{labels.MODE_CLUSTER_FIRST}</option>
        </select>
        <p className="text-[11px] text-muted-foreground mt-1">{config.enabled ? labels.NOTICE_CLUSTER_FIRST : labels.NOTICE_INDIVIDUAL}</p>
      </div>

      {/* Receita de agrupamento inicial: catálogo próprio, sem relação com as receitas de ordem (TASK-BG-046) */}
      <div className={!config.enabled ? "opacity-60" : ""}>
        <div className="flex items-center justify-between gap-1 mb-1">
          <label htmlFor={strategyId} className="block text-xs font-medium text-foreground">
            {labels.STRATEGY}
          </label>
          <span title={labels.STRATEGY_HELP} className="cursor-help text-muted-foreground">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <select
          id={strategyId}
          disabled={disabled || !config.enabled}
          value={getGroupingStrategy(effective.strategy).id}
          onChange={(e) => onChange({ ...config, strategy: e.target.value })}
          className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:ring-1 focus:ring-primary disabled:opacity-60 cursor-pointer"
        >
          {GROUPING_STRATEGIES.map((strategy) => (
            <option key={strategy.id} value={strategy.id} title={strategy.description}>
              {strategy.name}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-muted-foreground mt-1">{getGroupingStrategy(effective.strategy).description}</p>
      </div>

      {/* Limites de Agrupamento (Visíveis e Editáveis) */}
      <div className={`space-y-3 pt-2 ${!config.enabled ? "opacity-60" : ""}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Raio de Busca Espacial */}
          <div>
            <div className="flex items-center justify-between gap-1 mb-1">
              <label htmlFor={searchRadiusId} className="block text-xs font-medium text-foreground">
                {labels.SEARCH_RADIUS}
              </label>
              <span title={labels.SEARCH_RADIUS_HELP} className="cursor-help text-muted-foreground">
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
            <input
              id={searchRadiusId}
              type="number"
              min={1}
              step={1}
              disabled={disabled || !config.enabled}
              value={requiredValue("searchRadiusMeters")}
              onChange={(e) => handleNumberChange("searchRadiusMeters", e.target.value)}
              onBlur={() => clearDraft("searchRadiusMeters")}
              className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground font-mono focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
          </div>

          {/* Distância Máxima a Pé da Parada */}
          <div>
            <div className="flex items-center justify-between gap-1 mb-1">
              <label htmlFor={maxWalkId} className="block text-xs font-medium text-foreground">
                {labels.MAX_WALK_FROM_STOP}
              </label>
              <span title={labels.MAX_WALK_FROM_STOP_HELP} className="cursor-help text-muted-foreground">
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
            <input
              id={maxWalkId}
              type="number"
              min={1}
              step={1}
              disabled={disabled || !config.enabled}
              value={requiredValue("maxWalkFromStopMeters")}
              onChange={(e) => handleNumberChange("maxWalkFromStopMeters", e.target.value)}
              onBlur={() => clearDraft("maxWalkFromStopMeters")}
              className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground font-mono focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Limite de Circuito a Pé: rede + trecho final (TASK-BG-043) */}
          <div>
            <div className="flex items-center justify-between gap-1 mb-1">
              <label htmlFor={maxLoopId} className="block text-xs font-medium text-foreground truncate">
                {labels.MAX_LOOP_STREET}
              </label>
              <span title={labels.MAX_LOOP_STREET_HELP} className="cursor-help text-muted-foreground">
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
            <input
              id={maxLoopId}
              type="number"
              min={1}
              step={1}
              disabled={disabled || !config.enabled}
              value={requiredValue("maxLoopStreetMeters")}
              onChange={(e) => handleNumberChange("maxLoopStreetMeters", e.target.value)}
              onBlur={() => clearDraft("maxLoopStreetMeters")}
              className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground font-mono focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
          </div>

          {/* Capacidade da parada em pacotes, a sacola ou o carrinho (TASK-BG-045) */}
          <div>
            <label htmlFor={maxPackagesId} className="block text-xs font-medium text-foreground mb-1 truncate">
              {labels.MAX_PACKAGES}
            </label>
            <input
              id={maxPackagesId}
              type="number"
              min={1}
              step={1}
              disabled={disabled || !config.enabled}
              value={requiredValue("maxPackagesPerStop")}
              onChange={(e) => handleNumberChange("maxPackagesPerStop", e.target.value)}
              onBlur={() => clearDraft("maxPackagesPerStop")}
              className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground font-mono focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

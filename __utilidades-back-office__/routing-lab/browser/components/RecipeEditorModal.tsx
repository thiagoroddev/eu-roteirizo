/**
 * browser/components/RecipeEditorModal.tsx - Modal para criar variantes ou personalizar receitas de roteirização.
 *
 * Permite selecionar o algoritmo base (modelo), ajustar nome dinamicamente versionado (v2, v3, etc.),
 * configurar parâmetros algorítmicos e fórmula própria de objetivo local com controle exclusivo via checkbox.
 */

import { useState, useId, useMemo } from "react";
import type { Recipe } from "../../core/recipe";
import { cloneRecipe, cleanRecipeName, computeNextRecipeRevision, getBaseRecipeId } from "../../core/recipe";
import type { FormulaDefinition, FormulaTerm, FormulaUnit } from "../../formulas/definition";
import { ALL_CANONICAL_PRESETS, PRESET_VEHICLE_DISTANCE } from "../../formulas/presets";
import { getAllMetricDescriptors, getMetricDescriptor, checkMetricOverlap } from "../../formulas/metrics";
import { LAB_LABELS, FORMULA_METRIC_LABELS, FORMULA_METRIC_IMPACT } from "../labels";
import { Cpu, X, Copy, Plus, AlertCircle, Info, HelpCircle } from "lucide-react";
import { getRecipeParameterHelp, normalizeRecipeParameters } from "../recipeHelp";

export interface RecipeEditorModalProps {
  readonly isOpen: boolean;
  readonly recipe: Recipe | null;
  readonly activeFormula?: FormulaDefinition;
  readonly availableBaseRecipes?: readonly Recipe[];
  readonly allExistingRecipes?: readonly Recipe[];
  readonly onClose: () => void;
  readonly onSaveCustomRecipe: (customRecipe: Recipe) => void;
}

const getTermDisplayName = (metric: string): string => {
  return (FORMULA_METRIC_LABELS as Record<string, { label: string } | undefined>)[metric]?.label ?? getMetricDescriptor(metric)?.name ?? metric;
};

export const RecipeEditorModal = ({ isOpen, recipe, activeFormula, availableBaseRecipes, allExistingRecipes, onClose, onSaveCustomRecipe }: RecipeEditorModalProps) => {
  const baseSelectId = useId();
  const nameInputId = useId();
  const descInputId = useId();
  const presetSelectId = useId();
  const addMetricSelectId = useId();

  // Algoritmo base selecionado
  const [selectedBaseId, setSelectedBaseId] = useState<string>(() => recipe?.templateId ?? recipe?.id ?? "");

  const activeBaseRecipe = useMemo(() => {
    if (!recipe) return null;
    return availableBaseRecipes?.find((r) => r.id === selectedBaseId) ?? recipe;
  }, [availableBaseRecipes, selectedBaseId, recipe]);

  const currentRevision = useMemo(() => {
    if (!activeBaseRecipe) return 2;
    if (activeBaseRecipe.id.startsWith("custom-")) {
      return activeBaseRecipe.revision;
    }
    return computeNextRecipeRevision(activeBaseRecipe, allExistingRecipes ?? [activeBaseRecipe]);
  }, [activeBaseRecipe, allExistingRecipes]);

  const [name, setName] = useState(() => {
    if (!recipe) return "";
    if (recipe.id.startsWith("custom-")) {
      return recipe.name;
    }
    const nextRev = computeNextRecipeRevision(recipe, allExistingRecipes ?? [recipe]);
    return `${cleanRecipeName(recipe.name)} (v${nextRev})`;
  });

  const [description, setDescription] = useState(() => recipe?.description ?? "");
  // Receitas de onde se acha a base de uma variante, para a ajuda e os nomes atuais dos parâmetros (TASK-BG-092).
  const helpCatalog = useMemo(() => [...(availableBaseRecipes ?? []), ...(allExistingRecipes ?? [])], [availableBaseRecipes, allExistingRecipes]);
  const [parameters, setParameters] = useState<Record<string, unknown>>(() => (recipe ? normalizeRecipeParameters(recipe, helpCatalog, recipe.parameters) : {}));
  const parameterHelp = useMemo(() => (activeBaseRecipe ? getRecipeParameterHelp(activeBaseRecipe, helpCatalog) : {}), [activeBaseRecipe, helpCatalog]);

  const fallbackFormula = activeFormula ?? PRESET_VEHICLE_DISTANCE;

  // Inicialização da fórmula própria de objetivo local herdando da receita ou da bancada ativa
  const [terms, setTerms] = useState<readonly FormulaTerm[]>(() => {
    if (recipe?.objectiveFormula?.terms && recipe.objectiveFormula.terms.length > 0) {
      return recipe.objectiveFormula.terms.map((t) => ({
        ...t,
        enabled: t.enabled !== false,
      }));
    }
    return fallbackFormula.terms.map((t) => ({
      ...t,
      enabled: t.enabled !== false,
    }));
  });

  const [formulaUnit, setFormulaUnit] = useState<FormulaUnit>(() => recipe?.objectiveFormula?.unit ?? fallbackFormula.unit);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => recipe?.objectiveFormula?.id ?? "");

  // Mapa de texto bruto digitado para os pesos (não destrutivo ao digitar números inválidos ou vazios)
  const [rawWeights, setRawWeights] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    const sourceTerms = recipe?.objectiveFormula?.terms ?? fallbackFormula.terms;
    for (const t of sourceTerms) {
      initial[t.metric] = String(t.weight);
    }
    return initial;
  });

  // Mapa de pesos preservados ao desativar termos (restaura o peso original ao reativar)
  const [preservedWeights, setPreservedWeights] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    const sourceTerms = recipe?.objectiveFormula?.terms ?? fallbackFormula.terms;
    for (const t of sourceTerms) {
      if (t.weight > 0) {
        initial[t.metric] = t.weight;
      }
    }
    return initial;
  });

  const [selectedNewMetric, setSelectedNewMetric] = useState<string>("");
  const [expandedHelpMetric, setExpandedHelpMetric] = useState<string | null>(null);

  // Catálogo dinâmico de descritores de métricas filtrado pela unidade dimensional da fórmula
  const allDescriptors = getAllMetricDescriptors();
  const availableDescriptors = useMemo(() => {
    const currentMetricIds = new Set(terms.map((t) => t.metric));
    return allDescriptors.filter((d) => {
      if (currentMetricIds.has(d.id)) return false;
      // Compatibilidade dimensional estrita:
      // Se a fórmula é de tempo (seconds), não exibe grandezas de distância (meters)
      if (formulaUnit === "seconds" && d.unit === "meters") return false;
      // Se a fórmula é de distância (meters), não exibe grandezas de tempo (seconds)
      if (formulaUnit === "meters" && d.unit === "seconds") return false;
      return true;
    });
  }, [allDescriptors, terms, formulaUnit]);

  const activeTerms = terms.filter((t) => t.enabled !== false);
  const activeMetricIds = useMemo(() => activeTerms.map((t) => t.metric), [activeTerms]);
  const activeMetricSet = useMemo(() => new Set(activeMetricIds), [activeMetricIds]);

  const labels = LAB_LABELS.RECIPE_EDITOR;

  const getOverlapDisabledReason = (metricId: string): string | null => {
    const desc = getMetricDescriptor(metricId);
    if (!desc) return null;

    // Componente elementar cujo agregado já está ativo
    if (desc.kind === "component" && desc.partOfAggregate && activeMetricSet.has(desc.partOfAggregate)) {
      const aggDesc = getMetricDescriptor(desc.partOfAggregate);
      return `${labels.OVERLAP_INCLUDED_IN_AGGREGATE} (${aggDesc?.name ?? desc.partOfAggregate})`;
    }

    // Agregado cujos componentes elementares já estão ativos
    if (desc.kind === "aggregate" && desc.aggregatedFrom) {
      const activeComponent = desc.aggregatedFrom.find((cId) => activeMetricSet.has(cId));
      if (activeComponent) {
        const compDesc = getMetricDescriptor(activeComponent);
        return `${labels.OVERLAP_AGGREGATE_DISABLED} (${compDesc?.name ?? activeComponent})`;
      }
    }

    return null;
  };

  if (!isOpen || !recipe || !activeBaseRecipe) return null;

  const handleBaseAlgorithmChange = (baseId: string) => {
    setSelectedBaseId(baseId);
    const newBase = availableBaseRecipes?.find((r) => r.id === baseId);
    if (!newBase) return;

    const nextRev = computeNextRecipeRevision(newBase, allExistingRecipes ?? [newBase]);
    const suggested = `${cleanRecipeName(newBase.name)} (v${nextRev})`;
    setName(suggested);
    setDescription(newBase.description);
    setParameters(normalizeRecipeParameters(newBase, helpCatalog, newBase.parameters));
  };

  const handleParamChange = (key: string, value: string) => {
    setParameters((prev) => ({
      ...prev,
      [key]: key === "timeLimitSec" || typeof prev[key] === "number" ? (value === "" ? "" : Number(value)) : value,
    }));
  };

  const handleApplyPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = ALL_CANONICAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    setFormulaUnit(preset.unit);
    const newTerms = preset.terms.map((t) => ({ ...t, enabled: t.enabled !== false }));
    setTerms(newTerms);

    const newRaw: Record<string, string> = {};
    const newPreserved: Record<string, number> = { ...preservedWeights };
    for (const t of newTerms) {
      newRaw[t.metric] = String(t.weight);
      if (t.weight > 0) {
        newPreserved[t.metric] = t.weight;
      }
    }
    setRawWeights(newRaw);
    setPreservedWeights(newPreserved);
  };

  const handleToggleTerm = (metric: string) => {
    const target = terms.find((t) => t.metric === metric);
    if (!target || target.isMandatory) return;

    const isCurrentlyActive = target.enabled !== false;
    if (isCurrentlyActive) {
      // Desativando: preserva o peso atual se válido
      if (target.weight > 0) {
        setPreservedWeights((prev) => ({ ...prev, [metric]: target.weight }));
      }
      setTerms((prev) => prev.map((t) => (t.metric === metric ? { ...t, enabled: false } : t)));
    } else {
      // Reativando: bloqueia se houver sobreposição dimensional direta
      if (getOverlapDisabledReason(metric)) return;
      const restoredWeight = preservedWeights[metric] ?? (target.weight > 0 ? target.weight : 1);
      setTerms((prev) => prev.map((t) => (t.metric === metric ? { ...t, enabled: true, weight: restoredWeight } : t)));
      setRawWeights((prev) => ({ ...prev, [metric]: String(restoredWeight) }));
    }
  };

  const handleWeightChange = (metric: string, valueStr: string) => {
    setRawWeights((prev) => ({ ...prev, [metric]: valueStr }));

    const num = Number(valueStr.trim());
    const isValidNum = valueStr.trim() !== "" && !Number.isNaN(num) && Number.isFinite(num) && num > 0;

    if (isValidNum) {
      setTerms((prev) => prev.map((t) => (t.metric === metric ? { ...t, weight: num } : t)));
      setPreservedWeights((prev) => ({ ...prev, [metric]: num }));
    } else {
      setTerms((prev) => prev.map((t) => (t.metric === metric ? { ...t, weight: Number.isNaN(num) ? NaN : num } : t)));
    }
  };

  const handleAddTerm = () => {
    if (!selectedNewMetric) return;
    const desc = getMetricDescriptor(selectedNewMetric);
    const initialWeight = preservedWeights[selectedNewMetric] ?? 1;

    const newTerm: FormulaTerm = {
      metric: selectedNewMetric,
      weight: initialWeight,
      enabled: true,
      isMandatory: false,
      unitLabel: desc?.unit,
    };

    setTerms((prev) => [...prev, newTerm]);
    setRawWeights((prev) => ({ ...prev, [selectedNewMetric]: String(initialWeight) }));
    setPreservedWeights((prev) => ({ ...prev, [selectedNewMetric]: initialWeight }));
    setSelectedNewMetric("");
  };

  // Validação estrita dos termos e pesos
  const validationErrors: string[] = [];

  if (activeTerms.length === 0) {
    validationErrors.push(labels.ERRORS.NO_ACTIVE_TERMS);
  }

  for (const t of activeTerms) {
    const rawVal = rawWeights[t.metric] ?? String(t.weight);
    const num = Number(rawVal.trim());
    if (rawVal.trim() === "" || Number.isNaN(num) || !Number.isFinite(num) || num <= 0) {
      const metricLabel = getTermDisplayName(t.metric);
      validationErrors.push(`${labels.ERRORS.INVALID_WEIGHT} (${metricLabel})`);
      break;
    }
  }

  // Detecção de sobreposição dimensional para impedir dupla contagem
  const overlapCheck = checkMetricOverlap(activeMetricIds);
  if (overlapCheck.hasOverlap) {
    for (const [agg, comp] of overlapCheck.overlappingPairs) {
      const aggName = getTermDisplayName(agg);
      const compName = getTermDisplayName(comp);
      validationErrors.push(`Sobreposição dimensional: a métrica "${aggName}" já inclui "${compName}". Desative uma delas para evitar dupla contagem.`);
    }
  }

  const isValid = validationErrors.length === 0;

  const handleSave = () => {
    if (!isValid) return;

    const customId = `custom-${activeBaseRecipe.id}-${Date.now()}`;
    const sanitizedFormula: FormulaDefinition = {
      id: `formula-${customId}`,
      revision: 1,
      name: `Objetivo: ${name.trim() || activeBaseRecipe.name}`,
      description: `Fórmula local própria da variante ${name.trim() || activeBaseRecipe.name}`,
      unit: formulaUnit,
      role: "local_objective",
      terms: terms.map((t) => ({
        metric: t.metric,
        weight: t.weight,
        enabled: t.enabled !== false,
        isMandatory: t.isMandatory,
        unitLabel: t.unitLabel,
      })),
    };

    const finalName = name.trim() || `${cleanRecipeName(activeBaseRecipe.name)} (v${currentRevision})`;

    const cloned = cloneRecipe(activeBaseRecipe, customId, {
      name: finalName,
      description: description.trim() || activeBaseRecipe.description,
      revision: currentRevision,
      templateId: getBaseRecipeId(activeBaseRecipe),
      parameters,
      objectiveFormula: sanitizedFormula,
    });
    // O clone soma os parâmetros da origem: a chave antiga de uma variante salva antes da TASK-BG-092 voltaria.
    const customRecipe = { ...cloned, parameters: normalizeRecipeParameters(cloned, helpCatalog, cloned.parameters) };

    onSaveCustomRecipe(customRecipe);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150 overflow-y-auto">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl border border-border bg-card p-6 shadow-xl space-y-4 my-auto">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b border-border pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">
              {labels.TITLE} · {cleanRecipeName(activeBaseRecipe.name)}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-md p-1 text-muted-foreground hover:bg-muted transition-colors cursor-pointer">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Conteúdo rolável */}
        <div className="space-y-4 text-xs overflow-y-auto flex-1 pr-1">
          {/* Seletor do Algoritmo Base (Modelo) */}
          {availableBaseRecipes && availableBaseRecipes.length > 0 && (
            <div className="p-2.5 rounded-lg border border-border/80 bg-muted/20 space-y-1.5">
              <label htmlFor={baseSelectId} className="block font-semibold text-foreground text-xs">
                {labels.BASE_ALGORITHM}
              </label>
              <select
                id={baseSelectId}
                value={selectedBaseId}
                onChange={(e) => handleBaseAlgorithmChange(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:ring-1 focus:ring-primary cursor-pointer font-medium"
              >
                {availableBaseRecipes.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (v{b.revision})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Metadados Básicos */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={nameInputId} className="block font-medium text-foreground">
                  {labels.NAME}
                </label>
                <span className="text-[10px] text-muted-foreground font-mono bg-muted px-1.5 py-0.2 rounded">Versão sugerida: v{currentRevision}</span>
              </div>
              <input
                id={nameInputId}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`Ex: ${cleanRecipeName(activeBaseRecipe.name)} (v${currentRevision})`}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label htmlFor={descInputId} className="block font-medium text-foreground mb-1">
                {labels.DESCRIPTION}
              </label>
              <input
                id={descInputId}
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Parâmetros Editáveis do Algoritmo */}
          {activeBaseRecipe.id.startsWith("ortools-") || activeBaseRecipe.templateId?.startsWith("ortools-") || recipe.id.startsWith("ortools-") || recipe.templateId?.startsWith("ortools-") ? (
            <div className="space-y-3 pt-3 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground block text-xs">
                  {labels.PARAMETERS} · {LAB_LABELS.ORTOOLS.FAMILY_BADGE}
                </span>
                <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded font-mono">Solver Combinatorial</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/20 p-3 rounded-lg border border-border/70">
                {/* 1. Métrica Objetivo (Custo no TSP) */}
                <div className="space-y-1">
                  <label htmlFor="ortools-param-costMetric" className="block text-[11px] font-medium text-foreground">
                    {LAB_LABELS.ORTOOLS.CONFIG.COST_METRIC_LABEL}
                  </label>
                  <select
                    id="ortools-param-costMetric"
                    value={String(parameters.costMetric ?? "duration")}
                    onChange={(e) => handleParamChange("costMetric", e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:ring-1 focus:ring-primary cursor-pointer font-medium"
                  >
                    {LAB_LABELS.ORTOOLS.CONFIG.COST_METRIC_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-muted-foreground">{LAB_LABELS.ORTOOLS.CONFIG.COST_METRIC_HINT}</p>
                </div>

                {/* 2. Tempo Limite do Solver */}
                <div className="space-y-1">
                  <label htmlFor="ortools-param-timeLimitSec" className="block text-[11px] font-medium text-foreground">
                    {LAB_LABELS.ORTOOLS.CONFIG.TIME_LIMIT_LABEL}
                  </label>
                  <select
                    id="ortools-param-timeLimitSec"
                    value={String(parameters.timeLimitSec ?? 10)}
                    onChange={(e) => handleParamChange("timeLimitSec", e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:ring-1 focus:ring-primary cursor-pointer font-medium"
                  >
                    {LAB_LABELS.ORTOOLS.CONFIG.TIME_LIMIT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-muted-foreground">{LAB_LABELS.ORTOOLS.CONFIG.TIME_LIMIT_HINT}</p>
                </div>

                {/* 3. Estratégia Inicial (First Solution) */}
                <div className="space-y-1">
                  <label htmlFor="ortools-param-firstSolutionStrategy" className="block text-[11px] font-medium text-foreground">
                    {LAB_LABELS.ORTOOLS.CONFIG.FIRST_SOLUTION_LABEL}
                  </label>
                  <select
                    id="ortools-param-firstSolutionStrategy"
                    value={String(parameters.firstSolutionStrategy ?? "PATH_CHEAPEST_ARC")}
                    onChange={(e) => handleParamChange("firstSolutionStrategy", e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:ring-1 focus:ring-primary cursor-pointer font-medium"
                  >
                    {LAB_LABELS.ORTOOLS.CONFIG.FIRST_SOLUTION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-muted-foreground">{LAB_LABELS.ORTOOLS.CONFIG.FIRST_SOLUTION_HINT}</p>
                </div>

                {/* 4. Metaheurística de Busca Local */}
                <div className="space-y-1">
                  <label htmlFor="ortools-param-localSearchMetaheuristic" className="block text-[11px] font-medium text-foreground">
                    {LAB_LABELS.ORTOOLS.CONFIG.METAHEURISTIC_LABEL}
                  </label>
                  <select
                    id="ortools-param-localSearchMetaheuristic"
                    value={String(parameters.localSearchMetaheuristic ?? "GUIDED_LOCAL_SEARCH")}
                    onChange={(e) => handleParamChange("localSearchMetaheuristic", e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:ring-1 focus:ring-primary cursor-pointer font-medium"
                  >
                    {LAB_LABELS.ORTOOLS.CONFIG.METAHEURISTIC_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-muted-foreground">{LAB_LABELS.ORTOOLS.CONFIG.METAHEURISTIC_HINT}</p>
                </div>
              </div>
            </div>
          ) : Object.keys(parameters).length > 0 ? (
            <div className="space-y-2 pt-3 border-t border-border">
              <span className="font-medium text-foreground block">{labels.PARAMETERS}</span>
              <div className={`space-y-2 overflow-y-auto pr-1 ${Object.keys(parameterHelp).length > 0 ? "max-h-72" : "max-h-36"}`}>
                {Object.entries(parameters).map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between gap-2">
                    {parameterHelp[key] ? (
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <label htmlFor={`param-${key}`} className="text-foreground">
                            {parameterHelp[key].label}
                            {parameterHelp[key].unit ? ` (${parameterHelp[key].unit})` : ""}
                          </label>
                          <span title={parameterHelp[key].help} aria-label={`${labels.PARAMETER_HELP_ARIA} ${parameterHelp[key].label}`} className="cursor-help text-muted-foreground">
                            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </div>
                        <span className="block font-mono text-[10px] text-muted-foreground">{key}</span>
                      </div>
                    ) : (
                      <label htmlFor={`param-${key}`} className="text-muted-foreground truncate">
                        {key}:
                      </label>
                    )}
                    <input
                      id={`param-${key}`}
                      type={typeof val === "number" ? "number" : "text"}
                      value={String(val ?? "")}
                      onChange={(e) => handleParamChange(key, e.target.value)}
                      className="w-32 rounded-md border border-input bg-background px-2 py-1 text-right font-mono text-xs focus:ring-1 focus:ring-primary"
                    />
                  </div>
                ))}
              </div>
              {activeBaseRecipe.capabilities.formsOwnStops ? <p className="text-[11px] text-muted-foreground">{labels.OWN_STOPS_CARD_NOTE}</p> : null}
            </div>
          ) : null}

          {/* Fórmula Própria de Objetivo Local */}
          <div className="space-y-3 pt-3 border-t border-border">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground block">{labels.OBJECTIVE_FORMULA}</span>
              <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded">Isolada por receita</span>
            </div>

            {/* Presets Rápidos de Fórmula */}
            <div className="flex items-center gap-2">
              <label htmlFor={presetSelectId} className="text-muted-foreground shrink-0 text-[11px]">
                {labels.PRESET_SELECT}
              </label>
              <select
                id={presetSelectId}
                value={selectedPresetId}
                onChange={(e) => {
                  if (e.target.value) handleApplyPreset(e.target.value);
                }}
                className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus:ring-1 focus:ring-primary cursor-pointer"
              >
                <option value="">Carregar modelo pré-definido...</option>
                {ALL_CANONICAL_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </select>
            </div>

            {/* Lista de Termos da Fórmula Local (Controle Exclusivo por Checkbox) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground block">{labels.TERMS}</span>
                <span className="text-[10px] text-muted-foreground">Marque/desmarque para ativar ou desativar variáveis</span>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {terms.map((term) => {
                  const termLabel = getTermDisplayName(term.metric);
                  const isChecked = term.enabled !== false;
                  const rawVal = rawWeights[term.metric] ?? String(term.weight);
                  const num = Number(rawVal.trim());
                  const isTermWeightInvalid = isChecked && (rawVal.trim() === "" || Number.isNaN(num) || !Number.isFinite(num) || num <= 0);
                  const isHelpOpen = expandedHelpMetric === term.metric;
                  const impactInfo = FORMULA_METRIC_IMPACT[term.metric];
                  const overlapDisabledReason = !isChecked ? getOverlapDisabledReason(term.metric) : null;
                  const isToggleDisabled = term.isMandatory || !!overlapDisabledReason;

                  return (
                    <div key={term.metric} className={`p-2 rounded-md border transition-colors ${isChecked ? "border-border bg-background" : "border-border/60 bg-muted/30 opacity-60"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <input
                            id={`term-toggle-${term.metric}`}
                            type="checkbox"
                            checked={isChecked}
                            disabled={isToggleDisabled}
                            onChange={() => handleToggleTerm(term.metric)}
                            aria-label={`Ativar ${termLabel}`}
                            className="rounded border-input text-primary focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <label
                                htmlFor={`term-toggle-${term.metric}`}
                                className={`font-medium block truncate ${isToggleDisabled ? "cursor-not-allowed text-muted-foreground" : "cursor-pointer text-foreground"}`}
                              >
                                {termLabel}
                              </label>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedHelpMetric((prev) => (prev === term.metric ? null : term.metric));
                                }}
                                title={`Explicar impacto de ${termLabel}`}
                                aria-label={`Explicar impacto de ${termLabel}`}
                                className={`p-0.5 rounded transition-colors cursor-pointer ${isHelpOpen ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-primary hover:bg-muted"}`}
                              >
                                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                            <span className="text-[10px] text-muted-foreground font-mono block truncate">
                              {term.metric}
                              {term.isMandatory && <span className="ml-1 text-amber-600 dark:text-amber-400">({labels.MANDATORY})</span>}
                            </span>
                            {overlapDisabledReason && <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium block truncate">⚠ {overlapDisabledReason}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <label htmlFor={`term-weight-${term.metric}`} className="text-muted-foreground text-[11px]">
                            {labels.WEIGHT}
                          </label>
                          <input
                            id={`term-weight-${term.metric}`}
                            type="text"
                            disabled={!isChecked}
                            value={rawVal}
                            onChange={(e) => handleWeightChange(term.metric, e.target.value)}
                            aria-label={`Peso: ${termLabel}`}
                            className={`w-20 rounded-md border px-2 py-1 text-right font-mono text-xs focus:ring-1 focus:ring-primary ${
                              isTermWeightInvalid ? "border-destructive bg-destructive/10 text-destructive focus:ring-destructive" : "border-input bg-background text-foreground"
                            }`}
                          />
                        </div>
                      </div>

                      {/* Painel de Impacto da Variável */}
                      {isHelpOpen && impactInfo && (
                        <div role="region" aria-label={`Impacto de ${termLabel}`} className="mt-2 pt-2 border-t border-border/60 text-[11px] space-y-1 animate-in fade-in duration-100">
                          <div className="text-emerald-700 dark:text-emerald-400 leading-snug">
                            <span className="font-semibold">✓ Quando ATIVA: </span>
                            {impactInfo.active}
                          </div>
                          <div className="text-amber-700 dark:text-amber-400 leading-snug">
                            <span className="font-semibold">⚠️ Quando DESATIVADA: </span>
                            {impactInfo.inactive}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Adicionar Novo Termo Opcional do Catálogo Dinâmico */}
            {availableDescriptors.length > 0 && (
              <div className="flex items-center gap-2 pt-1">
                <select
                  id={addMetricSelectId}
                  value={selectedNewMetric}
                  onChange={(e) => setSelectedNewMetric(e.target.value)}
                  className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value="">{labels.SELECT_METRIC}</option>
                  {availableDescriptors.map((desc) => (
                    <option key={desc.id} value={desc.id}>
                      {getTermDisplayName(desc.id)} ({desc.id})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedNewMetric}
                  onClick={handleAddTerm}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {labels.ADD_TERM}
                </button>
              </div>
            )}
          </div>

          {/* Avisos de Validação */}
          {!isValid && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive space-y-1">
              <div className="flex items-center gap-1.5 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Erros na validação da fórmula:</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 pl-1">
                {validationErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Rodapé com Ações */}
        <div className="flex justify-end gap-2 pt-3 border-t border-border shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
          >
            {labels.CANCEL}
          </button>
          <button
            type="button"
            disabled={!isValid}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            {labels.SAVE}
          </button>
        </div>
      </div>
    </div>
  );
};

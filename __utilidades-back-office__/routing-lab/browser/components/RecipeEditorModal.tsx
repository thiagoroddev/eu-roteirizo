/**
 * browser/components/RecipeEditorModal.tsx - Modal para clonar ou personalizar receitas de roteirização.
 *
 * Permite ajustar nome, descrição, parâmetros algorítmicos e fórmula própria de objetivo local,
 * com catálogo dinâmico de métricas, preservação de pesos ao desativar/reativar e isolamento estrito.
 */

import { useState, useId, useMemo } from "react";
import type { Recipe } from "../../core/recipe";
import { cloneRecipe } from "../../core/recipe";
import type { FormulaDefinition, FormulaTerm, FormulaUnit } from "../../formulas/definition";
import { ALL_CANONICAL_PRESETS, PRESET_VEHICLE_DISTANCE } from "../../formulas/presets";
import { getAllMetricDescriptors, getMetricDescriptor } from "../../formulas/metrics";
import { LAB_LABELS, FORMULA_METRIC_LABELS } from "../labels";
import { Cpu, X, Copy, Plus, Trash2, AlertCircle } from "lucide-react";

export interface RecipeEditorModalProps {
  readonly isOpen: boolean;
  readonly recipe: Recipe | null;
  readonly onClose: () => void;
  readonly onSaveCustomRecipe: (customRecipe: Recipe) => void;
}

const getTermDisplayName = (metric: string): string => {
  return (FORMULA_METRIC_LABELS as Record<string, { label: string } | undefined>)[metric]?.label ?? getMetricDescriptor(metric)?.name ?? metric;
};

export const RecipeEditorModal = ({ isOpen, recipe, onClose, onSaveCustomRecipe }: RecipeEditorModalProps) => {
  const nameInputId = useId();
  const descInputId = useId();
  const presetSelectId = useId();
  const addMetricSelectId = useId();

  const [name, setName] = useState(() => recipe?.name ?? "");
  const [description, setDescription] = useState(() => recipe?.description ?? "");
  const [parameters, setParameters] = useState<Record<string, unknown>>(() => (recipe?.parameters ? { ...recipe.parameters } : {}));

  // Inicialização da fórmula própria de objetivo local
  const [terms, setTerms] = useState<readonly FormulaTerm[]>(() => {
    if (recipe?.objectiveFormula?.terms && recipe.objectiveFormula.terms.length > 0) {
      return recipe.objectiveFormula.terms.map((t) => ({
        ...t,
        enabled: t.enabled !== false,
      }));
    }
    return PRESET_VEHICLE_DISTANCE.terms.map((t) => ({
      ...t,
      enabled: t.enabled !== false,
    }));
  });

  const [formulaUnit, setFormulaUnit] = useState<FormulaUnit>(() => recipe?.objectiveFormula?.unit ?? PRESET_VEHICLE_DISTANCE.unit);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => recipe?.objectiveFormula?.id ?? PRESET_VEHICLE_DISTANCE.id);

  // Mapa de texto bruto digitado para os pesos (não destrutivo ao digitar números inválidos ou vazios)
  const [rawWeights, setRawWeights] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    const sourceTerms = recipe?.objectiveFormula?.terms ?? PRESET_VEHICLE_DISTANCE.terms;
    for (const t of sourceTerms) {
      initial[t.metric] = String(t.weight);
    }
    return initial;
  });

  // Mapa de pesos preservados ao desativar termos (restaura o peso original ao reativar)
  const [preservedWeights, setPreservedWeights] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    const sourceTerms = recipe?.objectiveFormula?.terms ?? PRESET_VEHICLE_DISTANCE.terms;
    for (const t of sourceTerms) {
      if (t.weight > 0) {
        initial[t.metric] = t.weight;
      }
    }
    return initial;
  });

  const [selectedNewMetric, setSelectedNewMetric] = useState<string>("");

  // Catálogo dinâmico de descritores de métricas
  const allDescriptors = getAllMetricDescriptors();
  const availableDescriptors = useMemo(() => {
    const currentMetricIds = new Set(terms.map((t) => t.metric));
    return allDescriptors.filter((d) => !currentMetricIds.has(d.id));
  }, [allDescriptors, terms]);

  if (!isOpen || !recipe) return null;

  const labels = LAB_LABELS.RECIPE_EDITOR;

  const handleParamChange = (key: string, value: string) => {
    setParameters((prev) => ({
      ...prev,
      [key]: typeof prev[key] === "number" ? (value === "" ? "" : Number(value)) : value,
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
      // Reativando: restaura peso preservado ou fallback positivo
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

  const handleRemoveTerm = (metric: string) => {
    const target = terms.find((t) => t.metric === metric);
    if (!target || target.isMandatory) return;
    setTerms((prev) => prev.filter((t) => t.metric !== metric));
  };

  // Validação estrita dos termos e pesos
  const validationErrors: string[] = [];
  const activeTerms = terms.filter((t) => t.enabled !== false);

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

  const isValid = validationErrors.length === 0;

  const handleSave = () => {
    if (!isValid) return;

    const customId = `custom-${recipe.id}-${Date.now()}`;
    const sanitizedFormula: FormulaDefinition = {
      id: `formula-${customId}`,
      revision: 1,
      name: `Objetivo: ${name.trim() || recipe.name}`,
      description: `Fórmula local própria da variante ${name.trim() || recipe.name}`,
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

    const customRecipe = cloneRecipe(recipe, customId, {
      name: name.trim() || `${recipe.name} (Custom)`,
      description: description.trim() || recipe.description,
      parameters,
      objectiveFormula: sanitizedFormula,
    });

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
            <h2 className="text-base font-bold text-foreground">{labels.TITLE}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-md p-1 text-muted-foreground hover:bg-muted transition-colors">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Conteúdo rolável */}
        <div className="space-y-4 text-xs overflow-y-auto flex-1 pr-1">
          {/* Metadados Básicos */}
          <div className="space-y-3">
            <div>
              <label htmlFor={nameInputId} className="block font-medium text-foreground mb-1">
                {labels.NAME}
              </label>
              <input
                id={nameInputId}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: 2-opt com limite ampliado"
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
          {Object.keys(parameters).length > 0 && (
            <div className="space-y-2 pt-3 border-t border-border">
              <span className="font-medium text-foreground block">{labels.PARAMETERS}</span>
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {Object.entries(parameters).map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between gap-2">
                    <label htmlFor={`param-${key}`} className="text-muted-foreground truncate">
                      {key}:
                    </label>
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
            </div>
          )}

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
                onChange={(e) => handleApplyPreset(e.target.value)}
                className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus:ring-1 focus:ring-primary cursor-pointer"
              >
                {ALL_CANONICAL_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </select>
            </div>

            {/* Lista de Termos da Fórmula Local */}
            <div className="space-y-2">
              <span className="text-[11px] font-medium text-muted-foreground block">{labels.TERMS}</span>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {terms.map((term) => {
                  const termLabel = getTermDisplayName(term.metric);
                  const isChecked = term.enabled !== false;
                  const rawVal = rawWeights[term.metric] ?? String(term.weight);
                  const num = Number(rawVal.trim());
                  const isTermWeightInvalid = isChecked && (rawVal.trim() === "" || Number.isNaN(num) || !Number.isFinite(num) || num <= 0);

                  return (
                    <div
                      key={term.metric}
                      className={`flex items-center justify-between gap-2 p-2 rounded-md border transition-colors ${
                        isChecked ? "border-border bg-background" : "border-border/60 bg-muted/30 opacity-60"
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <input
                          id={`term-toggle-${term.metric}`}
                          type="checkbox"
                          checked={isChecked}
                          disabled={term.isMandatory}
                          onChange={() => handleToggleTerm(term.metric)}
                          aria-label={`Ativar ${termLabel}`}
                          className="rounded border-input text-primary focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                        <div className="min-w-0 flex-1">
                          <label htmlFor={`term-toggle-${term.metric}`} className="font-medium text-foreground cursor-pointer block truncate">
                            {termLabel}
                          </label>
                          <span className="text-[10px] text-muted-foreground font-mono block truncate">
                            {term.metric}
                            {term.isMandatory && <span className="ml-1 text-amber-600 dark:text-amber-400">({labels.MANDATORY})</span>}
                          </span>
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
                        {!term.isMandatory && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTerm(term.metric)}
                            title="Remover termo"
                            aria-label={`Remover ${termLabel}`}
                            className="p-1 text-muted-foreground hover:text-destructive hover:bg-muted rounded transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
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
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors">
            {labels.CANCEL}
          </button>
          <button
            type="button"
            disabled={!isValid}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            {labels.SAVE}
          </button>
        </div>
      </div>
    </div>
  );
};

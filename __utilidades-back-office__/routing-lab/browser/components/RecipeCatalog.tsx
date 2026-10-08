/**
 * browser/components/RecipeCatalog.tsx - Catálogo interativo de seleção de receitas com compatibilidade efetiva.
 */

import { useState, useMemo, useEffect } from "react";
import type { Recipe } from "../../core/recipe";
import type { FormulaDefinition } from "../../formulas/definition";
import { checkRecipeCompatibility } from "../../core/capabilities";
import { LAB_LABELS, FORMULA_METRIC_LABELS } from "../labels";
import { checkOrtoolsServiceHealth } from "../../providers/ortoolsClient";
import { RecipeEditorModal } from "./RecipeEditorModal";
import { RecipeHelpDialog } from "./RecipeHelpDialog";
import { Cpu, Settings, Trash2, Plus } from "lucide-react";

export interface RecipeCatalogProps {
  readonly allRecipes: readonly Recipe[];
  readonly selectedRecipeIds: readonly string[];
  readonly onToggleRecipe: (recipeId: string) => void;
  readonly onSelectAll: (compatibleIds?: readonly string[]) => void;
  readonly onDeselectAll: () => void;
  readonly onSaveCustomRecipe: (recipe: Recipe) => void;
  readonly onDeleteCustomRecipe?: (recipeId: string) => void;
  readonly disabled?: boolean;
  readonly requestedMode?: "individual" | "grouped";
  readonly objectiveFormula?: FormulaDefinition;
  readonly hasPedestrianData?: boolean;
}

export const RecipeCatalog = ({
  allRecipes,
  selectedRecipeIds,
  onToggleRecipe,
  onSelectAll,
  onDeselectAll,
  onSaveCustomRecipe,
  onDeleteCustomRecipe,
  disabled = false,
  requestedMode = "individual",
  objectiveFormula,
  hasPedestrianData = true,
}: RecipeCatalogProps) => {
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const hasOrtoolsRecipe = useMemo(() => {
    return allRecipes.some((r) => r.id.startsWith("ortools-") || r.templateId?.startsWith("ortools-"));
  }, [allRecipes]);

  const [ortoolsHealth, setOrtoolsHealth] = useState<{ available: boolean; checking: boolean; version?: string } | null>(() =>
    allRecipes.some((r) => r.id.startsWith("ortools-") || r.templateId?.startsWith("ortools-")) ? { available: false, checking: true } : null
  );

  useEffect(() => {
    if (!hasOrtoolsRecipe) return;
    let isMounted = true;
    checkOrtoolsServiceHealth().then((res) => {
      if (isMounted) {
        setOrtoolsHealth({ available: res.available, checking: false, version: res.version });
      }
    });
    return () => {
      isMounted = false;
    };
  }, [hasOrtoolsRecipe]);

  // Calcula compatibilidade de cada receita com base no contrato canônico de C3
  const compatibilityMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof checkRecipeCompatibility>>();
    for (const recipe of allRecipes) {
      const res = checkRecipeCompatibility(recipe.capabilities, {
        requestedMode,
        objectiveFormula: recipe.objectiveFormula ?? objectiveFormula,
        hasPedestrianData,
      });
      map.set(recipe.id, res);
    }
    return map;
  }, [allRecipes, requestedMode, objectiveFormula, hasPedestrianData]);

  const compatibleRecipeIds = useMemo(() => {
    return allRecipes.filter((r) => compatibilityMap.get(r.id)?.isCompatible).map((r) => r.id);
  }, [allRecipes, compatibilityMap]);

  const availableBaseRecipes = useMemo(() => {
    const canonical = allRecipes.filter((r) => !r.id.startsWith("custom-"));
    const compatible = canonical.filter((r) => compatibilityMap.get(r.id)?.isCompatible);
    return compatible.length > 0 ? compatible : canonical.length > 0 ? canonical : allRecipes;
  }, [allRecipes, compatibilityMap]);

  const handleSelectAll = () => {
    onSelectAll(compatibleRecipeIds);
  };

  const selectedCompatibleCount = useMemo(() => {
    return selectedRecipeIds.filter((id) => compatibleRecipeIds.includes(id)).length;
  }, [selectedRecipeIds, compatibleRecipeIds]);

  return (
    <div className="p-4 rounded-lg border border-border bg-card space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">{LAB_LABELS.SECTIONS.RECIPES}</h3>
          <span className="text-[11px] px-2 py-0.5 rounded font-medium bg-muted text-muted-foreground border border-border">
            Modo: {requestedMode === "grouped" ? "Agrupado (Paradas)" : "Individual"}
          </span>
          {hasOrtoolsRecipe && ortoolsHealth && (
            <span
              className={`text-[11px] px-2 py-0.5 rounded font-medium flex items-center gap-1.5 border ${
                ortoolsHealth.available
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200 dark:border-amber-800"
              }`}
              title={ortoolsHealth.available ? `Serviço Python OR-Tools ativo na porta 5050${ortoolsHealth.version ? ` (v${ortoolsHealth.version})` : ""}` : LAB_LABELS.ORTOOLS.STATUS_HINT}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${ortoolsHealth.available ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
              {ortoolsHealth.checking
                ? LAB_LABELS.ORTOOLS.STATUS_CHECKING
                : ortoolsHealth.available
                  ? `${LAB_LABELS.ORTOOLS.STATUS_ONLINE}${ortoolsHealth.version ? ` (v${ortoolsHealth.version})` : ""}`
                  : LAB_LABELS.ORTOOLS.STATUS_OFFLINE}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={disabled || allRecipes.length === 0}
            onClick={() => {
              const base = availableBaseRecipes[0] ?? allRecipes.find((r) => compatibilityMap.get(r.id)?.isCompatible) ?? allRecipes[0];
              if (base) setEditingRecipe(base);
            }}
            className="text-[11px] font-medium text-primary hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {LAB_LABELS.ACTIONS.CREATE_CUSTOM_RECIPE}
          </button>
          <span className="text-muted-foreground text-xs">|</span>
          <button
            type="button"
            disabled={disabled || compatibleRecipeIds.length === 0}
            onClick={handleSelectAll}
            className="text-[11px] text-primary hover:underline disabled:opacity-50 cursor-pointer"
          >
            {LAB_LABELS.ACTIONS.SELECT_ALL}
          </button>
          <span className="text-muted-foreground text-xs">|</span>
          <button
            type="button"
            disabled={disabled || selectedRecipeIds.length === 0}
            onClick={onDeselectAll}
            className="text-[11px] text-muted-foreground hover:underline disabled:opacity-50 cursor-pointer"
          >
            {LAB_LABELS.ACTIONS.DESELECT_ALL}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {allRecipes.map((recipe) => {
          const compat = compatibilityMap.get(recipe.id) ?? {
            isCompatible: true,
            effectiveMode: requestedMode,
            strategy: "individual" as const,
          };
          const isSelected = selectedRecipeIds.includes(recipe.id);
          const isCheckboxDisabled = disabled || !compat.isCompatible;
          const reasonId = `recipe-compat-reason-${recipe.id}`;

          return (
            <div
              key={recipe.id}
              className={`flex items-start justify-between gap-3 p-2.5 rounded-lg border transition-colors ${
                !compat.isCompatible ? "border-border/60 bg-muted/20 opacity-75" : isSelected ? "border-primary/50 bg-primary/5" : "border-border bg-background hover:bg-muted/30"
              }`}
            >
              <label className={`flex items-start gap-2.5 flex-1 min-w-0 ${isCheckboxDisabled ? "cursor-not-allowed" : "cursor-pointer"}`}>
                <input
                  type="checkbox"
                  disabled={isCheckboxDisabled}
                  checked={isSelected}
                  aria-describedby={!compat.isCompatible ? reasonId : undefined}
                  onChange={() => {
                    if (compat.isCompatible) {
                      onToggleRecipe(recipe.id);
                    }
                  }}
                  className="mt-0.5 rounded border-input text-primary focus:ring-primary disabled:opacity-50"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs font-semibold ${!compat.isCompatible ? "text-muted-foreground" : "text-foreground"}`}>{recipe.name}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted text-muted-foreground font-mono">v{recipe.revision}</span>

                    {recipe.id.startsWith("custom-") && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 font-medium">Variante</span>
                    )}

                    {(recipe.id.startsWith("ortools-") || recipe.templateId?.startsWith("ortools-")) && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-medium">{LAB_LABELS.ORTOOLS.FAMILY_BADGE}</span>
                    )}

                    {/* Selos de Compatibilidade Efetiva (C3) */}
                    {requestedMode === "grouped" && compat.isCompatible && (
                      <>
                        {compat.strategy === "native" && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 font-medium">
                            {LAB_LABELS.COMPATIBILITY.NATIVE_BADGE}
                          </span>
                        )}
                        {compat.strategy === "adapted" && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-medium">{LAB_LABELS.COMPATIBILITY.ADAPTED_BADGE}</span>
                        )}
                      </>
                    )}

                    {/* Selos de Incompatibilidade ou Indisponibilidade */}
                    {!compat.isCompatible && (
                      <>
                        {compat.reason?.includes("modalidade de agrupamento") ? (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-medium">
                            {LAB_LABELS.COMPATIBILITY.GROUP_ONLY_BADGE}
                          </span>
                        ) : hasPedestrianData === false ? (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-medium">
                            {LAB_LABELS.COMPATIBILITY.NO_DATA_BADGE}
                          </span>
                        ) : compat.reason?.toLowerCase().includes("caminhada") ? (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-medium">
                            {LAB_LABELS.COMPATIBILITY.NO_WALKING_BADGE}
                          </span>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-medium">
                            {LAB_LABELS.COMPATIBILITY.INCOMPATIBLE_BADGE}
                          </span>
                        )}
                      </>
                    )}

                    {recipe.capabilities.deterministic && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Determinístico</span>
                    )}
                  </div>

                  <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{recipe.description}</p>

                  {(recipe.id.startsWith("ortools-") || recipe.templateId?.startsWith("ortools-")) && (
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[10px] text-muted-foreground font-mono">
                      <span className="px-1.5 py-0.5 rounded bg-muted/60 border border-border/50">Métrica: {recipe.parameters?.costMetric === "distance" ? "Distância" : "Tempo"}</span>
                      <span className="px-1.5 py-0.5 rounded bg-muted/60 border border-border/50">Limite: {String(recipe.parameters?.timeLimitSec ?? 10)}s</span>
                      <span className="px-1.5 py-0.5 rounded bg-muted/60 border border-border/50">Busca: {String(recipe.parameters?.localSearchMetaheuristic ?? "GUIDED_LOCAL_SEARCH")}</span>
                      <span className="px-1.5 py-0.5 rounded bg-muted/60 border border-border/50">Início: {String(recipe.parameters?.firstSolutionStrategy ?? "PATH_CHEAPEST_ARC")}</span>
                    </div>
                  )}

                  {/* Resumo visual do objetivo e variáveis ativas */}
                  {recipe.objectiveFormula ? (
                    <div className="mt-1 text-[10px] text-primary bg-primary/5 px-2 py-0.5 rounded border border-primary/20 flex items-center gap-1 flex-wrap">
                      <span className="font-semibold">Objetivo próprio ({recipe.objectiveFormula.unit}):</span>
                      <span>
                        {(recipe.objectiveFormula.terms ?? []).filter((t) => (t.enabled ?? true) && t.weight > 0).length} variável(is) [
                        {(recipe.objectiveFormula.terms ?? [])
                          .filter((t) => (t.enabled ?? true) && t.weight > 0)
                          .map((t) => (FORMULA_METRIC_LABELS as Record<string, { label: string } | undefined>)[t.metric]?.label ?? t.metric)
                          .join(", ")}
                        ]
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      <span>Objetivo: Herda fórmula global da bancada</span>
                    </div>
                  )}

                  {/* Motivo de Incompatibilidade Acessível */}
                  {!compat.isCompatible && compat.reason && (
                    <p id={reasonId} className="text-[11px] text-amber-700 dark:text-amber-400 mt-1 font-medium">
                      ⚠️ {compat.reason}
                    </p>
                  )}
                </div>
              </label>

              {/* Botões de Ação Independentes */}
              <div className="flex shrink-0 items-center">
                <RecipeHelpDialog recipe={recipe} catalog={allRecipes} />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setEditingRecipe(recipe)}
                  title={LAB_LABELS.ACTIONS.CUSTOMIZE_RECIPE}
                  aria-label={`${LAB_LABELS.ACTIONS.CUSTOMIZE_RECIPE} ${recipe.name}`}
                  className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {recipe.id.startsWith("custom-") && onDeleteCustomRecipe && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomRecipe(recipe.id);
                    }}
                    title={LAB_LABELS.ACTIONS.DELETE_CUSTOM_RECIPE}
                    aria-label={`${LAB_LABELS.ACTIONS.DELETE_CUSTOM_RECIPE} ${recipe.name}`}
                    className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-muted rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-[11px] text-muted-foreground flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border">
        <span>
          {selectedCompatibleCount} de {compatibleRecipeIds.length} receitas selecionadas ({allRecipes.length} no catálogo)
        </span>
        {selectedCompatibleCount === 0 && <span className="text-destructive font-medium">{LAB_LABELS.NOTICES.NO_RECIPES_SELECTED}</span>}
      </div>

      {editingRecipe && (
        <RecipeEditorModal
          isOpen={true}
          recipe={editingRecipe}
          activeFormula={objectiveFormula}
          availableBaseRecipes={availableBaseRecipes}
          allExistingRecipes={allRecipes}
          onClose={() => setEditingRecipe(null)}
          onSaveCustomRecipe={onSaveCustomRecipe}
        />
      )}
    </div>
  );
};

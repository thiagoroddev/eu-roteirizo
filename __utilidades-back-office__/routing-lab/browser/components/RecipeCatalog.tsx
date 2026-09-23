/**
 * browser/components/RecipeCatalog.tsx - Catálogo interativo de seleção de receitas.
 */

import { useState } from "react";
import type { Recipe } from "../../core/recipe";
import { LAB_LABELS } from "../labels";
import { RecipeEditorModal } from "./RecipeEditorModal";
import { RecipeHelpDialog } from "./RecipeHelpDialog";
import { Cpu, Settings } from "lucide-react";

export interface RecipeCatalogProps {
  readonly allRecipes: readonly Recipe[];
  readonly selectedRecipeIds: readonly string[];
  readonly onToggleRecipe: (recipeId: string) => void;
  readonly onSelectAll: () => void;
  readonly onDeselectAll: () => void;
  readonly onSaveCustomRecipe: (recipe: Recipe) => void;
  readonly disabled?: boolean;
}

export const RecipeCatalog = ({ allRecipes, selectedRecipeIds, onToggleRecipe, onSelectAll, onDeselectAll, onSaveCustomRecipe, disabled = false }: RecipeCatalogProps) => {
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  return (
    <div className="p-4 rounded-lg border border-border bg-card space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">{LAB_LABELS.SECTIONS.RECIPES}</h3>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={disabled} onClick={onSelectAll} className="text-[11px] text-primary hover:underline disabled:opacity-50">
            {LAB_LABELS.ACTIONS.SELECT_ALL}
          </button>
          <span className="text-muted-foreground text-xs">|</span>
          <button type="button" disabled={disabled} onClick={onDeselectAll} className="text-[11px] text-muted-foreground hover:underline disabled:opacity-50">
            {LAB_LABELS.ACTIONS.DESELECT_ALL}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {allRecipes.map((recipe) => {
          const isSelected = selectedRecipeIds.includes(recipe.id);

          return (
            <div
              key={recipe.id}
              className={`flex items-start justify-between gap-3 p-2.5 rounded-lg border transition-colors ${
                isSelected ? "border-primary/50 bg-primary/5" : "border-border bg-background hover:bg-muted/30"
              }`}
            >
              <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                <input type="checkbox" disabled={disabled} checked={isSelected} onChange={() => onToggleRecipe(recipe.id)} className="mt-0.5 rounded border-input text-primary focus:ring-primary" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-foreground">{recipe.name}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted text-muted-foreground font-mono">v{recipe.revision}</span>
                    {recipe.capabilities.deterministic && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Determinístico</span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{recipe.description}</p>
                </div>
              </label>

              <div className="flex shrink-0 items-center">
                <RecipeHelpDialog recipe={recipe} catalog={allRecipes} />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setEditingRecipe(recipe)}
                  title={LAB_LABELS.ACTIONS.CUSTOMIZE_RECIPE}
                  aria-label={`${LAB_LABELS.ACTIONS.CUSTOMIZE_RECIPE} ${recipe.name}`}
                  className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-[11px] text-muted-foreground flex items-center justify-between">
        <span>
          {selectedRecipeIds.length} de {allRecipes.length} receitas selecionadas
        </span>
        {selectedRecipeIds.length === 0 && <span className="text-destructive font-medium">{LAB_LABELS.NOTICES.NO_RECIPES_SELECTED}</span>}
      </div>

      {editingRecipe && <RecipeEditorModal isOpen={true} recipe={editingRecipe} onClose={() => setEditingRecipe(null)} onSaveCustomRecipe={onSaveCustomRecipe} />}
    </div>
  );
};

/**
 * browser/components/RecipeEditorModal.tsx - Modal para clonar ou personalizar receitas de roteirização.
 */

import { useState } from "react";
import type { Recipe } from "../../core/recipe";
import { Cpu, X, Copy } from "lucide-react";

export interface RecipeEditorModalProps {
  readonly isOpen: boolean;
  readonly recipe: Recipe | null;
  readonly onClose: () => void;
  readonly onSaveCustomRecipe: (customRecipe: Recipe) => void;
}

export const RecipeEditorModal = ({ isOpen, recipe, onClose, onSaveCustomRecipe }: RecipeEditorModalProps) => {
  const [name, setName] = useState(recipe?.name ?? "");
  const [description, setDescription] = useState(recipe?.description ?? "");
  const [parameters, setParameters] = useState<Record<string, unknown>>(recipe?.parameters ? { ...recipe.parameters } : {});

  if (!isOpen || !recipe) return null;

  const handleParamChange = (key: string, value: string | number) => {
    setParameters((prev) => ({
      ...prev,
      [key]: typeof prev[key] === "number" ? Number(value) : value,
    }));
  };

  const handleSave = () => {
    const customId = `custom-${recipe.id}-${Date.now()}`;
    const customRecipe: Recipe = {
      ...recipe,
      id: customId,
      name: name.trim() || `${recipe.name} (Custom)`,
      description: description.trim() || recipe.description,
      revision: recipe.revision + 1,
      parameters,
    };
    onSaveCustomRecipe(customRecipe);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">Personalizar Receita</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted transition-colors">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label htmlFor="recipe-name-input" className="block font-medium text-foreground mb-1">
              Nome da Variante:
            </label>
            <input
              id="recipe-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: 2-opt com limite ampliado"
              className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="recipe-desc-input" className="block font-medium text-foreground mb-1">
              Descrição:
            </label>
            <input
              id="recipe-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Parâmetros Editáveis */}
          {Object.keys(parameters).length > 0 && (
            <div className="space-y-2 pt-2 border-t border-border">
              <span className="font-medium text-foreground block">Parâmetros do Algoritmo:</span>
              {Object.entries(parameters).map(([key, val]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <label htmlFor={`param-${key}`} className="text-muted-foreground truncate">
                    {key}:
                  </label>
                  <input
                    id={`param-${key}`}
                    type={typeof val === "number" ? "number" : "text"}
                    value={String(val)}
                    onChange={(e) => handleParamChange(key, e.target.value)}
                    className="w-28 rounded-md border border-input bg-background px-2 py-1 text-right font-mono text-xs focus:ring-1 focus:ring-primary"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors">
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            Salvar Variante
          </button>
        </div>
      </div>
    </div>
  );
};

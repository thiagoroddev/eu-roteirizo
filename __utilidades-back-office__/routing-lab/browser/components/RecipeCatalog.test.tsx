import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { defaultLabRegistry } from "../../core/registry";
import { RecipeCatalog } from "./RecipeCatalog";

describe("RecipeCatalog", () => {
  it("abrir ajuda mantém seleção e edição intactas", () => {
    const onToggleRecipe = vi.fn();
    const onSaveCustomRecipe = vi.fn();
    const recipes = defaultLabRegistry.listRecipes();
    render(<RecipeCatalog allRecipes={recipes} selectedRecipeIds={[]} onToggleRecipe={onToggleRecipe} onSelectAll={vi.fn()} onDeselectAll={vi.fn()} onSaveCustomRecipe={onSaveCustomRecipe} />);
    expect(screen.getAllByRole("button", { name: /^Como funciona / })).toHaveLength(recipes.length);
    fireEvent.click(screen.getByRole("button", { name: `Como funciona ${recipes[0].name}` }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Preserva a ordem");
    expect(onToggleRecipe).not.toHaveBeenCalled();
    expect(onSaveCustomRecipe).not.toHaveBeenCalled();
    expect(screen.queryByText("Personalizar Receita")).not.toBeInTheDocument();
    expect(document.querySelector('input[type="checkbox"]')).not.toBeChecked();
  });

  it("mantém ajuda disponível durante execução", () => {
    const recipe = defaultLabRegistry.getRecipe("nearest-neighbor-road-v1")!;
    render(<RecipeCatalog allRecipes={[recipe]} selectedRecipeIds={[recipe.id]} onToggleRecipe={vi.fn()} onSelectAll={vi.fn()} onDeselectAll={vi.fn()} onSaveCustomRecipe={vi.fn()} disabled />);
    expect(screen.getByRole("checkbox")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: `Como funciona ${recipe.name}` }));
    expect(screen.getByRole("dialog")).toHaveTextContent("distância");
    expect(screen.getByRole("dialog")).toHaveTextContent("não altera as decisões");
  });
});

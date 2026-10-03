import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { defaultLabRegistry } from "../../core/registry";
import { RecipeCatalog } from "./RecipeCatalog";
import type { Recipe } from "../../core/recipe";

function renderRecipe(recipe: Recipe) {
  render(<RecipeCatalog allRecipes={[recipe]} selectedRecipeIds={[]} onToggleRecipe={vi.fn()} onSelectAll={vi.fn()} onDeselectAll={vi.fn()} onSaveCustomRecipe={vi.fn()} />);
}

describe("RecipeHelpDialog", () => {
  it("fecha por Escape e retorna foco ao botão", async () => {
    const base = defaultLabRegistry.getRecipe("nearest-neighbor-road-v1")!;
    const recipe = { ...base, id: "custom-test", name: "Estudo de vizinhança com nome longo para leitura em tela estreita", parameters: { multiStart: true }, revision: 2 };
    renderRecipe(recipe);
    const trigger = screen.getByRole("button", { name: `Como funciona ${recipe.name}` });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAccessibleName(`Como funciona ${recipe.name}`);
    expect(dialog).toHaveTextContent(base.name);
    expect(dialog).toHaveTextContent("Múltiplos pontos de partida");
    expect(dialog).toHaveTextContent("não garante");
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("explica todas as famílias sem anunciar agrupamento ou fórmula como objetivo", () => {
    for (const recipe of defaultLabRegistry.listRecipes()) {
      const view = render(<RecipeCatalog allRecipes={[recipe]} selectedRecipeIds={[]} onToggleRecipe={vi.fn()} onSelectAll={vi.fn()} onDeselectAll={vi.fn()} onSaveCustomRecipe={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: `Como funciona ${recipe.name}` }));
      const dialog = within(screen.getByRole("dialog"));
      expect(dialog.getByText("Como funciona", { exact: true })).toBeInTheDocument();
      expect(dialog.getByText("Exemplo")).toBeInTheDocument();
      expect(dialog.getByText(/Sem agrupamento/)).toBeInTheDocument();
      if (recipe.id === "spike003-individual-reference") {
        expect(dialog.getByText(/euclidiana/)).toBeInTheDocument();
        expect(dialog.getByText(/não utiliza o orçamento/)).toBeInTheDocument();
      }
      view.unmount();
    }
  }, 15000);

  it("não inventa estratégia para receita desconhecida com nome de algoritmo", () => {
    const base = defaultLabRegistry.getRecipe("nearest-neighbor-road-v1")!;
    renderRecipe({ ...base, id: "unknown", name: "Vizinho Mais Próximo experimental", execute: () => ({ sequence: [], operationsCount: 0, budgetExhausted: false, diagnostics: [] }) });
    fireEvent.click(screen.getByRole("button", { name: "Como funciona Vizinho Mais Próximo experimental" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Estratégia sem documentação específica");
  });
});

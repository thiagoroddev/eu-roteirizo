import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { defaultLabRegistry } from "../../core/registry";
import { RecipeCatalog } from "./RecipeCatalog";
import { PRESET_MODELED_TIME, PRESET_VEHICLE_DISTANCE } from "../../formulas/presets";
import { NATIVE_GROUPED_CAPABILITIES } from "../../core/capabilities";
import type { Recipe } from "../../core/recipe";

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

  it("exibe selos de compatibilidade efetiva (adaptada e nativa) no modo agrupado conforme contrato C3", () => {
    const adaptedRecipe = defaultLabRegistry.getRecipe("imported-order-grouped")!;
    const nativeRecipe: Recipe = {
      id: "native-prototype-v1",
      name: "Algoritmo Nativo de Paradas",
      description: "Heurística experimental com agrupamento nativo de entregas.",
      revision: 1,
      capabilities: NATIVE_GROUPED_CAPABILITIES,
      parameters: {},
      execute: vi.fn(),
    };

    render(
      <RecipeCatalog
        allRecipes={[adaptedRecipe, nativeRecipe]}
        selectedRecipeIds={[adaptedRecipe.id]}
        onToggleRecipe={vi.fn()}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        requestedMode="grouped"
        objectiveFormula={PRESET_MODELED_TIME}
      />
    );

    expect(screen.getByText("Compatível via adaptação")).toBeInTheDocument();
    expect(screen.getByText("Compatível nativamente")).toBeInTheDocument();
  });

  it("desabilita receitas incompatíveis com o modo ativo exibindo motivo explicativo e acessível (aria-describedby)", () => {
    const individualRecipe = defaultLabRegistry.getRecipe("nearest-neighbor-road-v1")!;
    const onToggleRecipe = vi.fn();

    render(
      <RecipeCatalog
        allRecipes={[individualRecipe]}
        selectedRecipeIds={[]}
        onToggleRecipe={onToggleRecipe}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        requestedMode="grouped"
        objectiveFormula={PRESET_MODELED_TIME}
      />
    );

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).toBeDisabled();

    // Motivo acessível associado ao checkbox
    const reasonId = checkbox.getAttribute("aria-describedby");
    expect(reasonId).toBeTruthy();
    const reasonEl = document.getElementById(reasonId!);
    expect(reasonEl).toBeInTheDocument();
    expect(reasonEl).toHaveTextContent(/não suporta agrupamento/i);

    // Tentativa de clique não aciona toggle
    fireEvent.click(checkbox);
    expect(onToggleRecipe).not.toHaveBeenCalled();
  });

  it("identifica objetivo sem caminhada em modo agrupado como incompatível para uso operacional", () => {
    const adaptedRecipe = defaultLabRegistry.getRecipe("imported-order-grouped")!;

    render(
      <RecipeCatalog
        allRecipes={[adaptedRecipe]}
        selectedRecipeIds={[]}
        onToggleRecipe={vi.fn()}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        requestedMode="grouped"
        objectiveFormula={PRESET_VEHICLE_DISTANCE} // Não possui walkingSeconds nem walkingMeters
      />
    );

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).toBeDisabled();
    expect(screen.getByText(/Caminhada omitida ou desativada no objetivo local/i)).toBeInTheDocument();
  });

  it("identifica falta de dados pedestres no cenário distintamente de falta de capacidade da receita", () => {
    const adaptedRecipe = defaultLabRegistry.getRecipe("imported-order-grouped")!;

    render(
      <RecipeCatalog
        allRecipes={[adaptedRecipe]}
        selectedRecipeIds={[]}
        onToggleRecipe={vi.fn()}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        requestedMode="grouped"
        objectiveFormula={PRESET_MODELED_TIME}
        hasPedestrianData={false}
      />
    );

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).toBeDisabled();
    expect(screen.getByText(/Dados de rede pedestre indisponíveis no cenário/i)).toBeInTheDocument();
  });

  it("mantém botões de ajuda e configuração clicáveis mesmo para receitas desabilitadas", () => {
    const individualRecipe = defaultLabRegistry.getRecipe("two-opt-directed-v1")!;

    render(
      <RecipeCatalog
        allRecipes={[individualRecipe]}
        selectedRecipeIds={[]}
        onToggleRecipe={vi.fn()}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        requestedMode="grouped"
        objectiveFormula={PRESET_MODELED_TIME}
      />
    );

    expect(screen.getByRole("checkbox")).toBeDisabled();
    const helpButton = screen.getByRole("button", { name: `Como funciona ${individualRecipe.name}` });
    expect(helpButton).not.toBeDisabled();
    fireEvent.click(helpButton);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("selecionar todas restringe a marcação às receitas compatíveis com o modo ativo", () => {
    const individualRecipe = defaultLabRegistry.getRecipe("nearest-neighbor-road-v1")!;
    const groupedRecipe = defaultLabRegistry.getRecipe("imported-order-grouped")!;
    const onSelectAll = vi.fn();

    render(
      <RecipeCatalog
        allRecipes={[individualRecipe, groupedRecipe]}
        selectedRecipeIds={[]}
        onToggleRecipe={vi.fn()}
        onSelectAll={onSelectAll}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        requestedMode="grouped"
        objectiveFormula={PRESET_MODELED_TIME}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Selecionar Todas" }));
    expect(onSelectAll).toHaveBeenCalledWith([groupedRecipe.id]);
  });

  it("desabilita receitas de paradas em modo individual exibindo selo de exclusividade de paradas", () => {
    const groupedRecipe = defaultLabRegistry.getRecipe("imported-order-grouped")!;

    render(
      <RecipeCatalog
        allRecipes={[groupedRecipe]}
        selectedRecipeIds={[]}
        onToggleRecipe={vi.fn()}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        requestedMode="individual"
      />
    );

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).toBeDisabled();
    expect(screen.getByText("Exclusiva de paradas")).toBeInTheDocument();
    expect(screen.getByText(/Receita exclusiva para modalidade de agrupamento prévio/i)).toBeInTheDocument();
  });

  it("permite excluir receitas customizadas e exibe variáveis ativas da fórmula própria", () => {
    const onDeleteCustomRecipe = vi.fn();
    const customRecipe: Recipe = {
      id: "custom-two-opt-test",
      name: "2-opt com Tempo Próprio",
      description: "Variante customizada de teste",
      revision: 2,
      capabilities: defaultLabRegistry.getRecipe("two-opt-directed-v1")!.capabilities,
      parameters: {},
      objectiveFormula: {
        id: "formula-custom",
        name: "Objetivo Custom",
        description: "Objetivo Custom de teste",
        revision: 1,
        unit: "seconds",
        terms: [
          { metric: "vehicleTravelSeconds", weight: 1, enabled: true },
          { metric: "walkingSeconds", weight: 2, enabled: true },
        ],
      },
      execute: vi.fn(),
    };

    render(
      <RecipeCatalog
        allRecipes={[customRecipe]}
        selectedRecipeIds={[]}
        onToggleRecipe={vi.fn()}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        onDeleteCustomRecipe={onDeleteCustomRecipe}
        requestedMode="individual"
      />
    );

    // Deve mostrar badge de variante
    expect(screen.getByText("Variante")).toBeInTheDocument();

    // Deve mostrar resumo das variáveis ativas
    expect(screen.getByText(/Objetivo próprio \(seconds\):/i)).toBeInTheDocument();
    expect(screen.getByText(/2 variável\(is\)/i)).toBeInTheDocument();

    // Botão de excluir presente e funcional
    const deleteButton = screen.getByRole("button", { name: `Excluir receita personalizada ${customRecipe.name}` });
    expect(deleteButton).toBeInTheDocument();
    fireEvent.click(deleteButton);
    expect(onDeleteCustomRecipe).toHaveBeenCalledWith(customRecipe.id);
  });

  it("exibe badge da família OR-Tools, parâmetros de busca e status do serviço local", async () => {
    const ortoolsIndividual = defaultLabRegistry.getRecipe("ortools-individual-v1")!;
    const ortoolsGrouped = defaultLabRegistry.getRecipe("ortools-grouped-v1")!;

    render(
      <RecipeCatalog
        allRecipes={[ortoolsIndividual, ortoolsGrouped]}
        selectedRecipeIds={[ortoolsIndividual.id]}
        onToggleRecipe={vi.fn()}
        onSelectAll={vi.fn()}
        onDeselectAll={vi.fn()}
        onSaveCustomRecipe={vi.fn()}
        requestedMode="individual"
      />
    );

    // Deve exibir o badge da família
    expect(screen.getAllByText("Solver Combinatorial / OR-Tools")).toHaveLength(2);

    // Deve exibir os parâmetros ativos de tempo limite e busca
    expect(screen.getAllByText(/Métrica: Tempo/)).toHaveLength(2);
    expect(screen.getAllByText(/Limite: 10s/)).toHaveLength(2);
    expect(screen.getAllByText(/Busca: GUIDED_LOCAL_SEARCH/)).toHaveLength(2);
    expect(screen.getAllByText(/Início: PATH_CHEAPEST_ARC/)).toHaveLength(2);

    // ortools-individual deve estar compatível no modo individual
    expect(screen.getByText("Google OR-Tools (Individual)")).toBeInTheDocument();
  });
});

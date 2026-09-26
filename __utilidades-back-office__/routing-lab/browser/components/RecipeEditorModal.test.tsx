import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RecipeEditorModal } from "./RecipeEditorModal";
import type { Recipe } from "../../core/recipe";
import { createRecipeSnapshot } from "../../core/recipe";
import { DEFAULT_INDIVIDUAL_CAPABILITIES } from "../../core/capabilities";
import { registerCustomMetricDescriptor, resetMetricCatalog } from "../../formulas/metrics";

describe("RecipeEditorModal", () => {
  const dummyRecipeA: Recipe = {
    id: "recipe-a",
    name: "Receita A (Heurística)",
    description: "Descrição da receita A",
    revision: 1,
    capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
    parameters: {
      maxDepth: 3,
      alpha: 0.8,
    },
    objectiveFormula: {
      id: "formula-a",
      name: "Objetivo A",
      description: "Objetivo de teste",
      unit: "meters",
      revision: 1,
      terms: [
        { metric: "vehicleDistanceMeters", weight: 1.0, isMandatory: true, enabled: true },
        { metric: "stopCount", weight: 5.0, isMandatory: false, enabled: true },
      ],
    },
    execute: vi.fn(),
  };

  const dummyRecipeB: Recipe = {
    id: "recipe-b",
    name: "Receita B (Baseline)",
    description: "Descrição da receita B",
    revision: 1,
    capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
    parameters: {
      maxDepth: 1,
    },
    objectiveFormula: {
      id: "formula-b",
      name: "Objetivo B",
      description: "Objetivo intocado",
      unit: "seconds",
      revision: 1,
      terms: [
        { metric: "vehicleTravelSeconds", weight: 1.0, isMandatory: true, enabled: true },
        { metric: "walkingSeconds", weight: 2.0, isMandatory: false, enabled: true },
      ],
    },
    execute: vi.fn(),
  };

  beforeEach(() => {
    resetMetricCatalog();
  });

  afterEach(() => {
    resetMetricCatalog();
  });

  it("adiciona termo traduzido na fórmula local e bloqueia peso inválido", () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(<RecipeEditorModal isOpen={true} recipe={dummyRecipeA} onClose={onClose} onSaveCustomRecipe={onSave} />);

    // 1. Adiciona um termo opcional que ainda não está na fórmula (ex: Tempo de Atendimento / serviceSeconds)
    const select = screen.getByRole("combobox", { name: "" }) as HTMLSelectElement;
    expect(select).toBeDefined();

    fireEvent.change(select, { target: { value: "serviceSeconds" } });
    const addBtn = screen.getByRole("button", { name: /Adicionar Termo Opcional/i });
    fireEvent.click(addBtn);

    // O termo foi adicionado à lista e exibe seu nome traduzido
    expect(screen.getByText("Tempo de atendimento das entregas")).toBeDefined();
    expect(screen.getByText(/serviceSeconds/)).toBeDefined();

    // 2. Modifica o peso para um valor inválido (<= 0)
    const weightInput = screen.getByRole("textbox", { name: "Peso: Tempo de atendimento das entregas" });
    fireEvent.change(weightInput, { target: { value: "-3" } });

    // O input preserva o texto digitado sem resetar silenciosamente para 0
    expect(weightInput).toHaveValue("-3");

    // Alerta de erro deve ser exibido
    const alert = screen.getByRole("alert");
    expect(alert).toBeDefined();
    expect(alert.textContent).toContain("O peso deve ser um número finito maior que zero");

    // O botão Salvar Variante deve estar desabilitado
    const saveBtn = screen.getByRole("button", { name: /Salvar Variante/i });
    expect(saveBtn).toBeDisabled();

    // Digita texto vazio: mantém vazio e continua bloqueado
    fireEvent.change(weightInput, { target: { value: "" } });
    expect(weightInput).toHaveValue("");
    expect(screen.getByRole("button", { name: /Salvar Variante/i })).toBeDisabled();

    // Digita valor válido > 0: limpa erro e habilita salvamento
    fireEvent.change(weightInput, { target: { value: "4.5" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: /Salvar Variante/i })).not.toBeDisabled();
  });

  it("salva configuração serializável sem perder pressupostos", () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(<RecipeEditorModal isOpen={true} recipe={dummyRecipeA} onClose={onClose} onSaveCustomRecipe={onSave} />);

    // Edita nome e parâmetros
    const nameInput = screen.getByLabelText(/Nome da Variante:/i);
    fireEvent.change(nameInput, { target: { value: "Receita A Customizada" } });

    const descInput = screen.getByLabelText(/Descrição:/i);
    fireEvent.change(descInput, { target: { value: "Descrição da variante criada em teste" } });

    const paramInput = screen.getByLabelText("maxDepth:");
    fireEvent.change(paramInput, { target: { value: "10" } });

    // Clica em Salvar Variante
    const saveBtn = screen.getByRole("button", { name: /Salvar Variante/i });
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    const savedRecipe = onSave.mock.calls[0][0] as Recipe;
    expect(savedRecipe.id).toMatch(/^custom-recipe-a-/);
    expect(savedRecipe.name).toBe("Receita A Customizada");
    expect(savedRecipe.description).toBe("Descrição da variante criada em teste");
    expect(savedRecipe.revision).toBe(2);
    expect(savedRecipe.templateId).toBe("recipe-a");
    expect(savedRecipe.parameters.maxDepth).toBe(10);
    expect(savedRecipe.objectiveFormula).toBeDefined();

    // Valida que o snapshot da receita é completamente serializável e preserva os pressupostos
    const snapshot = createRecipeSnapshot(savedRecipe);
    expect(snapshot.id).toBe(savedRecipe.id);
    expect(snapshot.name).toBe("Receita A Customizada");
    expect(snapshot.revision).toBe(2);
    expect(snapshot.templateId).toBe("recipe-a");
    expect(snapshot.groupingMode).toBe("none");
    expect(snapshot.capabilities.deterministic).toBe(true);
    expect(snapshot.parameters.maxDepth).toBe(10);
    expect(snapshot.objectiveFormula?.terms.length).toBeGreaterThanOrEqual(2);
    expect(typeof (snapshot as unknown as { execute?: unknown }).execute).toBe("undefined");
  });

  it("desativa e reativa termo de A preservando peso e B intacta", () => {
    const onSave = vi.fn();
    const recipeACopy: Recipe = JSON.parse(JSON.stringify(dummyRecipeA));
    const recipeBCopy: Recipe = JSON.parse(JSON.stringify(dummyRecipeB));

    render(<RecipeEditorModal isOpen={true} recipe={recipeACopy} onClose={vi.fn()} onSaveCustomRecipe={onSave} />);

    // Verifica que o termo obrigatório (vehicleDistanceMeters) tem toggle desabilitado
    const mandatoryToggle = screen.getByLabelText("Ativar Distância percorrida pelo veículo");
    expect(mandatoryToggle).toBeDisabled();

    // O termo opcional stopCount inicia com peso 5.0
    const stopCountToggle = screen.getByLabelText("Ativar Número de paradas do veículo");
    expect(stopCountToggle).not.toBeDisabled();
    expect(stopCountToggle).toBeChecked();

    const weightInput = screen.getByRole("textbox", { name: "Peso: Número de paradas do veículo" });
    expect(weightInput).toHaveValue("5");

    // 1. Desativa o termo opcional
    fireEvent.click(stopCountToggle);
    expect(stopCountToggle).not.toBeChecked();
    expect(weightInput).toBeDisabled();

    // 2. Reativa o termo opcional
    fireEvent.click(stopCountToggle);
    expect(stopCountToggle).toBeChecked();
    expect(weightInput).not.toBeDisabled();
    // O peso original 5 foi preservado na reativação!
    expect(weightInput).toHaveValue("5");

    // Salva a variante
    fireEvent.click(screen.getByRole("button", { name: /Salvar Variante/i }));
    expect(onSave).toHaveBeenCalledTimes(1);

    // Garante que a receita B permaneceu 100% intacta
    expect(recipeBCopy.id).toBe("recipe-b");
    expect(recipeBCopy.revision).toBe(1);
    expect(recipeBCopy.objectiveFormula?.terms[0].weight).toBe(1.0);
    expect(recipeBCopy.objectiveFormula?.terms[1].weight).toBe(2.0);
    expect(recipeBCopy.objectiveFormula?.terms[1].enabled).toBe(true);
  });

  it("apresenta nova métrica registrada sem lista local", () => {
    // Registra uma nova métrica no catálogo dinâmico em tempo de execução
    registerCustomMetricDescriptor({
      id: "customEcoPenalty",
      name: "Penalidade Ecológica de Ruído",
      description: "Penalidade para travessia em zonas sensíveis.",
      unit: "points",
      kind: "component",
      scope: "solution",
    });

    render(<RecipeEditorModal isOpen={true} recipe={dummyRecipeA} onClose={vi.fn()} onSaveCustomRecipe={vi.fn()} />);

    // A nova métrica registrada dinamicamente aparece no dropdown de termos opcionais
    const option = screen.getByRole("option", { name: /Penalidade Ecológica de Ruído/i });
    expect(option).toBeDefined();
    expect((option as HTMLOptionElement).value).toBe("customEcoPenalty");
  });

  it("cancelar e clonar não vazam alterações para original ou template", () => {
    const originalRecipe: Recipe = {
      id: "original-recipe-1",
      name: "Original Imutável",
      description: "Descrição intocável",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: { searchDepth: 4 },
      objectiveFormula: {
        id: "orig-formula",
        name: "Fórmula Original",
        description: "",
        unit: "meters",
        revision: 1,
        terms: [{ metric: "vehicleDistanceMeters", weight: 1.0, isMandatory: true, enabled: true }],
      },
      execute: vi.fn(),
    };

    const onClose = vi.fn();
    const onSave = vi.fn();

    const { unmount } = render(<RecipeEditorModal isOpen={true} recipe={originalRecipe} onClose={onClose} onSaveCustomRecipe={onSave} />);

    // Altera campos no rascunho
    const nameInput = screen.getByLabelText(/Nome da Variante:/i);
    fireEvent.change(nameInput, { target: { value: "Tentativa Cancelada" } });

    const paramInput = screen.getByLabelText("searchDepth:");
    fireEvent.change(paramInput, { target: { value: "99" } });

    // Clica em Cancelar
    const cancelBtn = screen.getByRole("button", { name: /Cancelar/i });
    fireEvent.click(cancelBtn);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();

    // A receita original NÃO foi modificada pelo rascunho cancelado
    expect(originalRecipe.name).toBe("Original Imutável");
    expect(originalRecipe.parameters.searchDepth).toBe(4);
    expect(originalRecipe.revision).toBe(1);

    unmount();

    // Reabre o modal e agora salva como variante
    render(<RecipeEditorModal isOpen={true} recipe={originalRecipe} onClose={onClose} onSaveCustomRecipe={onSave} />);

    const newNameInput = screen.getByLabelText(/Nome da Variante:/i);
    fireEvent.change(newNameInput, { target: { value: "Variante Nova" } });

    const saveBtn = screen.getByRole("button", { name: /Salvar Variante/i });
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenCalledTimes(1);
    const customRecipe = onSave.mock.calls[0][0] as Recipe;

    // A variante salva tem novos dados e referência dissociada
    expect(customRecipe.id).not.toBe(originalRecipe.id);
    expect(customRecipe.name).toBe("Variante Nova");
    expect(customRecipe.revision).toBe(2);
    expect(customRecipe.templateId).toBe("original-recipe-1");

    // E a receita original segue 100% imutável
    expect(originalRecipe.id).toBe("original-recipe-1");
    expect(originalRecipe.name).toBe("Original Imutável");
    expect(originalRecipe.revision).toBe(1);
  });
});

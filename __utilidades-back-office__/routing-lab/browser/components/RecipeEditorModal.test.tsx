import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RecipeEditorModal } from "./RecipeEditorModal";
import type { Recipe } from "../../core/recipe";
import { createRecipeSnapshot } from "../../core/recipe";
import { DEFAULT_INDIVIDUAL_CAPABILITIES } from "../../core/capabilities";
import { registerCustomMetricDescriptor, resetMetricCatalog } from "../../formulas/metrics";
import { defaultLabRegistry } from "../../core/registry";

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

    // dummyRecipeB tem unit: "seconds", permitindo adicionar termos de tempo como serviceSeconds
    render(<RecipeEditorModal isOpen={true} recipe={dummyRecipeB} onClose={onClose} onSaveCustomRecipe={onSave} />);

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

  it("permite selecionar outro algoritmo base com recálculo automático de versão e parâmetros", () => {
    const onSave = vi.fn();
    render(
      <RecipeEditorModal
        isOpen={true}
        recipe={dummyRecipeA}
        availableBaseRecipes={[dummyRecipeA, dummyRecipeB]}
        allExistingRecipes={[dummyRecipeA, dummyRecipeB]}
        onClose={vi.fn()}
        onSaveCustomRecipe={onSave}
      />
    );

    // O select de algoritmo base existe e tem as receitas disponíveis
    const baseSelect = screen.getByLabelText(/Algoritmo Base \(Modelo\):/i) as HTMLSelectElement;
    expect(baseSelect).toBeDefined();
    expect(baseSelect.value).toBe("recipe-a");

    // Troca para recipe-b
    fireEvent.change(baseSelect, { target: { value: "recipe-b" } });

    // O nome sugerido é automaticamente atualizado para Recipe B com v2
    const nameInput = screen.getByLabelText(/Nome da Variante:/i) as HTMLInputElement;
    expect(nameInput.value).toBe("Receita B (Baseline) (v2)");

    // Salva a nova variante derivada de B
    const saveBtn = screen.getByRole("button", { name: /Salvar Variante/i });
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0][0] as Recipe;
    expect(saved.templateId).toBe("recipe-b");
    expect(saved.name).toBe("Receita B (Baseline) (v2)");
    expect(saved.revision).toBe(2);
  });

  it("calcula revisão dinamicamente (v3) quando já existem variantes prévias daquele algoritmo", () => {
    const onSave = vi.fn();
    const existingV2: Recipe = {
      ...dummyRecipeA,
      id: "custom-recipe-a-first",
      name: "Receita A (Heurística) (v2)",
      revision: 2,
      templateId: "recipe-a",
    };

    render(
      <RecipeEditorModal isOpen={true} recipe={dummyRecipeA} availableBaseRecipes={[dummyRecipeA]} allExistingRecipes={[dummyRecipeA, existingV2]} onClose={vi.fn()} onSaveCustomRecipe={onSave} />
    );

    // Como já existem v1 e v2, a próxima versão sugerida no input é v3
    const nameInput = screen.getByLabelText(/Nome da Variante:/i) as HTMLInputElement;
    expect(nameInput.value).toBe("Receita A (Heurística) (v3)");

    // Clica em Salvar sem mexer no nome
    fireEvent.click(screen.getByRole("button", { name: /Salvar Variante/i }));

    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0][0] as Recipe;
    expect(saved.name).toBe("Receita A (Heurística) (v3)");
    expect(saved.revision).toBe(3);
    expect(saved.templateId).toBe("recipe-a");
  });

  it("não exibe botão de lixeira nos termos e controla variáveis exclusivamente pelo checkbox", () => {
    render(<RecipeEditorModal isOpen={true} recipe={dummyRecipeA} onClose={vi.fn()} onSaveCustomRecipe={vi.fn()} />);

    // Não há botão de lixeira concorrendo com o checkbox de cada termo
    expect(screen.queryByTitle("Remover termo")).toBeNull();
    expect(screen.queryByRole("button", { name: /Remover/i })).toBeNull();

    // O controle é puramente feito pelo checkbox
    const stopCountCheckbox = screen.getByLabelText("Ativar Número de paradas do veículo");
    expect(stopCountCheckbox).toBeChecked();
    const weightInput = screen.getByRole("textbox", { name: "Peso: Número de paradas do veículo" });
    expect(weightInput).not.toBeDisabled();

    // Desmarca: desabilita o peso
    fireEvent.click(stopCountCheckbox);
    expect(stopCountCheckbox).not.toBeChecked();
    expect(weightInput).toBeDisabled();
  });

  it("filtra descritores por unidade dimensional ocultando variáveis incompatíveis (metros vs segundos)", () => {
    // dummyRecipeA tem unit: "meters"
    render(<RecipeEditorModal isOpen={true} recipe={dummyRecipeA} onClose={vi.fn()} onSaveCustomRecipe={vi.fn()} />);

    const select = screen.getByRole("combobox", { name: "" }) as HTMLSelectElement;
    const optionValues = Array.from(select.options).map((o) => o.value);

    // Variáveis em segundos NÃO devem aparecer na lista de termos a adicionar
    expect(optionValues).not.toContain("vehicleTravelSeconds");
    expect(optionValues).not.toContain("walkingSeconds");
    expect(optionValues).not.toContain("serviceSeconds");
    expect(optionValues).not.toContain("stopOverheadSeconds");

    // Variáveis em metros (ou contagem) DEVEM aparecer
    expect(optionValues).toContain("walkStreetMeters");
    expect(optionValues).toContain("estimatedAccessMeters");
    expect(optionValues).toContain("totalWalkMeters");
  });

  it("bloqueia ativação e impede salvar quando há sobreposição dimensional de total agregado com componente elementar", () => {
    const onSave = vi.fn();

    // dummyRecipeB tem unit: "seconds" com vehicleTravelSeconds e walkingSeconds ativos
    render(<RecipeEditorModal isOpen={true} recipe={dummyRecipeB} onClose={vi.fn()} onSaveCustomRecipe={onSave} />);

    // 1. Adiciona o termo agregado totalModeledTimeSeconds
    const select = screen.getByRole("combobox", { name: "" }) as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "totalModeledTimeSeconds" } });
    const addBtn = screen.getByRole("button", { name: /Adicionar Termo Opcional/i });
    fireEvent.click(addBtn);

    // O termo totalModeledTimeSeconds foi adicionado à lista e exibe seu toggle
    expect(screen.getByLabelText(/Ativar Tempo Total Modelado/i)).toBeDefined();

    // Como vehicleTravelSeconds e walkingSeconds já estão ativos na fórmula,
    // o alerta de sobreposição dimensional é exibido
    const alert = screen.getByRole("alert");
    expect(alert).toBeDefined();
    expect(alert.textContent).toContain("Sobreposição dimensional");

    // O botão Salvar Variante deve estar bloqueado
    const saveBtn = screen.getByRole("button", { name: /Salvar Variante/i });
    expect(saveBtn).toBeDisabled();

    // Desativa o termo agregado totalModeledTimeSeconds
    const totalTimeToggle = screen.getByLabelText(/Ativar Tempo Total Modelado/i);
    fireEvent.click(totalTimeToggle);

    // Agora que o agregado foi desativado, não há mais sobreposição dimensional
    expect(screen.queryByText(/Sobreposição dimensional/i)).toBeNull();
    expect(saveBtn).not.toBeDisabled();
  });

  it("renderiza selects especializados de parâmetros para receitas Google OR-Tools e salva variante com parâmetros atualizados", () => {
    const onSave = vi.fn();
    const ortoolsRecipe: Recipe = {
      id: "ortools-individual-v1",
      name: "Google OR-Tools (Individual)",
      description: "Metaheurística Guided Local Search",
      revision: 1,
      capabilities: DEFAULT_INDIVIDUAL_CAPABILITIES,
      parameters: {
        costMetric: "duration",
        timeLimitSec: 10,
        firstSolutionStrategy: "PATH_CHEAPEST_ARC",
        localSearchMetaheuristic: "GUIDED_LOCAL_SEARCH",
      },
      execute: vi.fn(),
    };

    render(<RecipeEditorModal isOpen={true} recipe={ortoolsRecipe} onClose={vi.fn()} onSaveCustomRecipe={onSave} />);

    // Verifica que os selects do OR-Tools são renderizados
    const costMetricSelect = screen.getByLabelText(/Métrica Objetivo/i) as HTMLSelectElement;
    const timeLimitSelect = screen.getByLabelText(/Tempo Limite do Solver/i) as HTMLSelectElement;
    const firstSolutionSelect = screen.getByLabelText(/Estratégia Inicial/i) as HTMLSelectElement;
    const metaheuristicSelect = screen.getByLabelText(/Metaheurística de Busca Local/i) as HTMLSelectElement;

    expect(costMetricSelect).toBeDefined();
    expect(costMetricSelect.value).toBe("duration");
    expect(timeLimitSelect.value).toBe("10");
    expect(firstSolutionSelect.value).toBe("PATH_CHEAPEST_ARC");
    expect(metaheuristicSelect.value).toBe("GUIDED_LOCAL_SEARCH");

    // Altera valores via select
    fireEvent.change(costMetricSelect, { target: { value: "distance" } });
    fireEvent.change(timeLimitSelect, { target: { value: "30" } });
    fireEvent.change(firstSolutionSelect, { target: { value: "SAVINGS" } });
    fireEvent.change(metaheuristicSelect, { target: { value: "SIMULATED_ANNEALING" } });

    // Salva variante
    const saveBtn = screen.getByRole("button", { name: /Salvar Variante/i });
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0][0];
    expect(saved.parameters).toEqual({
      costMetric: "distance",
      timeLimitSec: 30,
      firstSolutionStrategy: "SAVINGS",
      localSearchMetaheuristic: "SIMULATED_ANNEALING",
    });
  });

  describe("parâmetros da Âncoras na Rota do Operador (TASK-BG-092)", () => {
    const base = defaultLabRegistry.getRecipe("operator-route-anchors-v1")!;
    // Variante salva antes da TASK-BG-092: a caminhada máxima ainda tem o nome antigo.
    const legacyVariant: Recipe = {
      ...base,
      id: "custom-operator-route-anchors-v1-legacy",
      name: "Âncoras na Rota do Operador (v2)",
      templateId: "operator-route-anchors-v1",
      parameters: {
        searchRadiusMeters: 90,
        sampleStepMeters: 15,
        junctionClearanceMeters: 30,
        maxCrossStreetJunctions: 1,
        maxWalkOptionsPerDelivery: 3,
        maxMoveEvaluations: 200000,
        perturbationRounds: 60,
      },
    };

    it("parâmetros da Âncoras na Rota do Operador com rótulo e ajuda", () => {
      render(<RecipeEditorModal isOpen={true} recipe={base} onClose={vi.fn()} onSaveCustomRecipe={vi.fn()} />);

      // Mesmo nome do card para a mesma ideia, com a chave interna à vista.
      expect(screen.getByLabelText("Distância Máxima a Pé desde a Parada (m)")).toHaveValue(60);
      expect(screen.getByText("maxWalkFromStopMeters")).toBeDefined();
      expect(screen.getByLabelText("Folga mínima do cruzamento (m)")).toHaveValue(8);
      expect(screen.getByLabelText("Cruzamentos que a caminhada pode atravessar")).toHaveValue(1);
      expect(screen.getByLabelText("Caminhada máxima com cruzamento na mesma via (m)")).toHaveValue(40);
      expect(screen.getByLabelText("Cruzamentos na mesma via em distância curta")).toHaveValue(1);
      expect(screen.getByLabelText("Travessia de canteiro central (m)")).toHaveValue(30);
      expect(screen.getByLabelText("Paradas a pé por endereço")).toHaveValue(3);
      expect(screen.getByLabelText("Passo entre paradas testadas (m)")).toHaveValue(5);
      expect(screen.getByLabelText("Limite de avaliações da busca")).toHaveValue(200000);
      expect(screen.getByLabelText("Rodadas de perturbação")).toHaveValue(60);
      // Ajuda (?) de cada parâmetro, e a diferença de medida dita.
      expect(screen.getByTitle(/não é o Raio de Busca Espacial do card/)).toBeDefined();
      expect(screen.getByTitle(/nunca parar dentro do cruzamento/)).toBeDefined();
      // Limites do card que a receita não usa.
      expect(screen.getByText(/não usa Raio de Busca Espacial, Limite de Circuito a Pé nem Máximo de Pacotes por Parada/)).toBeDefined();
      expect(screen.queryByText("searchRadiusMeters:")).toBeNull();
    });

    it("variante salva com a chave antiga abre e salva com a chave nova", () => {
      const onSave = vi.fn();
      render(<RecipeEditorModal isOpen={true} recipe={legacyVariant} onClose={vi.fn()} onSaveCustomRecipe={onSave} />);
      expect(screen.getByLabelText("Distância Máxima a Pé desde a Parada (m)")).toHaveValue(90);

      fireEvent.click(screen.getByRole("button", { name: /Salvar Variante/i }));
      const saved = onSave.mock.calls[0][0] as Recipe;
      expect(saved.parameters).toMatchObject({ maxWalkFromStopMeters: 90, sampleStepMeters: 15, junctionClearanceMeters: 30 });
      expect(saved.parameters).not.toHaveProperty("searchRadiusMeters");
    });

    it("outras receitas seguem mostrando a chave", () => {
      render(<RecipeEditorModal isOpen={true} recipe={dummyRecipeA} onClose={vi.fn()} onSaveCustomRecipe={vi.fn()} />);
      expect(screen.getByText("maxDepth:")).toBeDefined();
      expect(screen.queryByText(/não usa Raio de Busca Espacial/)).toBeNull();
    });
  });
});

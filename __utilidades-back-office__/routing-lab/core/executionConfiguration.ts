/** Shared calculation configuration. I/O, provider preparation and clocks belong to adapters. */
import { LabRegistry } from "./registry";
import { cloneRecipe, type Recipe, type RecipeSnapshot } from "./recipe";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS, type OperationalAssumptions, type RoutingEngineId, type ScenarioEndpoints } from "./types";
import { validateTimeCosts } from "../providers/timeCostSettings";
import type { BudgetOptions } from "./budget";
import type { GroupingConfig } from "./grouping";
import { HIERARCHICAL_GROUPING_ID, SEQUENTIAL_GROUPING_ID, PRE_CATALOG_STRATEGY_VALUES } from "./grouping";
import { PRESET_MODELED_TIME } from "../formulas/presets";
import type { FormulaDefinition } from "../formulas/definition";

export interface ExecutionConfigurationInput {
  readonly recipeIds?: readonly string[];
  readonly customRecipes?: readonly RecipeSnapshot[];
  readonly formulaId?: string;
  readonly formula?: FormulaDefinition;
  readonly endpoints?: ScenarioEndpoints;
  readonly groupingConfig?: GroupingConfig;
  readonly assumptions?: Partial<OperationalAssumptions>;
  readonly budget?: BudgetOptions;
  readonly seed?: number;
  readonly routingEngine?: RoutingEngineId;
  readonly captureDecisionTrace?: boolean;
}

function text(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label}: texto vazio ou inválido.`);
}
function record(value: unknown, label: string): void {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label}: objeto inválido.`);
}
function keys(value: object, allowed: readonly string[], label: string): void {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new Error(`${label}: campo desconhecido ${key}`);
}
function nonnegative(value: unknown, label: string, integer = false): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || (integer && !Number.isSafeInteger(value)))
    throw new Error(`${label}: número finito não negativo${integer ? " inteiro" : ""} necessário.`);
}
function jsonValue(value: unknown): void {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (Array.isArray(value)) {
    value.forEach(jsonValue);
    return;
  }
  record(value, "Parâmetro JSON");
  Object.values(value as Record<string, unknown>).forEach(jsonValue);
}
export function validateExecutionFormula(formula: FormulaDefinition): void {
  record(formula, "Fórmula");
  text(formula.id, "ID de fórmula");
  text(formula.name, "Nome de fórmula");
  nonnegative(formula.revision, "Revisão da fórmula", true);
  if (!["meters", "seconds", "points"].includes(formula.unit) || !Array.isArray(formula.terms)) throw new Error("Unidade/termos da fórmula inválidos.");
  const metrics = ["vehicleDistanceMeters", "vehicleTravelSeconds", "walkStreetMeters", "estimatedAccessMeters", "walkingSeconds", "serviceSeconds", "stopOverheadSeconds", "stopCount", "waitSeconds"];
  for (const term of formula.terms) {
    record(term, "Termo");
    if (!metrics.includes(term.metric) || typeof term.weight !== "number" || !Number.isFinite(term.weight) || (term.enabled !== undefined && typeof term.enabled !== "boolean"))
      throw new Error("Métrica/peso/ativação de fórmula inválidos.");
  }
  if (formula.constantTerm !== undefined && !Number.isFinite(formula.constantTerm)) throw new Error("Constante da fórmula inválida.");
}

export function resolveExecutionConfiguration(input: ExecutionConfigurationInput, registry = new LabRegistry()) {
  record(input, "Configuração");
  keys(input, ["recipeIds", "customRecipes", "formulaId", "formula", "endpoints", "groupingConfig", "assumptions", "budget", "seed", "routingEngine", "captureDecisionTrace"], "Configuração");
  if (input.recipeIds !== undefined && (!Array.isArray(input.recipeIds) || !input.recipeIds.length)) throw new Error("Seleção de receitas vazia/inválida.");
  if (input.customRecipes !== undefined && !Array.isArray(input.customRecipes)) throw new Error("Variantes inválidas.");
  const variants = new Map<string, RecipeSnapshot>();
  for (const snapshot of input.customRecipes ?? []) {
    record(snapshot, "Variante");
    text(snapshot.id, "ID de variante");
    if (variants.has(snapshot.id)) throw new Error(`Variante duplicada: ${snapshot.id}`);
    variants.set(snapshot.id, snapshot);
  }
  const selected = input.recipeIds ?? [...variants.keys()];
  if (!selected.length) throw new Error("Nenhuma receita selecionada.");
  const seen = new Set<string>();
  const recipes: Recipe[] = selected.map((id) => {
    text(id, "ID de receita");
    if (seen.has(id)) throw new Error(`Receita selecionada duas vezes: ${id}`);
    seen.add(id);
    const snapshot = variants.get(id);
    if (!snapshot) {
      const recipe = registry.getRecipe(id);
      if (!recipe) throw new Error(`Receita desconhecida: ${id}`);
      return cloneRecipe(recipe, id, { revision: recipe.revision });
    }
    const templateId = snapshot.templateId ?? snapshot.id;
    const base = registry.getRecipe(templateId) ?? (!snapshot.templateId && snapshot.id.endsWith("-grouped") ? registry.getRecipe(snapshot.id.replace(/-grouped$/, "")) : undefined);
    if (!base) throw new Error(`Template desconhecido: ${templateId}`);
    text(snapshot.name, "Nome de variante");
    nonnegative(snapshot.revision, "Revisão da variante", true);
    if (!["none", "adapted", "native"].includes(snapshot.groupingMode)) throw new Error("Modalidade de agrupamento inválida.");
    record(snapshot.parameters, "Parâmetros de variante");
    jsonValue(snapshot.parameters);
    if (snapshot.objectiveFormula !== undefined) validateExecutionFormula(snapshot.objectiveFormula);
    if (snapshot.stages !== undefined) {
      if (!Array.isArray(snapshot.stages)) throw new Error("Estágios inválidos.");
      for (const stage of snapshot.stages) {
        record(stage, "Estágio");
        text(stage.strategy, "Estratégia");
        if (!["grouping", "sequencing", "refining"].includes(stage.stage)) throw new Error("Estágio desconhecido.");
        if (stage.parameters !== undefined) {
          record(stage.parameters, "Parâmetros de estágio");
          jsonValue(stage.parameters);
        }
      }
    }
    return cloneRecipe(base, snapshot.id, {
      name: snapshot.name,
      description: snapshot.description,
      revision: snapshot.revision,
      templateId: base.id,
      parameters: structuredClone(snapshot.parameters),
      objectiveFormula: snapshot.objectiveFormula,
      groupingMode: snapshot.groupingMode,
      stages: snapshot.stages,
    });
  });
  if (input.formulaId !== undefined) text(input.formulaId, "ID de fórmula");
  if (input.formula && input.formulaId && input.formula.id !== input.formulaId) throw new Error("Fórmula e ID de fórmula conflitantes.");
  if (input.formula !== undefined) validateExecutionFormula(input.formula);
  const formula = input.formula ?? (input.formulaId ? registry.getFormula(input.formulaId) : PRESET_MODELED_TIME);
  if (!formula) throw new Error(`Fórmula desconhecida: ${input.formulaId}`);
  validateExecutionFormula(formula);
  if (input.routingEngine !== undefined && !["local", "local-time", "valhalla"].includes(input.routingEngine)) throw new Error("Motor inválido.");
  if (input.assumptions !== undefined) record(input.assumptions, "Premissas");
  const engine = input.routingEngine ?? input.assumptions?.routingEngine ?? "local";
  if (!["local", "local-time", "valhalla"].includes(engine)) throw new Error(`Motor desconhecido: ${engine}`);
  if (input.assumptions?.routingEngine !== undefined && !["local", "local-time", "valhalla"].includes(input.assumptions.routingEngine)) throw new Error("Motor salvo inválido.");
  // The engine selector is authoritative; persisted assumptions can contain the previous selection.

  if (input.assumptions) {
    record(input.assumptions, "Premissas");
    keys(
      input.assumptions,
      [
        "version",
        "routingEngine",
        "walkingSpeedMps",
        "vehicleSpeedKmH",
        "stopOverheadSeconds",
        "serviceTimeModel",
        "baseDeliverySeconds",
        "additionalPackageSeconds",
        "accessPolicy",
        "valhallaAdvanced",
        "timeCosts",
      ],
      "Premissas"
    );
  }
  const assumptions: OperationalAssumptions = { ...DEFAULT_OPERATIONAL_ASSUMPTIONS, ...input.assumptions, routingEngine: engine };
  text(assumptions.version, "Versão das premissas");
  for (const key of ["walkingSpeedMps", "vehicleSpeedKmH", "stopOverheadSeconds", "baseDeliverySeconds", "additionalPackageSeconds"] as const) {
    if (key !== "vehicleSpeedKmH" || assumptions[key] !== undefined) {
      nonnegative(assumptions[key], key);
      if ((key === "walkingSpeedMps" || key === "vehicleSpeedKmH") && assumptions[key] === 0) throw new Error(`${key}: velocidade deve ser positiva.`);
    }
  }
  if (!["app_profile", "per_point_and_package", "legacy_constant"].includes(assumptions.serviceTimeModel) || !["round_trip", "one_way"].includes(assumptions.accessPolicy))
    throw new Error("Modelo de atendimento/acesso inválido.");
  if (assumptions.valhallaAdvanced !== undefined) {
    record(assumptions.valhallaAdvanced, "Opções Valhalla");
    keys(assumptions.valhallaAdvanced, ["auto", "pedestrian"], "Valhalla");
    for (const [costing, options] of Object.entries(assumptions.valhallaAdvanced)) {
      if (options === undefined) continue;
      record(options, "Costing Valhalla");
      keys(
        options,
        costing === "auto"
          ? ["top_speed", "traffic_signal_penalty", "maneuver_penalty", "use_highways", "use_tolls", "service_penalty", "country_crossing_penalty"]
          : ["walking_speed", "step_penalty", "crossing_penalty", "use_hills", "service_penalty"],
        "Costing Valhalla"
      );
      for (const [key, value] of Object.entries(options)) {
        nonnegative(value, key);
        if ((key === "top_speed" || key === "walking_speed") && value === 0) throw new Error(`${key}: velocidade deve ser positiva.`);
        if (key.startsWith("use_") && (value as number) > 1) throw new Error(`${key}: fator deve estar entre zero e um.`);
      }
    }
  }
  // Custos do A* por tempo (TASK-RF-101): mesmo catálogo da tela e do CLI.
  if (assumptions.timeCosts !== undefined) validateTimeCosts(assumptions.timeCosts);
  if (input.budget !== undefined) {
    record(input.budget, "Orçamento");
    keys(input.budget, ["maxOperations", "maxSteps", "timeoutMs", "abortSignal"], "Orçamento");
    if (
      input.budget.abortSignal !== undefined &&
      (!input.budget.abortSignal || typeof input.budget.abortSignal.aborted !== "boolean" || typeof input.budget.abortSignal.addEventListener !== "function")
    )
      throw new Error("Sinal de cancelamento inválido.");
    for (const key of ["maxOperations", "maxSteps", "timeoutMs"] as const) if (input.budget[key] !== undefined) nonnegative(input.budget[key], key, true);
  }
  if (input.seed !== undefined) {
    nonnegative(input.seed, "Seed", true);
    if (input.seed > 0xffffffff) throw new Error("Seed deve ser uint32.");
  }
  if (input.groupingConfig !== undefined) {
    record(input.groupingConfig, "Agrupamento");
    keys(
      input.groupingConfig,
      [
        "enabled",
        "maxWalkingRadiusMeters",
        "searchRadiusMeters",
        "maxWalkFromStopMeters",
        "maxLoopStreetMeters",
        "maxTotalWalkMeters",
        "maxPackagesPerStop",
        "strategy",
        "walkingSpeedMetersPerSecond",
      ],
      "Agrupamento"
    );
    nonnegative(input.groupingConfig.maxWalkingRadiusMeters, "Raio de agrupamento");
    if (input.groupingConfig.walkingSpeedMetersPerSecond === 0) throw new Error("Velocidade de agrupamento deve ser positiva.");
    if (typeof input.groupingConfig.enabled !== "boolean") throw new Error("Ativação do agrupamento inválida.");
    for (const [key, value] of Object.entries(input.groupingConfig)) if (key !== "enabled" && key !== "strategy" && value !== undefined) nonnegative(value, key, key === "maxPackagesPerStop");
    const strategy = input.groupingConfig.strategy;
    if (strategy && ![HIERARCHICAL_GROUPING_ID, SEQUENTIAL_GROUPING_ID, ...PRE_CATALOG_STRATEGY_VALUES].includes(strategy)) throw new Error(`Estratégia de agrupamento desconhecida: ${strategy}`);
  }
  if (input.captureDecisionTrace !== undefined && typeof input.captureDecisionTrace !== "boolean") throw new Error("Captura de trilha inválida.");
  return {
    recipes,
    formula: structuredClone(formula),
    assumptions: structuredClone(assumptions),
    routingEngine: engine,
    endpoints: input.endpoints ? structuredClone(input.endpoints) : undefined,
    groupingConfig: input.groupingConfig ? structuredClone(input.groupingConfig) : undefined,
    budget: input.budget ? { ...input.budget } : undefined,
    seed: input.seed,
    captureDecisionTrace: input.captureDecisionTrace ?? false,
  };
}

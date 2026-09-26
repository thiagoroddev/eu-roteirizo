/**
 * browser/labels.ts - Rótulos e textos da UI do laboratório centralizados em português.
 */

import type { FormulaDefinition, FormulaUnit, MetricField } from "../formulas/definition";

export const FORMULA_METRIC_LABELS = {
  vehicleDistanceMeters: { label: "Distância percorrida pelo veículo", unit: "Metros" },
  vehicleTravelSeconds: { label: "Tempo de deslocamento do veículo", unit: "Segundos" },
  walkStreetMeters: { label: "Distância a pé pela rede de ruas", unit: "Metros" },
  estimatedAccessMeters: { label: "Distância estimada de acesso às entregas", unit: "Metros" },
  walkingSeconds: { label: "Tempo de caminhada", unit: "Segundos" },
  serviceSeconds: { label: "Tempo de atendimento das entregas", unit: "Segundos" },
  stopOverheadSeconds: { label: "Tempo adicional por parada do veículo", unit: "Segundos" },
  stopCount: { label: "Número de paradas do veículo", unit: "Paradas" },
  waitSeconds: { label: "Tempo de espera", unit: "Segundos" },
} as const satisfies Record<MetricField, { label: string; unit: string }>;

const FORMULA_UNITS: Record<FormulaUnit, string> = { meters: "Metros", seconds: "Segundos", points: "Pontos de custo" };

export const formulaUnitLabel = (formula: FormulaDefinition): string => (formula.id === "preset-spike003-hypothesis" ? "Metros equivalentes (custo)" : (FORMULA_UNITS[formula.unit] ?? formula.unit));

export const localizeFormulaMessage = (message: string): string => Object.entries(FORMULA_METRIC_LABELS).reduce((translated, [key, value]) => translated.replaceAll(key, value.label), message);

export const getMetricLabel = (metricId: string): string => {
  if (metricId in FORMULA_METRIC_LABELS) {
    return FORMULA_METRIC_LABELS[metricId as MetricField].label;
  }
  return metricId;
};

const COEFFICIENT_UNIT_LABELS: Readonly<Record<string, string>> = {
  m: "Metros",
  s: "Segundos",
  m_eq: "Metros equivalentes",
  "m/parada": "Metros por parada",
  meters: "Metros",
  seconds: "Segundos",
  points: "Pontos de custo",
};
export const formulaCoefficientUnitLabel = (unit: string): string => COEFFICIENT_UNIT_LABELS[unit] ?? unit;

export const FORMULA_METRIC_HELP: Record<MetricField, readonly string[]> = {
  vehicleDistanceMeters: [
    "Soma os metros dos trechos percorridos pelo veículo entre os pontos e os extremos da rota. Não inclui caminhada.",
    "Peso 1 conta cada metro uma vez; 1.000 m com peso 2 contribuem com 2.000 no score. O peso não muda o caminho já calculado.",
  ],
  vehicleTravelSeconds: [
    "Soma a duração estimada dos trechos veiculares fornecida pela matriz. O provedor local atual usa distância ÷ velocidade, com padrão de 25 km/h (aproximadamente 6,94 m/s).",
    "Peso 1 preserva esses segundos; não significa 1 segundo por trecho nem configura a velocidade. Sinais, chuva e velocidades por tipo de via ainda não são modelados separadamente.",
  ],
  walkStreetMeters: [
    "Distância a pé sobre a rede de ruas, separada do acesso estimado até a entrega. No avaliador individual atual, as pernas ainda registram zero para caminhada na rede; isso não prova ausência de caminhada real.",
    "Peso 1 conta os metros registrados uma vez. A avaliação de circuitos a pé de grupos será acrescentada nas próximas fatias.",
  ],
  estimatedAccessMeters: [
    "Soma as distâncias estimadas de acesso dos pontos de entrega recebidas no cenário. É uma estimativa de acesso, não um circuito pedestre comprovado pela rede.",
    "Na hipótese SPIKE-003, o peso 0,5 faz 100 m de acesso contribuírem com 50 metros equivalentes de custo.",
  ],
  walkingSeconds: [
    "Tempo calculado como (distância a pé na rede + acesso estimado) ÷ velocidade de caminhada. O avaliador atual usa, por padrão, 1,2 m/s: 120 m correspondem a 100 s.",
    "O campo é um multiplicador: peso 1 contabiliza os 100 s; peso 2 contabiliza 200 no score. Não significa caminhar a 1 m/s e não altera a velocidade do modelo.",
  ],
  serviceSeconds: [
    "Tempo dedicado ao atendimento, incluindo esperar o cliente receber a encomenda. O avaliador atual usa 60 segundos por entrega, independentemente da quantidade de pacotes.",
    "Exemplo: 10 entregas somam 600 segundos de atendimento; peso 1 conta 600 e peso 2 conta 1.200 no score. O campo não define segundos por entrega. Base por unidade e adicional por pacote, como no app, serão incorporados ao perfil de cálculo nas próximas fatias.",
  ],
  stopOverheadSeconds: [
    "Tempo operacional adicional de cada parada do veículo: manobrar/estacionar, desligar, preparar e pegar pacotes, sair; depois retornar, acomodar-se, ligar e partir. Não inclui atendimento ou caminhada, nem busca de vaga.",
    "O avaliador atual usa 30 s por parada; no percurso individual, cada entrega conta como uma parada. Dez paradas somam 300 s; peso 1 mantém 300 no score. O valor do campo não define o tempo de estacionar.",
  ],
  stopCount: [
    "Quantidade de paradas do veículo. No avaliador individual atual, corresponde à quantidade de entregas da sequência e é constante ao apenas trocar sua ordem.",
    "Na hipótese SPIKE-003, peso 400 representa penalidade de 400 metros equivalentes por parada: 10 paradas contribuem com 4.000. Não são metros físicos percorridos nem segundos.",
  ],
  waitSeconds: [
    "Parcela separada para esperas fora do atendimento, como atraso no trânsito; não é a espera pelo cliente, que pertence ao atendimento.",
    "No avaliador atual, este valor está fixado em zero: ainda não há cálculo separado de espera em sinais. Peso 1 × 0 s continua zero; isso não significa que a rota real não terá esperas. Um modelo futuro deverá evitar somar novamente atrasos já incluídos no tempo veicular.",
  ],
};

const FORMULA_PRESET_HELP: Readonly<Record<string, string>> = {
  "preset-vehicle-distance":
    "Distância Veicular soma somente os metros percorridos pelo veículo, multiplicados pelo peso. A caminhada ainda não integra este preset; sua inclusão opcional está prevista para uma próxima fatia.",
  "preset-modeled-time":
    "Tempo Modelado soma deslocamento veicular, caminhada, atendimento, tempo adicional de parada e espera. Em cada parcela, peso 1 mantém o tempo calculado em segundos. Se alterar pesos, o score passa a ser tempo ponderado e pode deixar de representar a duração estimada da operação.",
  "preset-spike003-hypothesis":
    "Hipótese SPIKE-003 combina distância veicular, penalidade padrão de 400 metros equivalentes por parada e 0,5 vez as distâncias de acesso e caminhada. São escolhas de custo experimental, não uma conversão física de tempo em distância; os pesos são editáveis.",
};

export const formulaPresetHelp = (formula: FormulaDefinition): string =>
  FORMULA_PRESET_HELP[formula.id] ??
  "Esta fórmula soma os valores calculados das métricas multiplicados pelos respectivos pesos, mais uma constante quando definida. A unidade declarada não faz conversões automaticamente; fórmulas experimentais exigem coeficientes e interpretação documentados.";

export const LAB_LABELS = {
  TITLE: "Laboratório de Roteirização",
  SUBTITLE: "Bancada de testes e benchmarks controlados de algoritmos e formulações",
  NAV_TAB: "Laboratório",

  STATUS: {
    IDLE: "Pronto para iniciar",
    PREPARING: "Preparando matriz e cenário...",
    RUNNING: "Executando receitas...",
    COMPLETED: "Rodada concluída",
    CANCELLED: "Execução cancelada",
    FAILED: "Falha na execução",
    BUDGET_EXHAUSTED: "Orçamento esgotado",
    INCOMPATIBLE: "Receita incompatível",
  },

  SECTIONS: {
    SCENARIO: "1. Cenário e Entregas",
    ENDPOINTS: "2. Extremos e Políticas de Início/Fim",
    GROUPING: "3. Modo e Limites de Agrupamento",
    RECIPES: "4. Catálogo de Receitas",
    FORMULA: "5. Fórmula de Avaliação",
    RUN: "6. Painel de Execução",
    RESULTS: "Resultados da Rodada",
    MAP: "Visualização no Mapa",
    HISTORY: "Histórico e Pacotes",
  },

  SCENARIO_PRESETS: {
    TINY: "Pequeno (5 entregas)",
    MEDIUM: "Médio (15 entregas)",
    LARGE: "Grande (30 entregas)",
  },

  ACTIONS: {
    RECIPE_HELP: "Como funciona",
    RUN_ALL: "Executar Receitas Selecionadas",
    CANCEL: "Cancelar Execução",
    REEVALUATE: "Reavaliar com Fórmula Atual",
    RESET: "Nova Rodada",
    HISTORY: "Histórico",
    EXPORT: "Exportar Pacote JSON",
    IMPORT: "Importar Pacote JSON",
    EDIT_FORMULA: "Ajustar pesos da avaliação",
    CUSTOMIZE_RECIPE: "Personalizar",
    SELECT_ALL: "Selecionar Todas",
    DESELECT_ALL: "Desmarcar Todas",
  },

  RECIPE_HELP: {
    INPUT: "O que recebe",
    STEPS: "Como funciona",
    OBJECTIVE: "O que otimiza",
    LIMITS: "Limitações",
    EXAMPLE: "Exemplo",
    BASE: "Receita base",
    PARAMETERS: "Parâmetros registrados",
    NO_PARAMETERS: "Sem parâmetros específicos registrados.",
    CAPABILITIES: "Capacidades declaradas",
    START: "Partida",
    END: "Chegada",
    GROUPING: "Sem agrupamento: cada ponto é tratado individualmente nesta versão.",
    DETERMINISTIC: "Determinística",
    NON_DETERMINISTIC: "Sem garantia de determinismo declarada",
    CUSTOM_NOTICE:
      "Esta variante compartilha o executor da receita base. Os valores registrados não garantem que o executor os aplique; o transporte de receitas personalizadas ao Worker ainda será evoluído.",
    PARAMETER_LABELS: { multiStart: "Múltiplos pontos de partida", maxOperations: "Limite de operações", timeoutMs: "Tempo limite (ms)" },
  },

  FORMULA_EDITOR: {
    TITLE: "Pesos da avaliação da rodada",
    PRESETS: "Carregar modelo de fórmula:",
    NAME: "Nome:",
    UNIT: "Unidade de medida:",
    TERMS: "Termos ponderados (coeficientes):",
    METRIC_UNIT: "Unidade da métrica:",
    COEFFICIENT_UNIT: "Metadado legado de unidade:",
    WEIGHT: "Peso:",
    TECHNICAL_KEY: "Chave técnica",
    CANCEL: "Cancelar",
    APPLY: "Aplicar pesos",
    CLOSE: "Fechar editor de fórmula",
  },

  ENDPOINTS: {
    START_POLICY: "Ponto de Partida",
    END_POLICY: "Ponto de Chegada",
    FREE: "Livre (Heurística define)",
    FIXED_DELIVERY: "Primeira Entrega Fixa",
    EXTERNAL_COORD: "Coordenada Externa (Hub)",
    RETURN_TO_ORIGIN: "Retorno à Origem (Circuito Fechado)",
  },

  METRICS: {
    SCORE: "Score",
    VEHICLE_DISTANCE: "Dist. Veicular (km)",
    MODELED_TIME: "Tempo Modelado (min)",
    WALKING_DISTANCE: "Acesso a Pé (km)",
    OPERATIONS: "Operações Lógicas",
    STEPS: "Passos de Busca",
    DURATION: "Duração (ms)",
    DELTA: "Delta vs Baseline",
  },

  GROUPING_CONTROLS: {
    TITLE: "Modo e Limites de Agrupamento",
    MODE: "Estratégia de Agrupamento:",
    MODE_NONE: "Percurso Único Individual (sem agrupamento)",
    MODE_CLUSTER_FIRST: "Agrupamento Prévio (Cluster-First)",
    SEARCH_RADIUS: "Raio de Busca Espacial (m):",
    SEARCH_RADIUS_HELP: "Distância geográfica máxima em linha reta do pino até a âncora do veículo para triagem inicial.",
    MAX_WALK_FROM_STOP: "Distância Máxima a Pé desde a Parada (m):",
    MAX_WALK_FROM_STOP_HELP: "Distância máxima a pé permitida entre a parada do veículo e a entrega mais distante.",
    MAX_LOOP_STREET: "Limite de Circuito a Pé na Rede (m):",
    MAX_LOOP_STREET_HELP: "Extensão total máxima do circuito fechado de caminhada na malha viária a partir da âncora.",
    MAX_DELIVERIES: "Máximo de Entregas por Parada (opcional):",
    MAX_PACKAGES: "Máximo de Pacotes por Parada (opcional):",
    UNLIMITED: "Sem limite",
    NOTICE_CLUSTER_FIRST: "Agrupamento automático prévio gerando paradas com circuitos a pé.",
    NOTICE_INDIVIDUAL: "Cada ponto de entrega é atendido diretamente pelo veículo.",
  },

  RECIPE_EDITOR: {
    TITLE: "Personalizar Receita",
    NAME: "Nome da Variante:",
    DESCRIPTION: "Descrição:",
    PARAMETERS: "Parâmetros do Algoritmo:",
    OBJECTIVE_FORMULA: "Fórmula de Objetivo Local (Busca):",
    PRESET_SELECT: "Carregar Modelo de Fórmula:",
    TERMS: "Termos Ponderados do Objetivo:",
    ADD_TERM: "Adicionar Termo Opcional",
    SELECT_METRIC: "Selecione uma métrica...",
    MANDATORY: "Obrigatório",
    OPTIONAL: "Opcional",
    WEIGHT: "Peso:",
    ENABLED: "Ativo",
    DISABLED: "Inativo",
    CANCEL: "Cancelar",
    SAVE: "Salvar Variante",
    ERRORS: {
      INVALID_WEIGHT: "O peso deve ser um número finito maior que zero.",
      DUPLICATE_TERM: "Este termo já está incluído na fórmula.",
      NO_ACTIVE_TERMS: "A fórmula deve possuir ao menos um termo ativo com peso maior que zero.",
    },
  },

  NOTICES: {
    FUTURE_GROUPING: "O agrupamento prévio/posterior é uma etapa futura (Fatia F+). Nesta bancada individual, todas as entregas são tratadas em percurso único.",
    NO_RECIPES_SELECTED: "Selecione ao menos uma receita para iniciar a rodada.",
    STORAGE_QUOTA: "Aviso de armazenamento: limite excedido. Os dados estão sendo mantidos temporariamente em memória.",
    DIR_GRAPH_INFO: "Matriz viária dirigida compartilhada entre todas as receitas da rodada.",
    UNEXECUTED_CHANGES: "Configurações locais alteradas (ainda não executadas na rodada atual).",
  },
} as const;

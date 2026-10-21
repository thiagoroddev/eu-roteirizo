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

export interface MetricImpact {
  readonly active: string;
  readonly inactive: string;
}

export const FORMULA_METRIC_IMPACT: Record<string, MetricImpact> = {
  vehicleTravelSeconds: {
    active: "O algoritmo penaliza o tempo em trânsito do veículo, buscando vias mais rápidas e encurtando deslocamentos veiculares.",
    inactive: "O algoritmo trata o tempo de trânsito como CUSTO ZERO. O veículo pode dar voltas imensas pela cidade sem penalidade se as outras variáveis não mudarem.",
  },
  vehicleDistanceMeters: {
    active: "O algoritmo prioriza o menor percurso viário em metros, podando voltas e retornos desnecessários na malha de ruas.",
    inactive: "O algoritmo fica 'cego' para a quilometragem viária: percursos de 6 km ou 20 km têm o mesmo peso se as outras variáveis forem iguais.",
  },
  walkingSeconds: {
    active:
      "Penaliza caminhadas a pé longas. Em paradas agrupadas (Cluster-First), a caminhada interna de cada parada é fixa; portanto, alterar a sequência entre paradas veiculares não altera este valor.",
    inactive: "O algoritmo não pontua o esforço pedestre de deslocamento entre o veículo e os clientes.",
  },
  walkStreetMeters: {
    active: "Penaliza a distância caminhada a pé sobre a malha viária de calçadas.",
    inactive: "Distâncias caminhadas na rua são ignoradas pelo otimizador de rota.",
  },
  estimatedAccessMeters: {
    active: "Penaliza acessos fora do eixo viário (ida e volta do pino de entrega à via pública).",
    inactive: "Acessos fora da via não geram custo no objetivo local.",
  },
  serviceSeconds: {
    active: "Pondera o tempo de atendimento aos clientes. Se todas as entregas do romaneio forem atendidas, o total é constante em relação à ordem das paradas.",
    inactive: "O tempo de entrega física nos clientes não interfere no ordenamento da rota.",
  },
  stopOverheadSeconds: {
    active: "Penaliza o ato físico de manobrar e estacionar o veículo a cada parada. Incentiva agrupar mais pacotes a pé numa mesma parada veicular.",
    inactive: "Estacionar 10 vezes ou 50 vezes tem exatamente o mesmo custo para o algoritmo.",
  },
  stopCount: {
    active: "Penaliza a quantidade total de paradas físicas do percurso.",
    inactive: "A contagem de paradas não é penalizada.",
  },
  waitSeconds: {
    active: "Penaliza tempos ociosos ou de espera em janelas de horário.",
    inactive: "Tempos ociosos de espera são desconsiderados.",
  },
};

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
  "preset-total-distance": "Distância Total Percorrida soma diretamente os metros rodados pelo veículo e os metros caminhados a pé pelo entregador (na malha e em acessos fora da rede).",
  "preset-modeled-time":
    "Tempo Modelado soma deslocamento veicular, caminhada, atendimento, tempo adicional de parada e espera. Em cada parcela, peso 1 mantém o tempo calculado em segundos. Se alterar pesos, o score passa a ser tempo ponderado e pode deixar de representar a duração estimada da operação.",
  "preset-balanced-time": "Tempo Balanceado foca na duração operacional aplicando peso adicional (1,5×) ao esforço físico de caminhada a pé do entregador.",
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
    DELETE_CUSTOM_RECIPE: "Excluir receita personalizada",
    CREATE_CUSTOM_RECIPE: "+ Nova Variante",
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
    PARAMETER_LABELS: {
      multiStart: "Múltiplos pontos de partida",
      maxOperations: "Limite de operações",
      timeoutMs: "Tempo limite (ms)",
      timeLimitSec: "Tempo limite (s)",
      firstSolutionStrategy: "Estratégia inicial",
      localSearchMetaheuristic: "Metaheurística local",
      costMetric: "Métrica de custo",
    },
  },

  ORTOOLS: {
    FAMILY_NAME: "Solvers Combinatoriais / Metaheurísticas",
    FAMILY_BADGE: "Solver Combinatorial / OR-Tools",
    STATUS_ONLINE: "Serviço Python: Online",
    STATUS_OFFLINE: "Serviço Python: Offline (127.0.0.1:5050)",
    STATUS_CHECKING: "Verificando serviço local...",
    STATUS_HINT: "Inicie com: python __utilidades-back-office__/routing-lab/providers/ortoolsServer.py",
    CONFIG: {
      COST_METRIC_LABEL: "Métrica Objetivo (Custo no TSP)",
      COST_METRIC_HINT: "Grandeza física minimizada nas arestas da busca combinatória.",
      COST_METRIC_OPTIONS: [
        { value: "duration", label: "Minimizar Tempo de Trânsito (Recomendado)" },
        { value: "distance", label: "Minimizar Distância Viária" },
      ],
      FIRST_SOLUTION_LABEL: "Estratégia Inicial (First Solution)",
      FIRST_SOLUTION_HINT: "Heurística construtiva para gerar o roteiro viável base.",
      FIRST_SOLUTION_OPTIONS: [
        { value: "PATH_CHEAPEST_ARC", label: "PATH_CHEAPEST_ARC (Arcos Mais Baratos - Padrão)" },
        { value: "SAVINGS", label: "SAVINGS (Economias de Clarke-Wright)" },
        { value: "CHRISTOFIDES", label: "CHRISTOFIDES (Garantia Matemática 1.5x)" },
        { value: "PARALLEL_CHEAPEST_INSERTION", label: "PARALLEL_CHEAPEST_INSERTION" },
        { value: "LOCAL_CHEAPEST_INSERTION", label: "LOCAL_CHEAPEST_INSERTION" },
        { value: "AUTOMATIC", label: "AUTOMATIC (Automático)" },
      ],
      METAHEURISTIC_LABEL: "Metaheurística de Busca Local",
      METAHEURISTIC_HINT: "Explora vizinhanças combinatórias para escapar de mínimos locais.",
      METAHEURISTIC_OPTIONS: [
        { value: "GUIDED_LOCAL_SEARCH", label: "GUIDED_LOCAL_SEARCH (GLS - Recomendado)" },
        { value: "SIMULATED_ANNEALING", label: "SIMULATED_ANNEALING (Recozimento Simulado)" },
        { value: "TABU_SEARCH", label: "TABU_SEARCH (Busca Tabu)" },
        { value: "GREEDY_DESCENT", label: "GREEDY_DESCENT (Descida Gulosa Rápida)" },
        { value: "AUTOMATIC", label: "AUTOMATIC (Automático)" },
      ],
      TIME_LIMIT_LABEL: "Tempo Limite do Solver (Timeout)",
      TIME_LIMIT_HINT: "Orçamento de tempo concedido à busca metaheurística do OR-Tools.",
      TIME_LIMIT_OPTIONS: [
        { value: "2", label: "2 segundos (Rápido)" },
        { value: "5", label: "5 segundos" },
        { value: "10", label: "10 segundos (Recomendado)" },
        { value: "15", label: "15 segundos" },
        { value: "30", label: "30 segundos" },
        { value: "60", label: "60 segundos (Profundo)" },
      ],
    },
  },

  COMPATIBILITY: {
    NATIVE_BADGE: "Compatível nativamente",
    ADAPTED_BADGE: "Compatível via adaptação",
    INDIVIDUAL_BADGE: "Individual",
    GROUP_ONLY_BADGE: "Exclusiva de paradas",
    INCOMPATIBLE_BADGE: "Incompatível no modo agrupado",
    NO_DATA_BADGE: "Indisponível (Sem dados pedestres)",
    NO_WALKING_BADGE: "Incompatível (Sem caminhada na fórmula)",
    REASON_NO_GROUPING: "Receita não suporta agrupamento (capacidade declarada: none).",
    REASON_GROUP_ONLY: "Receita exclusiva para modalidade de agrupamento prévio (paradas).",
    REASON_NO_DATA: "Dados de rede pedestre indisponíveis no cenário (capacidade não encobre ausência de dados).",
    REASON_NO_WALKING: "Caminhada omitida ou desativada no objetivo local; incompatível com modo operacional agrupado.",
    NO_COMPATIBLE_SELECTED: "Selecione ao menos uma receita compatível para iniciar a rodada.",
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
    MAX_LOOP_STREET: "Limite de Circuito a Pé (m):",
    MAX_LOOP_STREET_HELP: "Caminhada total máxima do circuito fechado a partir da âncora: rede de ruas até o ponto em frente a cada endereço + trecho final até o pino.",
    MAX_PACKAGES: "Máximo de Pacotes por Parada:",
    NOTICE_CLUSTER_FIRST: "Agrupamento automático prévio gerando paradas com circuitos a pé.",
    STRATEGY: "Receita de agrupamento inicial",
    STRATEGY_HELP: "Como os endereços são reunidos em paradas antes das receitas de ordem; vale para todas as receitas agrupadas da rodada.",
    NOTICE_INDIVIDUAL: "Cada ponto de entrega é atendido diretamente pelo veículo.",
  },

  ATTEMPT_ERROR: {
    VIEW: "Ver erro",
    VIEW_ARIA: "Ver erro de",
    TITLE: "Erro da receita",
    DESCRIPTION: "Motivo completo da falha desta receita. As outras receitas da rodada seguiram calculando.",
    COPY: "Copiar erro",
    COPIED: "Copiado!",
  },

  RECIPE_EDITOR: {
    TITLE: "Personalizar Receita",
    TITLE_CREATE: "Criar Nova Variante",
    BASE_ALGORITHM: "Algoritmo Base (Modelo):",
    SELECT_BASE_ALGORITHM: "Selecione o algoritmo base...",
    NAME: "Nome da Variante:",
    DESCRIPTION: "Descrição:",
    PARAMETERS: "Parâmetros do Algoritmo:",
    PARAMETER_HELP_ARIA: "Ajuda:",
    OWN_STOPS_CARD_NOTE:
      "Esta receita forma as próprias paradas. Do card de agrupamento ela não usa Raio de Busca Espacial, Limite de Circuito a Pé nem Máximo de Pacotes por Parada; a Distância Máxima a Pé desde a Parada é o parâmetro acima, medido até a frente do endereço.",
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
    OVERLAP_INCLUDED_IN_AGGREGATE: "Já incluído no total agregado ativo",
    OVERLAP_AGGREGATE_DISABLED: "Desative os componentes individuais para usar este total agregado",
    ERRORS: {
      INVALID_WEIGHT: "O peso deve ser um número finito maior que zero.",
      DUPLICATE_TERM: "Este termo já está incluído na fórmula.",
      NO_ACTIVE_TERMS: "A fórmula deve possuir ao menos um termo ativo com peso maior que zero.",
      DIMENSIONAL_OVERLAP: "Sobreposição dimensional detectada: desative o componente ou o agregado para evitar dupla contagem.",
    },
  },

  NOTICES: {
    FUTURE_GROUPING: "O agrupamento prévio/posterior é uma etapa futura (Fatia F+). Nesta bancada individual, todas as entregas são tratadas em percurso único.",
    NO_RECIPES_SELECTED: "Selecione ao menos uma receita para iniciar a rodada.",
    STORAGE_QUOTA: "Aviso de armazenamento: limite excedido. Os dados estão sendo mantidos temporariamente em memória.",
    DIR_GRAPH_INFO: "Matriz viária dirigida compartilhada entre todas as receitas da rodada.",
    UNEXECUTED_CHANGES: "Configurações locais alteradas (ainda não executadas na rodada atual).",
  },

  SCENARIO_MAP_EDITOR: {
    TITLE: "Edição do Romaneio no Mapa",
    EDIT_BUTTON: "Editar Romaneio no Mapa",
    EXIT_EDIT: "Sair da Edição",
    PREV_DELIVERY: "Entrega anterior",
    NEXT_DELIVERY: "Próxima entrega",
    REMOVE_DELIVERY: "Remover da Rota",
    REINTEGRATE_DELIVERY: "Reintegrar na Rota",
    STATUS_ACTIVE: "Ativa na Rota",
    STATUS_REMOVED: "Removida da Rota",
    PRUNE_SHORTCUTS: "Podar além de:",
    CANCEL: "Cancelar Edição",
    SAVE_EDITED: "Salvar Romaneio Editado",
    AUTO_ADVANCE_LABEL: "Auto-avanço:",
    ADVANCE_ASCENDING: "Subindo",
    ADVANCE_DESCENDING: "Descendo",
  },

  SCENARIO_CREATOR: {
    CREATE_BUTTON: "Criar Romaneio",
    TITLE: "Criação de Romaneio no Mapa",
    CLICK_HINT: "Clique no mapa para adicionar pontos de entrega",
    RULER_TOGGLE: "Medir trecho",
    RULER_DISTANCE: "Distância da régua",
    RULER_WAITING: "Clique em uma entrega para iniciar a medição",
    RULER_HINT:
      "Com a régua ativa, clique em um pino para iniciar a medição (traçado elástico) e em outro para fixar o trecho. Para estender, clique no último pino. Botão direito no mapa desativa a régua. Botão direito sobre um pino arrasta com métrica em tempo real.",
    RULER_SEGMENTS_COUNT: (count: number) => `${count} trecho${count === 1 ? "" : "s"}`,
    RULER_CLEAR: "Limpar régua",
    POINTS_COUNT: (count: number) => `${count} entrega${count === 1 ? "" : "s"} criada${count === 1 ? "" : "s"}`,
    RULER_BREAKDOWN_TITLE: "Decomposição Temporal & Vias",
    RULER_WALK_LABEL: "A pé (1 m/s):",
    RULER_VEHICLE_DRIVE_LABEL: "Veículo (em trânsito):",
    RULER_STOP_OVERHEAD_LABEL: "Parada veicular:",
    RULER_TOTAL_VEHICLE_LABEL: "Total veículo (+30s):",
    RULER_TOTAL_WALK_LABEL: "Total a pé:",
    RULER_TOTAL_VEHICLE_LABEL_DYNAMIC: (seconds: number) => `Total veículo (+${seconds}s):`,
    RULER_TOTAL_WALK_LABEL_DYNAMIC: (speed: number, hasReturn: boolean) => `Total a pé (${speed.toFixed(1)} m/s${hasReturn ? " + volta" : ""}):`,
    RULER_CALIBRATION_TOGGLE: "Calibração e hipóteses",
    RULER_CALIBRATION_TITLE: "Calibração Operacional",
    RULER_WALKING_SPEED_LABEL: (speed: number) => `Velocidade a pé: ${speed.toFixed(1)} m/s (${(speed * 3.6).toFixed(1)} km/h)`,
    RULER_STOP_OVERHEAD_LABEL_DYNAMIC: (seconds: number) => `Parada veicular: ${seconds}s`,
    RULER_RETURN_TO_START_LABEL: "Retorno a pé à partida (veículo)",
    RULER_RETURN_TO_START_HINT: "Soma a caminhada de volta da última entrega até o ponto de partida.",
    RULER_RETURN_BREAKDOWN_LABEL: (distance: number, seconds: number) => `Retorno a pé à partida (${distance} m): +${seconds}s`,
    RULER_RESET_CALIBRATION_BUTTON: "Padrões",
    RULER_VERDICT_WALK_WINS: (seconds: number) => `A pé economiza ${seconds}s`,
    RULER_VERDICT_VEHICLE_WINS: (seconds: number) => `Veículo economiza ${seconds}s`,
    RULER_VERDICT_TIED: "Tempos equivalentes entre a pé e veículo",
    SCENARIO_NAME_PLACEHOLDER: "Nome do romaneio",
    RESIDENTIAL: "Residencial",
    COMMERCIAL: "Comercial",
    REMOVE_POINT: "Remover ponto",
    CANCEL: "Cancelar Criação",
    SAVE: "Salvar Romaneio Criado",
    VALIDATING_NETWORK: "Verificando atendimento na malha viária OSM...",
    NETWORK_APPROVED: "Todos os pontos atendidos pela malha viária!",
    NETWORK_WARNING: (unreachableList: string) => `Atenção: os pontos ${unreachableList} estão distantes de vias públicas transitáveis.`,
  },

  EXPORT_SPREADSHEET: {
    BUTTON: "Exportar Planilha (.xlsx)",
    TOOLTIP: "Baixar planilha bruta no layout SPX compatível com importadores",
  },

  KINEMATIC_TRAVEL: {
    TITLE: "Referência com aceleração e frenagem",
    ASSUMPTIONS: (speed: string, acceleration: string, braking: string) =>
      "Hipótese de moto: limite " + speed + " km/h · aceleração " + acceleration + " m/s² · frenagem " + braking + " m/s² · saída e chegada paradas.",
    MOTOR_EQUIVALENT: "1. Motor: velocidade constante equivalente",
    MOTOR_MOVEMENT: "Tempo de deslocamento do motor:",
    MOTOR_UNAVAILABLE: "O motor não forneceu um tempo de deslocamento positivo para obter a velocidade equivalente.",
    DYNAMIC_TIME: "2. Tempo com aceleração e frenagem",
    MOVEMENT: "Deslocamento calculado",
    PENALTIES: "Penalidades do trecho",
    TOTAL: "Total calculado",
    ACCELERATION: "Aceleração",
    CRUISE: "Cruzeiro",
    BRAKING: "Frenagem",
    PEAK_SPEED: "Velocidade de pico",
    DYNAMIC_EQUIVALENT: "3. Modelo: velocidade constante equivalente",
    EQUIVALENCE_NOTE: "Só deslocamento, sem esperas nem conversões. Equivalência válida para a distância deste trecho.",
    EVENTS_UNAVAILABLE: "Este motor não forneceu parcelas temporais válidas. O total com eventos está indisponível.",
    UNAVAILABLE: "Caminho ou distância indisponível para calcular a referência deste trecho.",
    LIMITS: "Acelera na saída e freia na chegada. Usa as penalidades exibidas abaixo; não simula frenagem e retomada em cada evento. Parâmetros assumidos, sem medição física.",
  },

  OBSERVED_TRAVEL: {
    TRIGGER: "Registro",
    TITLE: "Tempo observado",
    ADD: "Registrar tempo observado",
    SAVE: "Salvar tempo observado",
    CANCEL: "Cancelar medição",
    DELETE: "Excluir medição",
    DURATION: "Duração observada (segundos)",
    VEHICLE_PROFILE: "Veículo ou perfil (opcional)",
    CONDITIONS: "Condições do percurso (opcional)",
    CONFIRM_PATH: "Confirmei que segui o caminho exibido",
    EMPTY: "Nenhuma medição registrada para esta geometria.",
    MANUAL_NOTE: "Dado de campo inserido manualmente. O tempo estimado continua separado.",
    INVALID_DURATION: "Informe uma duração positiva e finita em segundos.",
    SAVE_ERROR: "Não foi possível salvar a medição. Tente novamente.",
    DELETE_ERROR: "Não foi possível excluir a medição. Tente novamente.",
    COMPARISON_TITLE: "Comparação com o motor",
    ESTIMATED: "Previsão do motor:",
    OBSERVED_MEDIAN: "Mediana observada:",
    SIGNED_ERROR: "Diferença (motor − observado):",
    ABSOLUTE_ERROR: "Erro absoluto:",
    SIGNED_PERCENT_ERROR: "Erro percentual:",
    ABSOLUTE_PERCENT_ERROR: "Erro percentual absoluto:",
    SAMPLE_RANGE: (count: number, minimum: string, maximum: string) => `Amostras: ${count} · faixa: ${minimum}–${maximum} s`,
    MISSING_CONTEXT: "Não informado",
    EMPTY_CONTEXT: "Em branco",
    MANUAL_CONTEXT_NOTE: "Perfil e condições anotados manualmente; não comprovam GPS.",
  },

  WALKING_COMPARISON: {
    BADGE: "Apenas Comparativo",
    TITLE: "Caminhada Pedestre de Referência",
    NOTE: "Estimativa geodésica entre os extremos para referência consultiva. Não utilizada nos cálculos do motor de roteirização.",
    DISTANCE: "Distância a pé (geodésica):",
    CONTINUOUS_TIME: "Tempo a pé contínuo:",
    ROUND_TRIP_TIME: "Tempo a pé (ida e volta):",
    SPEED_NOTE: (speedMps: number) => `Velocidade adotada: ${speedMps.toFixed(1)} m/s (${(speedMps * 3.6).toFixed(1)} km/h) · ida e volta caso o veículo aguarde no ponto de origem.`,
    UNAVAILABLE: "Coordenadas de origem e destino indisponíveis para calcular a referência a pé deste trecho.",
    VERDICT_LABEL: "Feedback rápido:",
    VERDICT_WALK_SLOWER: (time: string) => `A pé seria ${time} mais lento`,
    VERDICT_WALK_FASTER: (time: string) => `A pé seria ${time} mais rápido`,
    VERDICT_TIED: "Tempos equivalentes entre a pé e veículo",
    VERDICT_HINT: "Comparando caminhada ida e volta com veículo (trânsito + conversões/sinais + parada veicular).",
  },
} as const;

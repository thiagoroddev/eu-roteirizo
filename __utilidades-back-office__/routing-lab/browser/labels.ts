/**
 * browser/labels.ts - Rótulos e textos da UI do laboratório centralizados em português.
 */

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
    GROUPING: "3. Agrupamento (Fatia Futura)",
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
    RUN_ALL: "Executar Receitas Selecionadas",
    CANCEL: "Cancelar Execução",
    REEVALUATE: "Reavaliar com Fórmula Atual",
    RESET: "Nova Rodada",
    HISTORY: "Histórico",
    EXPORT: "Exportar Pacote JSON",
    IMPORT: "Importar Pacote JSON",
    EDIT_FORMULA: "Editar Fórmula",
    CUSTOMIZE_RECIPE: "Personalizar",
    SELECT_ALL: "Selecionar Todas",
    DESELECT_ALL: "Desmarcar Todas",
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

  NOTICES: {
    FUTURE_GROUPING: "O agrupamento prévio/posterior é uma etapa futura (Fatia F+). Nesta bancada individual, todas as entregas são tratadas em percurso único.",
    NO_RECIPES_SELECTED: "Selecione ao menos uma receita para iniciar a rodada.",
    STORAGE_QUOTA: "Aviso de armazenamento: limite excedido. Os dados estão sendo mantidos temporariamente em memória.",
    DIR_GRAPH_INFO: "Matriz viária dirigida compartilhada entre todas as receitas da rodada.",
  },
} as const;

import type { Recipe } from "../core/recipe";
import { defaultLabRegistry } from "../core/registry";
import { normalizeOperatorRouteAnchorsParameters } from "../algorithms/operatorRouteAnchors";

interface RecipeExplanation {
  readonly steps: readonly string[];
  readonly objective: string;
  readonly limitations: string;
  readonly example: string;
}

const EXPLANATIONS: Readonly<Record<string, RecipeExplanation>> = {
  "imported-order-individual": {
    steps: ["Preserva a ordem de importação dos pontos.", "Move entregas fixadas como partida ou chegada para os respectivos extremos, mantendo a ordem relativa das demais."],
    objective: "Não faz busca de uma rota melhor. É a linha de base para comparar os algoritmos.",
    limitations: "A ordem pode ser mais longa. A fórmula avalia o resultado, mas não altera as decisões de sequência. Não utiliza limite de operações para interromper a montagem.",
    example: "Com A, B e C importados nessa ordem, mantém A → B → C. Fixar C como partida produz C → A → B.",
  },
  "spike003-individual-reference": {
    steps: ["Reexecuta a implementação histórica da SPIKE-003.", "Compara construções por vizinho mais próximo e inserção, com múltiplos inícios e refinamento 2-opt."],
    objective: "Distância euclidiana da experiência histórica; não é a distância da matriz viária dirigida.",
    limitations:
      "Preserva o comportamento histórico: não utiliza o orçamento nem os extremos configurados no laboratório durante a busca. Reavaliar pela fórmula atual não altera as decisões históricas.",
    example: "Um caminho curto em linha reta pode exigir um desvio na rua. Esta referência permite estudar essa diferença.",
  },
  "spike003-individual-lab-v1": {
    steps: ["Constrói com vizinho mais próximo, explorando múltiplos inícios quando a partida permite.", "Aplica 2-opt dirigido à melhor construção, usando o orçamento restante."],
    objective: "Distância da matriz viária dirigida.",
    limitations: "Não garante ótimo global. Partida fixa ou externa restringe a exploração dos inícios. A fórmula da tela avalia o resultado, mas não altera as decisões desta versão.",
    example: "Compara começar por A ou por B; depois testa reversões de trechos da construção escolhida.",
  },
  "nearest-neighbor-road-v1": {
    steps: [
      "Parte do início permitido pelo cenário.",
      "Escolhe a entrega ainda não visitada com menor distância a partir da posição atual.",
      "Repete até completar a sequência ou atingir o orçamento.",
    ],
    objective: "Menor distância local na matriz viária; o registro atual usa uma construção, sem múltiplos inícios.",
    limitations: "Uma escolha próxima pode causar um desvio mais tarde; não garante ótimo global. A fórmula da tela avalia o resultado, mas não altera as decisões desta versão.",
    example: "De A, se B está a 100 m e C a 180 m, escolhe B; isso não prova que a rota completa será menor.",
  },
  "cheapest-insertion-road-v1": {
    steps: ["Inicia uma sequência respeitando os extremos configurados.", "Testa onde inserir cada entrega pendente.", "Escolhe a inserção com menor aumento da distância da rota."],
    objective: "Aumento de distância na matriz viária dirigida, considerando as conexões substituídas.",
    limitations: "A melhor inserção do momento não garante ótimo global. A fórmula da tela avalia o resultado, mas não altera as decisões desta versão.",
    example: "Se A → B mede 100 m e A → C → B mede 140 m, inserir C acrescenta 40 m.",
  },
  "two-opt-directed-v1": {
    steps: ["Constrói uma sequência pelo vizinho mais próximo.", "Testa inverter trechos, reavaliando também os arcos internos dirigidos.", "Aceita melhorias até estabilizar ou atingir o orçamento."],
    objective: "Reduzir a distância da sequência inicial na matriz viária dirigida.",
    limitations:
      "Mão única pode mudar o custo ao inverter um trecho; não basta calcular só as bordas. Não garante ótimo global. A fórmula da tela avalia o resultado, mas não altera as decisões desta versão.",
    example: "Testa A → C → B → D no lugar de A → B → C → D, incluindo o custo do arco C → B.",
  },
  "relocate-v1": {
    steps: ["Constrói uma sequência pelo vizinho mais próximo.", "Retira uma entrega e testa sua inserção em outras posições.", "Aceita melhorias respeitando extremos e orçamento."],
    objective: "Reduzir a distância por realocações de uma entrega na sequência.",
    limitations: "Pode ficar num ótimo local. Move entregas individuais; não transfere membros entre grupos. A fórmula da tela avalia o resultado, mas não altera as decisões desta versão.",
    example: "Testa mover C de A → B → C → D para A → C → B → D.",
  },
  "imported-order-grouped": {
    steps: [
      "Preserva a ordem de importação derivada para as paradas (menor sequência original de seus membros).",
      "Garante o atendimento aos extremos configurados mantendo as paradas fixadas no início ou fim.",
      "Calcula o percurso veicular entre âncoras e os circuitos pedestres internos de cada parada.",
    ],
    objective: "Linha de base neutra para paradas agrupadas; não realiza busca heurística de melhoria.",
    limitations: "A sequência de paradas não é otimizada. Serve de referência neutra para comparar ganhos reais de sequenciamento agrupado.",
    example: "Se a Parada 1 atende as entregas A e C e a Parada 2 atende B, a rota entre paradas é definida pela menor ordem original de importação dos membros.",
  },
  "nearest-neighbor-grouped-v1": {
    steps: [
      "Parte do ponto inicial configurado pelo cenário.",
      "A cada passo, calcula o acréscimo marginal do objetivo efetivo para todas as paradas candidatas ainda não visitadas.",
      "Seleciona iterativamente a parada de menor custo marginal até completar o atendimento de todos os grupos.",
    ],
    objective: "Minimiza o acréscimo marginal do objetivo efetivo da receita na matriz viária entre âncoras.",
    limitations:
      "Escolha míope: um menor custo imediato pode levar a um deslocamento veicular muito longo no final da rota. A busca opera na ordem entre paradas, mantendo a partição e circuitos fixos.",
    example: "Entre duas paradas candidatas, escolhe a que tiver menor custo veicular a partir da âncora atual.",
  },
  "cheapest-insertion-grouped-v1": {
    steps: [
      "Inicia a rota com o extremo de partida e a primeira parada elegível.",
      "Para cada parada pendente, avalia o aumento marginal do custo ao inseri-la em todas as posições viáveis da sequência atual.",
      "Insere a parada na posição que minimiza o delta marginal do objetivo efetivo.",
    ],
    objective: "Minimiza o aumento marginal do objetivo efetivo ao integrar cada parada na rota.",
    limitations: "Construtor de boa qualidade global, mas custoso computacionalmente (O(N^2) a O(N^3)). Opera sobre paradas prévias; não redistribui entregas entre grupos.",
    example: "Testa se a parada C fica mais econômica entre A e B (A → C → B) ou após B (A → B → C).",
  },
  "two-opt-grouped-v1": {
    steps: [
      "Gera sequência inicial de paradas via Vizinho Mais Próximo sobre o objetivo efetivo.",
      "Testa sistematicamente a inversão de pares de arcos (2-opt), reavaliando a direção dos trajetos viários internos.",
      "Aceita qualquer inversão que reduza o objetivo efetivo até estabilização local ou esgotamento do orçamento.",
    ],
    objective: "Elimina cruzamentos viários e reduz o objetivo efetivo por inversão de segmentos de paradas.",
    limitations: "Em vias de mão única, inverter um segmento altera o custo de todos os arcos internos dirigidos. A busca local opera entre âncoras veiculares das paradas.",
    example: "Converte uma sequência A → B → C → D em A → C → B → D caso a matriz viária compense a inversão.",
  },
  "relocate-grouped-v1": {
    steps: [
      "Gera sequência inicial de paradas via Vizinho Mais Próximo sobre o objetivo efetivo.",
      "Testa a remoção de cada parada e sua reinserção em todas as demais posições da rota.",
      "Aplica a melhoria de realocação sem inverter a orientação viária dos segmentos intermediários.",
    ],
    objective: "Otimiza a sequência de paradas através de realocações limpas (Or-opt 1), preservando mãos de direção.",
    limitations: "Pode convergir para um ótimo local raso se a construção inicial contiver cruzamentos estruturais. Move paradas completas; não altera a composição dos membros de cada grupo.",
    example: "Move a parada C de A → B → C → D para a primeira posição viável A → C → B → D.",
  },
  "spike-grouped-lab-v1": {
    steps: [
      "Executa múltiplos inícios estocásticos com Vizinho Mais Próximo orientados pelo objetivo efetivo.",
      "Submete cada construção ao refinamento combinado de Relocate e 2-opt dirigido sobre paradas.",
      "Preserva a melhor rota final em paradas encontrada dentre todas as tentativas.",
    ],
    objective: "Minimizar o objetivo efetivo completo combinando diversificação de inícios com busca local intensiva em paradas.",
    limitations: "Consumo de operações mais elevado proporcionalmente à quantidade de inícios configurados. O tempo modelado é a métrica canônica de comparação operacional.",
    example: "Testa 5 inícios diferentes; cada um passa por Relocate e 2-opt; a rota de menor custo total é eleita vencedora.",
  },
  "ortools-individual-v1": {
    steps: [
      "Mapeia as entregas do cenário e extrai a matriz dirigida de custos veiculares e tempos.",
      "Constrói uma primeira solução viável usando a estratégia configurada (Path Cheapest Arc ou Automática).",
      "Executa busca metaheurística guiada (Guided Local Search) com penalização de arcos frequentes para escapar de ótimos locais.",
      "Retorna a melhor sequência encontrada dentro do limite de tempo configurado.",
    ],
    objective: "Minimizar o custo global da rota veicular em segundos de trânsito considerando toda a malha viária dirigida.",
    limitations: "Requer o runtime do serviço Python OR-Tools rodando localmente (porta 5050). Soluções viáveis não constituem prova de ótimo global absoluto.",
    example: "Sequencia 50 entregas explorando centenas de vizinhanças combinatoriais sob metaheurística guiada em 10 segundos.",
  },
  "ortools-grouped-v1": {
    steps: [
      "Agrupa as entregas em paradas veiculares e extrai a matriz dirigida de custos entre âncoras.",
      "Soma os tempos de atendimento de todos os pacotes em cada parada como custo de serviço.",
      "Executa busca metaheurística guiada (Guided Local Search) para ordenar as paradas do veículo.",
      "A bancada reconstrói os circuitos de caminhada de cada parada e avalia a rota na régua física neutra.",
    ],
    objective: "Minimizar o tempo global da rota veicular e serviço entre paradas completas na malha de trânsito.",
    limitations: "Ordena paradas já agrupadas; não altera os membros de cada grupo durante a busca. Requer serviço local Python ativo.",
    example: "Ordena 15 paradas veiculares garantindo que o trajeto entre âncoras seja otimizado pelo solver combinatorial.",
  },
  "operator-route-anchors-v1": {
    steps: [
      "Para cada endereço, junta as paradas possíveis: a em frente a ele (o veículo entra) e pontos nas ruas próximas de onde se chega a pé, fora do cruzamento e sem passar da próxima esquina.",
      "Mede o tempo do veículo entre todas essas paradas pelo motor da rodada e a caminhada de cada parada pela malha de ruas.",
      "Começa com cada endereço sozinho e melhora trocando a parada, juntando ou separando endereços e mudando a ordem; só aceita o que diminui o tempo total.",
      "Repete a busca a partir de soluções desmontadas de propósito, para sair de um falso melhor, e devolve as paradas e a ordem.",
    ],
    objective: "Menor tempo total: veículo + caminhada + tempo de parada (o atendimento é igual em qualquer solução). Forma as próprias paradas; não usa o card de agrupamento.",
    limitations:
      "Junta endereços só quando andar custa menos que parar de novo (com 30 s de parada e 1 m/s, até uns 15 m de ida). Busca local, sem garantia de ótimo global; em romaneios grandes pode parar no limite de avaliações. Precisa da malha OSM.",
    example: "Endereço numa transversal, logo depois da esquina: compara entrar com o veículo e parar na frente com parar na rua do laço e ir a pé, e fica com o que leva menos tempo.",
  },
};

/** Ajuda de um parâmetro de receita no editor de variante: nome na tela, unidade e o que muda ao alterar. */
export interface RecipeParameterHelp {
  readonly label: string;
  readonly unit?: string;
  readonly help: string;
}

/** Parâmetros com ajuda, pela receita base. O mesmo nome do card quando a ideia é a mesma (TASK-BG-092). */
const PARAMETER_HELP: Readonly<Record<string, Readonly<Record<string, RecipeParameterHelp>>>> = {
  "operator-route-anchors-v1": {
    maxWalkFromStopMeters: {
      label: "Distância Máxima a Pé desde a Parada",
      unit: "m",
      help: "Caminhada máxima, só ida, pela malha de ruas (a pé não respeita mão), da parada até a frente do endereço. Não conta o trecho final até o pino, que o card conta. Também limita onde a receita procura paradas. Aumentar: paradas e grupos mais longe do endereço; busca mais lenta. Apesar do nome antigo, não é o Raio de Busca Espacial do card de agrupamento.",
    },
    sampleStepMeters: {
      label: "Passo entre paradas testadas",
      unit: "m",
      help: "A cada quantos metros, ao longo de cada rua, a receita testa um ponto para parar. Aumentar: menos pontos e rodada mais rápida, mas a parada pode ficar alguns metros longe do melhor lugar (até perto de um passo).",
    },
    junctionClearanceMeters: {
      label: "Folga mínima do cruzamento",
      unit: "m",
      help: "Regra de nunca parar dentro do cruzamento: nenhuma parada, nem a em frente ao endereço, fica a menos disso de um cruzamento. Aumentar: paradas empurradas para longe das esquinas; endereço perto da esquina passa a ser atendido de uma parada mais distante.",
    },
    maxCrossStreetJunctions: {
      label: "Cruzamentos que a caminhada pode atravessar",
      help: "Com a parada em outra rua (a esquina), a caminhada pode atravessar até este número de cruzamentos. Na mesma rua, aplica-se a tolerância de travessia em distância curta (maxSameStreetCrossingWalkMeters e maxSameStreetJunctions).",
    },
    maxSameStreetCrossingWalkMeters: {
      label: "Caminhada máxima com cruzamento na mesma via",
      unit: "m",
      help: "Distância máxima a pé na mesma rua para autorizar a travessia de até maxSameStreetJunctions cruzamentos (ex.: becos sem saída, garagens ou esquinas curtas). Caminhadas maiores na mesma via continuam proibidas de cruzar esquinas para preservar a segurança operacional.",
    },
    maxSameStreetJunctions: {
      label: "Cruzamentos na mesma via em distância curta",
      help: "Quantos cruzamentos ou bifurcações a caminhada pode atravessar na mesma rua quando a distância for de até maxSameStreetCrossingWalkMeters metros (padrão: 1, permitindo agrupar entregas muito próximas separadas por becos ou esquinas curtas).",
    },
    maxMedianCrossingMeters: {
      label: "Travessia de canteiro central",
      unit: "m",
      help: "Distância transversal máxima para autorizar a travessia a pé entre pistas paralelas do mesmo logradouro (pistas com canteiro central / dual carriageway). Permite ao entregador atender ambos os lados da via em uma única parada a pé sem obrigar o veículo a percorrer retornos veiculares desnecessários.",
    },
    maxWalkOptionsPerDelivery: {
      label: "Paradas a pé por endereço",
      help: "Além da parada em frente ao endereço, quantas paradas a pé (as de menor caminhada, uma por trecho de rua) cada endereço leva para a busca. Aumentar: mais combinações; rodada mais lenta.",
    },
    maxMoveEvaluations: {
      label: "Limite de avaliações da busca",
      help: "Quantas soluções a busca avalia antes de parar com a melhor até ali; o diagnóstico avisa quando atinge. Aumentar: mais tempo e mais chance de melhorar em romaneios grandes. Não muda as regras.",
    },
    perturbationRounds: {
      label: "Rodadas de perturbação",
      help: "Depois da busca, quantas vezes ela desmonta parte da solução (com a semente da rodada) e busca de novo, para sair de um falso melhor. Aumentar: mais chance de achar o laço do operador; mais lento.",
    },
  },
};

const UNKNOWN: RecipeExplanation = {
  steps: ["Estratégia sem documentação específica. Consulte a descrição e as capacidades registradas desta receita."],
  objective: "Objetivo de busca não documentado; não é possível deduzi-lo pelo nome.",
  limitations: "As capacidades são declarações do registro. O comportamento desta implementação precisa de documentação e validação próprias.",
  example: "Uma variante chamada “vizinho mais próximo” pode executar outra estratégia; o nome sozinho não identifica seu funcionamento.",
};

export function getRecipeHelp(recipe: Recipe, catalog: readonly Recipe[]) {
  // Clones currently retain the same executor. Never infer provenance from their names or ID prefixes.
  const base = [...catalog, ...defaultLabRegistry.listRecipes()].find((candidate) => EXPLANATIONS[candidate.id] && candidate.execute === recipe.execute);
  return { explanation: base ? EXPLANATIONS[base.id] : UNKNOWN, base, isCustom: Boolean(base && base.id !== recipe.id) };
}

/** Ajuda dos parâmetros da receita base desta receita ou variante; vazio quando não há. */
export function getRecipeParameterHelp(recipe: Recipe, catalog: readonly Recipe[]): Readonly<Record<string, RecipeParameterHelp>> {
  const { base } = getRecipeHelp(recipe, catalog);
  return (base && PARAMETER_HELP[base.id]) ?? {};
}

/** Nomes antigos de parâmetro trocados pelos atuais, pela receita base (TASK-BG-092). */
const PARAMETER_NORMALIZERS: Readonly<Record<string, (parameters?: Readonly<Record<string, unknown>>) => Record<string, unknown>>> = {
  "operator-route-anchors-v1": normalizeOperatorRouteAnchorsParameters,
};

/** Parâmetros da receita ou variante com os nomes atuais, para o editor abrir e salvar sem a chave antiga. */
export function normalizeRecipeParameters(recipe: Recipe, catalog: readonly Recipe[], parameters?: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const { base } = getRecipeHelp(recipe, catalog);
  const normalize = base ? PARAMETER_NORMALIZERS[base.id] : undefined;
  return normalize ? normalize(parameters) : { ...(parameters ?? {}) };
}

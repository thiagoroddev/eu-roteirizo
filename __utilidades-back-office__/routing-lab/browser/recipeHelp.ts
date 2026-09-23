import type { Recipe } from "../core/recipe";
import { defaultLabRegistry } from "../core/registry";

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

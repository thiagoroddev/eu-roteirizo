# A · Spike de contrato, status e ponte local

## Objetivo

Descobrir se OR-Tools pode participar de uma comparação reproduzível na UI do laboratório e no CLI, recebendo a matriz dirigida do laboratório (independente de qual dos 3 motores de rota a gerou) e sem comprometer o roteador público.

## Investigações

1. Construir uma fixture sintética pequena, dirigida e assimétrica, com início/fim fixos e ao menos uma aresta indisponível; alimentar a função de sequenciamento do protótipo sem carregar seus dados ou seu provedor de rotas.
2. Confirmar semântica de TSP aberto/fechado, visita obrigatória uma vez, direção da matriz, função objetivo, limites de tempo e significado dos status efetivamente retornados pelo OR-Tools.
3. Comparar adaptadores possíveis para os dois consumidores: serviço Python local com protocolo JSON (adequado a chamadas assíncronas, mas adiciona ciclo de vida/porta/saúde/CORS) versus subprocesso no CLI (mais simples, mas indisponível ao Browser Worker). Considerar se mudar o contrato da receita para `Promise` cobre cancelamento e testes sem impactar consumidores alheios ao laboratório.
4. Verificar instalação/versionamento local e como uma execução funciona quando Python/OR-Tools não estão instalados ou o serviço caiu; nenhuma chamada deve sair para API externa.
5. Corrigir no protótipo ou provar, na cópia isolada do spike, como distinguir solução viável, orçamento esgotado e ótimo comprovado. Não apresentar qualquer solução encontrada como ótima.

## Resultado e aceite

- Nota de decisão registra evidência observada, alternativa escolhida/rejeitada, consequências para UI e CLI e ponto de ADR/impacto necessário.
- Um caso sintético prova sequência válida em matriz assimétrica e demonstra que inverter origem/destino muda custo.
- Status de busca e timeout são observáveis e não alegam ótimo sem evidência do solver.
- Resultado inclui estimativa de custo de distribuição, cancelamento, falha e manutenção de runtime; nenhuma implementação no app é feita nesta fatia.

## Habilidades e avaliação inicial

Carregar `spike-e-investigacao`, `contratos-de-api` e `test-design` conforme `.agents/skills/`. Carga M, complexidade alta pela incerteza sobre ponte e runtime, dimensão dominante `incerteza`, perfil avançado, effort alto.

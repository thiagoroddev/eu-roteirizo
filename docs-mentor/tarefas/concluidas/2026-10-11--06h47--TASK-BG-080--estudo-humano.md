# TASK-BG-080 · Preservar restrições de conversão ao carregar snapshots de grafos no Node

## Portão 1 · Plano proposto

B05 foi reproduzido com a fixture científica `restricted-graph.json`: o grafo direto preserva uma conversão proibida e o caminho legal `A→B→D→C` mede aproximadamente 341,42 m. `loadRoadGraphFromJson` reconstrói `coords` e `adj`, mas ignora `turnRestrictions`; após salvar e reler, o caminho ilegal `A→B→C` de aproximadamente 200 m fica disponível. A estrutura `RoadGraph` já tipa restrições por nó e por via.

### Mudanças previstas

- `__utilidades-back-office__/routing-lab/node/snapshotAdapter.ts`: reconstruir `turnRestrictions.byNode` e `byViaWay` como Maps, preservando as regras e os tipos de IDs aceitos pelo formato já usado para `coords` e `adj`.
- Novo `__utilidades-back-office__/routing-lab/node/snapshotAdapter.test.ts`: carregar a fixture B05, conferir regras por nó/via, validar a rota usando o `LocalRoadProvider` e `shortestPath` independente e cobrir snapshot legado sem restrições.

### Critérios de aceite

1. A fixture mantém as regras `byNode` e `byViaWay` após a leitura; snapshots sem regras continuam legíveis.
2. O provedor sobre o snapshot carregado escolhe `A→B→D→C` (~341,42 m), nunca o atalho proibido `A→B→C` (~200 m). O oráculo independente confirma caminho e custo esperados.
3. Coordenadas, pesos e direções das arestas permanecem idênticos; não se muda matching, motores, matriz, custo ou agrupamento.

### Verificação

Primeiro o teste de regressão deve falhar com o loader atual. Após a correção: teste focado do adaptador/provedor, typecheck, lint, suíte completa com `ROUTING_LAB_PYTHON` e build. Evidência: `.mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/restricted-graph.json` e o resultado de rota associado. Nenhuma rede externa ou dado de destinatário entra no teste.

### Composição do épico e risco

Esta fatia fecha a perda de legalidade no replay Node. O risco principal é normalizar chave numérica de via ou IDs sintéticos de forma diferente do snapshot; o controle compara estrutura e execução do grafo carregado. A fatia não altera o app de produção e não tenta “consertar” a malha removendo uma restrição legítima.

## Desfecho e Validação Real

O teste de regressão foi executado antes da mudança e falhou porque `turnRestrictions` vinha `undefined` após carregar o snapshot. A implementação agora reconstrói os dois índices como `Map`; chaves de via são numéricas, como exige `TurnRestrictions`. O teste confirma a regra da fixture, compara as rotas com e sem restrição usando `shortestPath` independente e valida o caminho escolhido pelo `LocalRoadProvider`. Também cobre snapshots legados e os formatos de objeto e pares, além da igualdade de coordenadas/arestas.

Resultados locais: testes focados do adaptador, oráculo e provedor — **19 passaram**; `npm run typecheck` — **passou**; `npm run lint` — **passou**; `npm run build` — **passou** (mantido o aviso já configurado de chunks acima de 500 kB). A primeira execução da suíte completa no sandbox falhou por bloqueio de sockets/subprocessos (`EPERM`) e ambiente OR-Tools ausente. Reexecutei o gate com `ROUTING_LAB_PYTHON=/tmp/bg079-ortools/bin/python`, usando o ambiente OR-Tools já instalado e permitindo os recursos locais que os testes de integração exigem: **174 arquivos e 2.064 testes passaram**. O registro do Mentor preserva as duas execuções e o gate final aprovado.

Conferência humana recebida: o mantenedor informou “validado” após o roteiro do caso determinístico. O teste focado confirma 19 aprovações; a rota restrita é `A→B→D→C` (~341,42 m) e o controle sem a regra escolhe `A→B→C` (~200 m). Não houve alteração de geometrias, pesos, direções ou algoritmos de busca em si.

```json mentor:memoria
{
  "resultado": "O loader Node agora preserva restrições OSM em snapshots; a rota legal do caso sintético é A-B-D-C (~341,42 m), e o controle sem a regra revela o atalho proibido A-B-C (~200 m).",
  "aprendizados": [
    "Snapshots serializados usam pares de entradas para Maps, mas o loader também aceita objetos; a desserialização deve cobrir as duas formas e converter as chaves OSM de byViaWay para number.",
    "O gate completo falhou dentro do sandbox por sockets, IPC e falta de OR-Tools; repetir com o ambiente virtual já instalado e acesso local permitido resultou em 174 arquivos e 2.064 testes aprovados."
  ],
  "limites_conhecidos": [
    "A prova sintética valida fidelidade do snapshot e legalidade da rota local, não a qualidade da malha OSM real nem o solver OR-Tools em dados de rua.",
    "Permanecem avisos de build sobre chunks maiores que 500 kB, já declarados no perfil do projeto."
  ]
}
```

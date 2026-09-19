# TASK-RF-050 · Avaliador independente, malha viaria com matriz dirigida e endpoints do laboratorio

## Decisoes tomadas
- Estruturação dos módulos da Fatia B em `core/` (endpoints, validation, evaluate) e `providers/` (localRoadProvider, matrix) sem dependência de UI nem alteração em `src/`.
- Matriz de distâncias dirigida modelada de forma explicitamente assimétrica para respeitar mãos únicas e restrições de manobra do A*.
- Inclusão de cache em memória na matriz indexado pela chave do grafo viário e nós.
- Endpoints com suporte canônico a extremos livres, entregas fixas, coordenadas externas de galpão/depósito e retorno à origem.

## O que nao foi feito, e por que
- Fórmulas de pontuação customizáveis e receitas heurísticas (2-opt, Or-opt, simulated annealing) são escopo da Fatia C.
- Persistência em IndexedDB e interface gráfica do laboratório são escopo das Fatias D e E.

## Testes de descoberta
- Testes unitários para validar assimetria A->B !== B->A em vias de mão única.
- Testes de integridade de rota detectando duplicatas, ausência de entregas e pernas viárias desconectadas (missing).

## Aprendizados
- A separação entre o motor de avaliação e os algoritmos geradores impede viés de avaliação e dupla contagem de distâncias ou tempos de parada.

## Desfecho e Validacao Real
1. Comportamento real observado:
- Suíte do laboratório de roteirização conta com 44 testes unitários passando em 8 arquivos (`scenario`, `individualReference`, `legacyReportImport`, `endpoints`, `validation`, `localRoadProvider`, `matrix`, `evaluate`).
- Resolução e validação de endpoints cobriu todas as combinações: extremos livres, entregas fixas, galpão/origem externa e retorno à origem (circuito fechado).
- Validação de integridade atestou detecção de orfandade, duplicatas e pernas viárias desconectadas com marcação explícita de `missing` e distância infinita.
- Matriz viária dirigida reproduziu assimetria estrita de malha urbana sobre A* (mão única onde retorno exigiu desvio 3x maior) e cache em memória preveniu recálculos redundantes.
- Avaliador independente consolidou métricas canônicas (distância veicular, tempos de condução, caminhada, overhead de parada e serviço) com garantia de zero dupla contagem.

2. Armadilhas técnicas e peculiaridades de ambiente:
- A suíte completa do repositório possui 90 arquivos e 1.109 testes com tempo total de ~124s; a captura de log em arquivo no gate de testes evitou que a execução fosse interrompida pela trava de timeout de 120s do executor de gates.
- A recusa do fallback em linha reta pelo `LocalRoadProvider` provou ser essencial para impedir que algoritmos futuros mascarem buracos de grafo.

3. Desfecho dos gates e conclusão:
- Gate `tipos`: APROVADO (`npm run typecheck` - `tsc -b`).
- Gate `lint`: APROVADO (`npm run lint` - `eslint .` 0 erros / 0 avisos).
- Gate `testes`: APROVADO (`vitest run` com 90 arquivos e 1.109 testes aprovados).
- Gate `build`: APROVADO (`tsc -b && vite build`).
- Critérios [0], [1], [2] e [3] formalmente evidenciados no registro da tarefa com código de saída 0.
- Fatia B pronta para validação manual, finalização e commit local.


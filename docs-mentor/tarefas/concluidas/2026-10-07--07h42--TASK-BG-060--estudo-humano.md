# TASK-BG-060 · Histórico do laboratório: ordenar experimentos do mais recente ao mais antigo e identificar o motor usado

## Plano Técnico (Portão 1)

### Problema e escopo

A lista do modal mostra as rodadas na ordem recebida e, na evidência apresentada, as mais novas ficam no fim. O cartão mostra o código AT e a fórmula, mas não identifica claramente o motor. O manifesto já persiste `createdAt` e `roadGraphFingerprint`; não é necessário alterar a ordem no IndexedDB nem recalcular uma rodada.

O escopo corrige apenas o histórico visível: ordem decrescente por data e badge do motor. Não muda cálculos, seleção de rota, ordem das paradas, importação/exportação, nem o mecanismo de persistência. Para identificadores antigos ou desconhecidos, o badge informa que o motor não foi identificado em vez de inferir um rótulo incorreto.

### Alternativas consideradas

1. **Ordenar na apresentação (escolhida):** copiar `savedRuns`, ordenar por `createdAt` decrescente e só então filtrar. Corrige o modal solicitado, preserva a ordem e o contrato dos demais consumidores e evita mutação da propriedade recebida.
2. **Ordenar no repositório/hook de armazenamento:** mudaria a ordem entregue a todos os consumidores e ampliaria a alteração sem necessidade demonstrada.
3. **Motor do fingerprint existente (escolhida):** reconhecer identificadores já persistidos (Valhalla, fingerprint de malha do A* local e sentinela sintética), reconhecer o identificador do A* por tempo quando presente e usar fallback neutro. Adicionar `routingEngine` explicitamente ao manifesto seria mais explícito, mas altera criação/persistência e toca o Worker que a SPIKE-006 também está alterando; fica como evolução se os fingerprints deixarem de distinguir os motores.

### Implementação por arquivo

- [MODIFY] `__utilidades-back-office__/routing-lab/browser/historyHelpers.ts`
  - Adicionar função pura para ordenar uma cópia das rodadas por `createdAt`, mais recente primeiro.
  - Tratar data inválida depois das datas válidas e desempatar de forma determinística sem mutar a lista de entrada.
  - Adicionar função pura para resolver o texto do motor a partir dos identificadores realmente persistidos. Usar rótulos em português para Valhalla, A* local e modo sintético; qualquer formato desconhecido recebe “Motor não identificado”. Reconhecer o identificador de A* por tempo quando ele estiver presente, sem presumir novos formatos.
- [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/ExperimentHistoryModal.tsx`
  - Ordenar antes de filtrar e renderizar, mantendo a ordem recente-primeiro quando a busca está ativa.
  - Mostrar um badge de motor em cada cartão, visualmente separado dos badges de AT, editado, bairro e tentativas. Reutilizar `Badge` de `src/components/ui/badge.tsx` e os tokens existentes.
  - Preservar os estados de carregamento, histórico vazio e busca sem resultados.
- [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/ExperimentHistoryModal.test.tsx`
  - Cobrir datas fora de ordem, empates, data inválida, imutabilidade de `savedRuns`, busca mantendo ordenação, rótulos conhecidos e fallback desconhecido.
  - Confirmar que o motor é identificado independentemente do código AT.

### Critérios de aceite

1. A rodada com `createdAt` mais recente aparece no topo sem mutar `savedRuns`.
2. Empates têm resultado determinístico; datas inválidas ficam depois das válidas.
3. Filtrar por texto preserva a ordem cronológica resultante.
4. Cada cartão mostra um badge explícito do motor, separado do AT. Valores conhecidos recebem rótulo correto; valores ausentes/desconhecidos não são classificados como um motor conhecido.
5. Persistência, conteúdo dos manifestos, importação/exportação, tentativas e execução das receitas permanecem inalterados.

### Impacto, risco e proporcionalidade

A mudança afeta apenas o modal e seus helpers/testes. Não acrescenta dependências nem migração de esquema. O risco principal é um manifesto legado/importado com identificador não reconhecido; o fallback neutro evita uma identificação falsa. A ordenação é aplicada a uma cópia e usa `createdAt`, sem alterar a ordem armazenada.

Pediram inverter a ordem e identificar o motor nos cartões; a proposta reutiliza a data e o identificador já persistidos, as funções de metadados do histórico e a primitiva visual existente. Esse tamanho é proporcional porque o ajuste fica na apresentação e não interfere no motor nem no cálculo das rotas.

### Validação planejada

- Testes automatizados no arquivo `__utilidades-back-office__/routing-lab/browser/components/ExperimentHistoryModal.test.tsx` para ordenação, filtro e badges.
- Smoke manual no navegador: abrir o histórico com rodadas de datas diferentes e motores mistos; verificar a rodada mais nova no topo, o badge correto separado do AT, filtro mantendo a ordem e fallback neutro para registros não identificados.
- Gate manual de UI do projeto: aguardar confirmação do mantenedor após o smoke. Nenhum teste ou gate de produto foi executado nesta etapa de planejamento.

## Desfecho e Validação Real

### Comportamento observado

O histórico agora ordena as rodadas por `createdAt` decrescente antes da busca, sem alterar a lista recebida ou a ordem armazenada. Cada cartão mostra o motor em um badge separado do código AT. Os fingerprints conhecidos renderizam Valhalla (Local), Local (A*) ou Geodésico (Sintético); identificadores desconhecidos mostram “Motor: não identificado”. Empates são ordenados por `runId`; datas inválidas ficam depois das válidas.

A validação manual foi confirmada pelo mantenedor em 07/10/2026 com capturas do histórico: a rodada mais recente aparece no topo, o badge do motor está separado do AT e o filtro mantém a ordem. A captura final confirma também o fallback “Motor: não identificado” sem duplicação. A primeira captura do fallback revelou o texto duplicado “Motor: Motor não identificado”; foi corrigido antes da confirmação final.

### Validação e gates

- Teste focado: `npm run test -- __utilidades-back-office__/routing-lab/browser/components/ExperimentHistoryModal.test.tsx` — 10 testes passaram.
- Gates automáticos, executados após a correção final: `npm run typecheck`, `npm run lint`, `npm run test` e `npm run build` — todos APROVADOS, com evidências registradas no Mentor em 07/10/2026.
- Verificação do Mentor: `node mentor.mjs verificar` — APROVADO.
- Integridade do diff: `git diff --check` — sem erros.
- Revisão leve: 3 arquivos de código examinados; zero achados bloqueantes. Uma recomendação não bloqueante sobre instrumentar o fallback desconhecido foi registrada para a migração de logs da TASK-RNF-001.

### Armadilhas e limites observados

Os manifestos atuais guardam `roadGraphFingerprint`, não um campo explícito de motor. O histórico reconhece apenas os formatos que o laboratório persiste hoje e mantém fallback neutro para formatos desconhecidos, evitando atribuição falsa. A TASK-RNF-001 já prevê a instrumentação estruturada dos fluxos do laboratório; a revisão recomenda incluir esse fallback quando a migração de logs ocorrer, sem emitir logs repetidos em cada renderização.

A ordenação atua sobre a lista completa de rodadas já carregada no navegador, com custo O(n log n); não há chamada de rede nem mudança na persistência. O modal já renderiza todos os registros e permanece sem paginação, portanto um histórico muito grande pode aumentar o trabalho de renderização. Isso não foi observado com os nove registros da validação e fica anotado como limite fora do escopo desta tarefa.

Nenhuma alteração foi feita em cálculos, seleção de rotas, sequência de paradas, manifestos, IndexedDB ou importação/exportação. A tarefa permanece aberta até a autorização do Portão 2; não houve commit nem push.

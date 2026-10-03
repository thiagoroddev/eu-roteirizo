# TASK-TEST-007 · Testes da LaboratoryPage aguardam o salvamento assincrono do romaneio editado ou criado antes de conferir a tela (falham no Ubuntu com Node 26)

## Problema

Tres testes de `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` (TASK-BG-034 e
TASK-RF-082) clicam em "Salvar" e conferem a tela na linha seguinte. O salvamento passa por
`await saveScenario(...)` (IndexedDB, `fake-indexeddb` nos testes), que termina numa tarefa posterior do
event loop; `act(async () => fireEvent.click(...))` nao espera por ela. Quando a maquina esta folgada, o
salvamento termina a tempo; sob carga, a asercao chega antes e o teste falha. Encontrado na TASK-BG-035,
que ficou bloqueada no gate de testes por isso.

## Plano tecnico

- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx`: depois do clique em salvar,
  as asercoes do estado final passam a esperar por ele, sem mudar o que conferem:
  - editor fechado: `await waitFor(() => expect(queryByText("Edição do Romaneio no Mapa")).toBeNull())`;
  - criador fechado: idem para "Criação de Romaneio no Mapa";
  - botao de exportar: `await screen.findByRole("button", { name: /Exportar Planilha (.xlsx)/ })` nos dois
    testes que o procuram depois de salvar.
- Nenhum codigo de produto muda.

## Decisoes tomadas

- **Prova por mutacao em vez de confiar no vermelho do gate.** O `task gate --esperando-vermelho` rodou
  num momento de maquina folgada: as 3 passaram e o vermelho registrado veio do teste do `verificar`
  (marcadores PREENCHER desta narrativa recem-criada), nao das 3. Em 4 rodadas isoladas seguidas tambem
  passaram. Para ver o defeito de forma deterministica: atraso temporario de 50 ms no inicio de
  `saveScenario` (`browser/storage.ts`) fez exatamente as 3 falharem com as asercoes antigas (3 failed,
  29 passed) e passarem com as novas (32 passed). A mutacao foi desfeita (`git checkout` do arquivo) e
  nao entra no commit.
- Esperar o estado final da tela, nao o mock do IndexedDB: o teste continua conferindo o que o usuario ve.

## O que nao foi feito, e por que

- Os handlers de salvar da pagina continuam sem estado de "salvando"; se o IndexedDB demorar no aparelho,
  a tela so muda no fim. E comportamento do produto, fora de uma tarefa de teste.

## Testes de descoberta

Nenhuma.

## Aprendizados

- As 3 falharam em 3 de 3 rodadas enquanto outra sessao montava o Valhalla na mesma maquina (CPU ocupada)
  e passaram em 5 de 5 depois. Teste que depende de "terminar a tempo" passa na maquina de quem escreveu
  e falha na proxima; a mutacao de atraso e o jeito barato de provar.

## Roteiro Sugerido de Validacao Manual (Usuario)

Nao se aplica: so muda arquivo de teste; nenhuma tela ou regra do produto mudou.

## Desfecho e Validacao Real

Asercoes antigas falham sob atraso de 50 ms no salvamento e as novas passam com e sem o atraso. Validacao
manual dispensada (mudanca restrita a teste). Gates registrados no `.json` da tarefa.

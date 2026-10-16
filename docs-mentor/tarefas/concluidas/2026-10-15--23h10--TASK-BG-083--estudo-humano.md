# TASK-BG-083 · Laboratório: o botão Cancelar Execução quebra com DataCloneError e não para a rodada; RunControls.tsx passa onCancel direto ao onClick, o evento do clique vira o reason de cancelRun (browser/hooks/useLabRunner.ts) e não pode ser enviado ao worker

<!-- mentor:plano:inicio -->
## Plano técnico (Portão 1)

### Problema e causa

No laboratório, clicar em **Cancelar Execução** durante uma rodada registra
`DataCloneError: PointerEvent object could not be cloned` e a rodada continua (visto pelo Codex na
TASK-BG-081; registro em `docs-mentor/rascunhos/planejamentos/2026-10-15--registro-task-bg-081/README.md`).

1. `browser/components/RunControls.tsx` liga o botão com `onClick={onCancel}`, e `LaboratoryPage.tsx` passa
   `labRunner.cancelRun` como `onCancel`.
2. O React chama o manipulador com o evento do clique. `cancelRun(reason = "Cancelado pelo usuário")` recebe o
   evento, que não é `undefined`, então o padrão não se aplica e o motivo vira o evento.
3. `worker.postMessage` precisa clonar o pedido (*structured clone*) e lança `DataCloneError` de forma
   síncrona. A exceção sai antes do `setTimeout` da barreira 2 (encerramento forçado depois de 250 ms), então
   nem o plano B roda.

### Mudança

| Arquivo | Muda |
|---|---|
| `__utilidades-back-office__/routing-lab/browser/components/RunControls.tsx` | `onClick={() => onCancel()}`: o botão nunca repassa o evento |
| `__utilidades-back-office__/routing-lab/browser/hooks/useLabRunner.ts` | `cancelRun` usa o motivo só se for texto não vazio (senão, o padrão) e envolve o `postMessage` em `try/catch`: a falha vai para o console e a barreira 2 é armada do mesmo jeito |
| `__utilidades-back-office__/routing-lab/browser/components/RunControls.test.tsx` | clicar em Cancelar chama `onCancel` sem argumentos |
| `__utilidades-back-office__/routing-lab/browser/hooks/useLabRunner.test.ts` | motivo não textual vira o padrão; `postMessage` que lança ainda termina o worker depois de 250 ms |

### Critérios de aceite

1. Clicar em Cancelar chama `onCancel` sem repassar o evento.
2. `cancelRun` com motivo que não é texto envia ao worker o motivo padrão, em texto.
3. Se o envio do `CANCEL_RUN` falhar, o encerramento forçado acontece e a rodada termina como cancelada.
4. Validação manual: cancelar uma rodada em andamento no laboratório a interrompe, sem erro no console.

### Proporcionalidade e riscos

Pediram corrigir o cancelamento; a correção fica no botão (causa) e na fronteira do hook (defesa), dois
arquivos de código e seus testes, sem artefato nem dependência nova. Risco: outro chamador que passe motivo
não textual passa a usar o padrão; nenhum dos atuais depende disso.

### Validação

Testes que falham antes da correção nos dois lados; gates tipos, lint, testes e build; validação manual no
navegador (é tela).
<!-- mentor:plano:fim -->

## Decisoes tomadas

- **Correção na causa e defesa na fronteira:** o botão chama `onCancel()` sem argumentos, e o `cancelRun` aceita só texto como motivo. Os dois juntos: o primeiro resolve o caso visto; o segundo impede que outro chamador repita o erro, porque o motivo atravessa o `postMessage`.
- **A falha no envio não mantém a rodada viva:** o `postMessage` do `CANCEL_RUN` fica num `try/catch`; o erro vai para o console e a barreira 2 (encerramento forçado depois de 250 ms) é armada do mesmo jeito.
- **Assinatura pública mantida:** `cancelRun(reason?: string)` continua igual para quem chama.

## O que nao foi feito, e por que

- Nenhuma mudança no worker nem no runner: o lado deles já trata o `CANCEL_RUN` corretamente; o defeito era só na ponta do botão e do hook.

## Testes de descoberta

- O teste do hook usa `structuredClone` dentro do worker simulado, como o navegador faz no `postMessage`; sem isso o teste não reproduziria o `DataCloneError`.
- Os outros botões do laboratório ligados direto a uma função (`onRun`, `onSave`, `onClearAll`, `onDeselectAll`, `onClose` e os cancelamentos de cenário) recebem funções sem parâmetro, então não repetem o defeito. Nenhum teste novo foi preciso para eles.

## Aprendizados

- Ligar `onClick` direto a uma função com parâmetro opcional é armadilha: o React passa o evento, o valor padrão não se aplica. Em fronteira com worker, o evento ainda quebra o clone.
- **Para a TASK-BG-084:** o laboratório já tem um botão **"Baixar Malha OSM"** (`RunControls.tsx`, `onDownloadRoadGraph`), mas ele tenta baixar de novo da Overpass quando a rodada cai no modo sintético; não salva arquivo. O botão novo de exportar a malha precisa de outro nome (por exemplo, "Salvar malha em arquivo") para não confundir.

## Roteiro Sugerido de Validacao Manual (Usuario)
Depois da execução, com o laboratório aberto a partir do worktree da tarefa:

1. Carregue um romaneio com malha OSM e selecione o motor A* por tempo e várias receitas, para a rodada demorar.
2. Clique em **Executar** e, durante a execução, em **Cancelar Execução**.
3. Confira: a rodada para e aparece como cancelada; as tentativas já concluídas continuam na tabela; o console do navegador não mostra `DataCloneError`.
4. Rode de novo e deixe terminar: o botão Cancelar não interfere numa rodada normal.

## Desfecho e Validacao Real
**Gates** (por `task gate`, código final): tipos ✓, lint ✓, testes ✓ (vermelho registrado antes da correção, com os 3 testes novos falhando; verde depois), build ✓. Revisão de task registrada sem achados.

**Validação manual: dispensada pelo operador.** O operador subiu o laboratório do worktree (porta 5183), mas a malha não carregou: a Overpass está sobrecarregada desde 15/10 (502 "fila cheia" no servidor oficial, 500 nos espelhos e no proxy do Cloudflare, que consulta de outro IP). Sem malha, a rodada não dura o bastante para clicar em Cancelar. A prova fica nos testes automáticos: o worker simulado usa `structuredClone`, como o navegador no `postMessage`, e o teste lançava `DataCloneError` antes da correção.

**Armadilha de ambiente:** a dependência da Overpass impede validar qualquer coisa que precise de malha enquanto ela estiver fora. Isso reforça a TASK-BG-084 (cache por área, salvar e **carregar a malha de arquivo**).

```json mentor:memoria
{
  "resultado": "Cancelar Execução no laboratório deixa de quebrar com DataCloneError: o botão não repassa o evento, o hook aceita só texto como motivo e o encerramento forçado roda mesmo se o envio ao worker falhar.",
  "aprendizados": [
    "onClick ligado direto a uma função com parâmetro opcional recebe o evento do React e anula o valor padrão.",
    "Teste de fronteira com worker precisa de structuredClone no mock para reproduzir o erro do navegador.",
    "Sem malha OSM o laboratório não valida nada que dependa de rodada longa; a Overpass é ponto único de falha."
  ],
  "limites_conhecidos": [
    "Validação manual no navegador dispensada por indisponibilidade da Overpass."
  ]
}
```

# TASK-TEST-012 · Testes de premissas salvas do laboratorio (storage.test.ts, BG-087) dependem do localStorage global: no CI ele existe sem removeItem e os dois testes falham; instalar sempre o armazenamento falso e restaurar o original

<!-- mentor:plano:inicio -->

## Plano (16/10/26, aprovado pelo mantenedor: "sim" para criar e executar)

A esteira voltou vermelha por causa de um teste que eu escrevi na BG-087. No CI, os dois testes novos de `storage.test.ts` falham com `globalThis.localStorage.removeItem is not a function`.

**Causa:** o teste só instala o armazenamento falso quando não existe um `localStorage` global. Na minha máquina ele não existe, então o falso entra e o teste passa. No Node do CI existe um `localStorage` global incompleto, sem `removeItem`, e o teste tenta usá-lo. O código da tarefa está certo; o defeito é só no teste.

**Correção:** o teste passa a instalar sempre o armazenamento falso e a restaurar o original no fim, sem depender do ambiente. São poucas linhas, só no arquivo de teste.

Detalhe da execução: `vi.stubGlobal("localStorage", stub)` no `beforeEach` e `vi.unstubAllGlobals()` no `afterEach`, no describe das premissas salvas. Validação: o arquivo com Node 25.9.0 (o do CI) e 26.10.0, `task gates` e a esteira depois do envio.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- `vi.stubGlobal`/`vi.unstubAllGlobals` do Vitest em vez de `Object.defineProperty` condicional: o teste não depende mais de o runtime ter ou não `localStorage`, e o global volta ao original depois.

## O que nao foi feito, e por que
- Nada: o código de `storage.ts` estava certo.

## Testes de descoberta
- Node 25 expõe `localStorage` global como objeto sem métodos quando falta `--localstorage-file`; o Node 26 não expõe nenhum. Reproduzido localmente com o Node 25.9.0.

## Aprendizados
- O CI usa Node 25 e a máquina do mantenedor o 26: teste que toca global do runtime deve rodar nos dois (há um Node 25.9.0 no nvm).

## Roteiro Sugerido de Validacao Manual (Usuario)
Nada a testar no app: mudança só em teste.

## Desfecho e Validacao Real
Sem validação manual: mudança só em teste.

- Reprodução: com o Node 25.9.0, os dois testes falharam com o mesmo erro do CI; com o Node 26.10.0 passavam.
- Depois da correção: `storage.test.ts` com 9 de 9 nos dois Node; lint limpo.
- Gates (`task gates` com o Node 25.9.0, o do CI, e `ROUTING_LAB_PYTHON`): tipos, lint, testes e build aprovados.

**Armadilha de ambiente:** o CI usa Node 25 e a máquina local o 26; o global `localStorage` muda de forma entre eles.

```json mentor:memoria
{
  "resultado": "Testes de premissas salvas do laboratorio instalam sempre o armazenamento falso com vi.stubGlobal e restauram o global; passam no Node 25 do CI e no 26 local.",
  "aprendizados": [
    "Node 25 expoe localStorage global sem metodos (falta --localstorage-file); Node 26 nao expoe nenhum. O CI usa 25.",
    "Teste que depende de global do runtime: vi.stubGlobal sempre, nunca instalar so quando falta."
  ],
  "limites_conhecidos": []
}
```

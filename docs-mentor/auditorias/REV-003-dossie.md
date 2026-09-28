# REV-003 · revisão incremental

Estado: preparada · tarefa: TASK-BG-029 · unidade: CHG-940f561fd4aa
Base: 62623dac244522481816d6bdf7ef9daea89ca147 · árvore imutável: 0ab0dfccc2e1b93e2afc959aba1abc3861e58306 · candidato HEAD: 62623dac244522481816d6bdf7ef9daea89ca147
Commits únicos: 0 · arquivos: 10 · partes: 3

**Inventário**

| Arquivo | Estado | SHA-256 capturado | Situação |
| --- | --- | --- | --- |
| `__utilidades-back-office__/routing-lab/browser/importExport.test.ts` | modificado | 3f5d60fe3a2397edd2d92dbe27c477487f1a447cf56d9d0cdcbb1d7019a28563 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts` | modificado | e15be25c4965addd1b8ebb5a0036e5d8cf72343c3e100d6d3ebe1e186de42f84 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts` | modificado | 9658a7c58ef85b6fe0fcda8d69b4757f02fc85e3adfdc10bdefe1e853f7089e9 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/storage.test.ts` | modificado | 9f720b8302952d6ecc18bf600bd06b166d83614fea73f159fe104412b95a9c53 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/runner.test.ts` | modificado | c33e3eb51cb78b91ea89565b9b7769f40b94125dc0653c0bea86302fb6dd9b39 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/runner.ts` | modificado | cbb0856c2f85780f1fb64e74e718eecc06196a46062c029aaa6a0685bb3f471c | delta isolado |
| `__utilidades-back-office__/routing-lab/core/scenario.test.ts` | modificado | 4a2261060afe7ad72de11e0cdab5f44677ca46ffce43cc7bae422a9775721dcb | delta isolado |
| `__utilidades-back-office__/routing-lab/core/scenario.ts` | modificado | 5f84023703af202f50485ddbaaea60e525f7f28d51705a3539216f19ce57c7e9 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/types.ts` | modificado | aba69c1027da70b1885359a700b42f6065e86683435ecd89e497a25eceb7fe5e | delta isolado |
| `docs-mentor/requisitos/implementados.md` | modificado | 0d4dfc25abe8064727d05e86d48644d553a42f96b340f98b0e474fffc1a7dcd4 | delta isolado |

**Regras selecionadas**

- persistência e migração: O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas?
- corretude e cálculos: Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz?
- interface e uso: O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos?

**Partes**

- `REV-003-parte-01.md` · 16539 caracteres · __utilidades-back-office__/routing-lab/browser/importExport.test.ts, __utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts
- `REV-003-parte-02.md` · 29000 caracteres · __utilidades-back-office__/routing-lab/browser/scenarioImport.ts, __utilidades-back-office__/routing-lab/browser/storage.test.ts, __utilidades-back-office__/routing-lab/core/runner.test.ts, __utilidades-back-office__/routing-lab/core/runner.ts
- `REV-003-parte-03.md` · 9033 caracteres · __utilidades-back-office__/routing-lab/core/scenario.test.ts, __utilidades-back-office__/routing-lab/core/scenario.ts, __utilidades-back-office__/routing-lab/core/types.ts

Leia a primeira parte. Abra as demais conforme necessário e marque cada uma como lida; cobertura parcial não aprova a unidade.

# REV-001 · revisão incremental

Estado: preparada · tarefa: TASK-BG-029 · unidade: CHG-679c682952ac
Base: 62623dac244522481816d6bdf7ef9daea89ca147 · árvore imutável: 0f91774df1d24ffd49544808e200bd10a535e58d · candidato HEAD: 62623dac244522481816d6bdf7ef9daea89ca147
Commits únicos: 0 · arquivos: 9 · partes: 3

**Inventário**

| Arquivo | Estado | SHA-256 capturado | Situação |
| --- | --- | --- | --- |
| `__utilidades-back-office__/routing-lab/browser/importExport.test.ts` | modificado | d52c4cfdc5928ed4384eb42b407edff302e0da288aa670c5ab2fb9019808e611 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts` | modificado | e15be25c4965addd1b8ebb5a0036e5d8cf72343c3e100d6d3ebe1e186de42f84 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts` | modificado | 3f3b4ffee89e478ba95787cd19ac4f9c0618daafed2f8ebfd83def16cccbffae | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/storage.test.ts` | modificado | 9f720b8302952d6ecc18bf600bd06b166d83614fea73f159fe104412b95a9c53 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/runner.test.ts` | modificado | c33e3eb51cb78b91ea89565b9b7769f40b94125dc0653c0bea86302fb6dd9b39 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/runner.ts` | modificado | cbb0856c2f85780f1fb64e74e718eecc06196a46062c029aaa6a0685bb3f471c | delta isolado |
| `__utilidades-back-office__/routing-lab/core/scenario.test.ts` | modificado | 4a2261060afe7ad72de11e0cdab5f44677ca46ffce43cc7bae422a9775721dcb | delta isolado |
| `__utilidades-back-office__/routing-lab/core/scenario.ts` | modificado | 5f84023703af202f50485ddbaaea60e525f7f28d51705a3539216f19ce57c7e9 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/types.ts` | modificado | aba69c1027da70b1885359a700b42f6065e86683435ecd89e497a25eceb7fe5e | delta isolado |

**Regras selecionadas**

- persistência e migração: O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas?
- corretude e cálculos: Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz?
- interface e uso: O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos?

**Partes**

- `REV-001-parte-01.md` · 14075 caracteres · __utilidades-back-office__/routing-lab/browser/importExport.test.ts, __utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts
- `REV-001-parte-02.md` · 25801 caracteres · __utilidades-back-office__/routing-lab/browser/scenarioImport.ts, __utilidades-back-office__/routing-lab/browser/storage.test.ts, __utilidades-back-office__/routing-lab/core/runner.test.ts
- `REV-001-parte-03.md` · 11918 caracteres · __utilidades-back-office__/routing-lab/core/runner.ts, __utilidades-back-office__/routing-lab/core/scenario.test.ts, __utilidades-back-office__/routing-lab/core/scenario.ts, __utilidades-back-office__/routing-lab/core/types.ts

Leia a primeira parte. Abra as demais conforme necessário e marque cada uma como lida; cobertura parcial não aprova a unidade.

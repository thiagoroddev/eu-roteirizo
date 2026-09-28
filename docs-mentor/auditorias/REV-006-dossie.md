# REV-006 · revisão incremental

Estado: preparada · tarefa: TASK-BG-030 · unidade: CHG-dcf62aa97136
Base: 5ca2b3aa0add3d0f2856b9d7a71df05119e993a3 · árvore imutável: b7162b0ea75c587454a16cf9ace01065f9211d87 · candidato HEAD: 5ca2b3aa0add3d0f2856b9d7a71df05119e993a3
Commits únicos: 0 · arquivos: 13 · partes: 6

**Inventário**

| Arquivo | Estado | SHA-256 capturado | Situação |
| --- | --- | --- | --- |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` | modificado | d6722df7686a80835661c9962d7679c57bda0a8039c4e54e38740db7f0a0379e | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | modificado | f9b684184a064028517730771c7f67db9c2337c0bdbea679200836c56efd535a | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx` | modificado | a09b3a9eebefbce4bf201f0b63c1ac94fa093d4c22b960acc328231f89acb3a2 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx` | modificado | aa40da921636c601f4835838f984985cc26a740e47913582a805b26b1a552cda | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` | modificado | 06be0ccec7d25771a20fe07ae92e1bdf7d33512f4a1c98535b7f848f6cad2582 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` | modificado | 63e5e9526938b17d98cbbc65c48a074b82bf6cdb848cea0b83ef851ae5af9f89 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts` | adicionado | 7028accd660b587330def64ac370f1f717e25f8095abb55d5e2c7aa4f8369e5b | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/referencePresentation.ts` | adicionado | 35da9f3ebc386b5171071dda8c5ba2222e6b45c4164a4c2fc57ff5518cba100f | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts` | modificado | 0d13876970d74a463fe15b95ee335917d70814df5e60af60f6dd712bf8e0660e | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts` | modificado | f068ba4041a2fc56d78483b5bb2fe45bc6ccf29a4e5c9b55fee0ad7adcc960ea | delta isolado |
| `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` | modificado | f944b5dfb10ef48cfcee3f997fd49c88f386041308b134a3e75fd767cf82f427 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/exportReport.ts` | modificado | e11ae59a1a8bce43277bac443316b2dbccaedeac473c4b8b10743be779e65f0a | delta isolado |
| `__utilidades-back-office__/routing-lab/core/types.ts` | modificado | 65acf2273b92dbed13017f8afd99680d0ce84bc1889c669d84ec7fa256f0c668 | delta isolado |

**Regras selecionadas**

- persistência e migração: O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas?
- corretude e cálculos: Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz?
- interface e uso: O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos?
- integridade das salvaguardas: A mudança mantém a regra e a evidência verificável ou abre um caminho de bypass?
- segurança e privacidade: Há segredo ou dado pessoal exposto, ou permissão além do necessário?

**Partes**

- `REV-006-parte-01.md` · 16143 caracteres · __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx
- `REV-006-parte-02.md` · 28758 caracteres · __utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx, __utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx, __utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx
- `REV-006-parte-03.md` · 15323 caracteres · __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx
- `REV-006-parte-04.md` · 29691 caracteres · __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx
- `REV-006-parte-05.md` · 26841 caracteres · __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx, __utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts, __utilidades-back-office__/routing-lab/browser/referencePresentation.ts
- `REV-006-parte-06.md` · 16977 caracteres · __utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts, __utilidades-back-office__/routing-lab/browser/scenarioImport.ts, __utilidades-back-office__/routing-lab/core/exportReport.test.ts, __utilidades-back-office__/routing-lab/core/exportReport.ts, __utilidades-back-office__/routing-lab/core/types.ts

Leia a primeira parte. Abra as demais conforme necessário e marque cada uma como lida; cobertura parcial não aprova a unidade.

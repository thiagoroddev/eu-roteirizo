# REV-005 · revisão incremental

Estado: preparada · tarefa: TASK-BG-030 · unidade: CHG-4aed08fac43c
Base: 5ca2b3aa0add3d0f2856b9d7a71df05119e993a3 · árvore imutável: 27cf32ca53a558ab5c69cb76b0aff11b7dd7d58e · candidato HEAD: 5ca2b3aa0add3d0f2856b9d7a71df05119e993a3
Commits únicos: 0 · arquivos: 10 · partes: 6

**Inventário**

| Arquivo | Estado | SHA-256 capturado | Situação |
| --- | --- | --- | --- |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` | modificado | d6722df7686a80835661c9962d7679c57bda0a8039c4e54e38740db7f0a0379e | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | modificado | 2d9cd36daef29604a132bfdeea10b24e26a441a727304f8ff64abe09140a9851 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx` | modificado | a09b3a9eebefbce4bf201f0b63c1ac94fa093d4c22b960acc328231f89acb3a2 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx` | modificado | aa40da921636c601f4835838f984985cc26a740e47913582a805b26b1a552cda | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` | modificado | ab4170b299104f0f988f0bdd7e5c5e63a47fcfaeffdc8e90fd7ac1c2bce830a4 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` | modificado | 63e5e9526938b17d98cbbc65c48a074b82bf6cdb848cea0b83ef851ae5af9f89 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts` | adicionado | 5a912c5cf68d9815bc327336a51ca8817d915b5e31c4feeb35ad0d81d3008877 | delta isolado |
| `__utilidades-back-office__/routing-lab/browser/referencePresentation.ts` | adicionado | 01a0d153e9e7282040abc592be396ab71a9d71b368091769f6e0fb921525f627 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` | modificado | f944b5dfb10ef48cfcee3f997fd49c88f386041308b134a3e75fd767cf82f427 | delta isolado |
| `__utilidades-back-office__/routing-lab/core/exportReport.ts` | modificado | e11ae59a1a8bce43277bac443316b2dbccaedeac473c4b8b10743be779e65f0a | delta isolado |

**Regras selecionadas**

- persistência e migração: O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas?
- corretude e cálculos: Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz?
- interface e uso: O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos?
- integridade das salvaguardas: A mudança mantém a regra e a evidência verificável ou abre um caminho de bypass?
- segurança e privacidade: Há segredo ou dado pessoal exposto, ou permissão além do necessário?

**Partes**

- `REV-005-parte-01.md` · 15995 caracteres · __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx
- `REV-005-parte-02.md` · 28191 caracteres · __utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx, __utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx, __utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx
- `REV-005-parte-03.md` · 13926 caracteres · __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx
- `REV-005-parte-04.md` · 29543 caracteres · __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx
- `REV-005-parte-05.md` · 27710 caracteres · __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx, __utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts, __utilidades-back-office__/routing-lab/browser/referencePresentation.ts, __utilidades-back-office__/routing-lab/core/exportReport.test.ts
- `REV-005-parte-06.md` · 7503 caracteres · __utilidades-back-office__/routing-lab/core/exportReport.ts

Leia a primeira parte. Abra as demais conforme necessário e marque cada uma como lida; cobertura parcial não aprova a unidade.

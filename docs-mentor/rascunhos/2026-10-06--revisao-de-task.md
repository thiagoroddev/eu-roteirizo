# Revisão de task: checagem leve de convenções sobre o código da tarefa

> Rascunho (06/10/26), pedido do mantenedor. Vira a tarefa de reserva registrada junto com este arquivo.

## Problema

Hoje há dois níveis de revisão, e nenhum serve para toda tarefa:

- **Auditoria pelo guia** (`auditar`, lote legado): pesada, olha muito além da tarefa. O mantenedor ignora porque
  demora.
- **REV** (`auditar preparar --tarefa`): já olha só o diff da tarefa, mas monta um dossiê, carrega um capítulo do guia
  por área tocada e exige parecer formal com partes. É cara para rodar em toda tarefa.

No meio, nada confere se **as convenções do projeto** foram seguidas no código que a tarefa criou ou alterou. Elas
vivem em prosa: `contexto.json → convencoes`, ADR-001 (código em inglês, texto de UI via `UI_LABELS`), ADR-004
(shadcn/ui como biblioteca padrão), e a regra do mentor v0.16 de reutilizar componentes em vez de criar. O efeito
medido: o rascunho `2026-10-06--multirao-de-ui.md` lista dezenas de desvios de UI que entraram tarefa a tarefa, sem
ninguém ver.

## O que a revisão de task é

Uma checagem **rápida, só do código criado e alterado pela tarefa** (diff de `commit_base` até a árvore atual),
**sem olhar documentação**, antes do Portão 2. Duas camadas:

1. **Mecânica** (sem IA, segundos): regras declaradas pelo projeto, aplicadas **só às linhas adicionadas**, para o
   legado não travar a tarefa. Candidatas, todas tiradas de decisões já registradas:
   - `<button>`, `<input>`, `<dialog>` nativos fora de `src/components/ui/` (ADR-004);
   - cor solta (`#hex`, `bg-red-500`) em vez de token semântico (ADR-006);
   - texto de interface literal em JSX em vez de `UI_LABELS` (ADR-001);
   - `any`, `@ts-ignore`, `@ts-expect-error` sem motivo;
   - `console.log` fora de bloco `import.meta.env.DEV`.
2. **Checklist curto para a IA** (só o que regra não pega), respondido sobre o diff, sem guia: "existe componente em
   `src/components/ui/` ou de domínio que já faz isso?"; "o nome segue o padrão vizinho?"; "estado de erro/vazio
   tratado?". A lista de componentes existentes vai junto, gerada, para a pergunta de reuso ter base.

Saída: lista de violações por arquivo e linha, mais o checklist respondido, gravada na tarefa como evidência (como
um gate). Violação aceita precisa de motivo escrito; sem motivo, o `finalizar` avisa (perfil protótipo) ou barra
(perfil estrito).

## Práticas profissionais a comparar

| Prática | Pegaria o caso? | Custo |
| :-- | :-- | :-- |
| **Regras de ESLint do próprio projeto** (`no-restricted-syntax` para JSX nativo, `react/jsx-no-literals` ou `eslint-plugin-i18next`, `no-restricted-imports`) | Sim para a camada mecânica, e já roda no gate `lint` | Ligar para o código todo reprova o legado de uma vez |
| **Catraca/baseline** (*ratcheting*: Betterer, ou baseline de ESLint) | Sim: congela o legado e barra só violação nova | Dependência de dev nova ou arquivo de baseline versionado |
| **Lint só sobre arquivos alterados** (`lint-staged`, `reviewdog` em PR) | Parcial: olha o arquivo inteiro, não só as linhas novas | Pouco; mas o legado do arquivo tocado aparece junto |
| **Danger.js** (regras de convenção sobre o diff do PR) | Sim, mas o fluxo daqui é sem PR | Feito para PR; não encaixa no merge local |
| **Revisão por IA com checklist sobre o diff** | Sim para reuso e nome, que regra não pega | Tokens; precisa ser curta para não virar a REV |

**Direção recomendada para o planejamento:** as regras mecânicas viram **regras de ESLint do projeto** (ferramenta
consolidada, gate que já existe), com **catraca** para o legado. O comando do mentor (`task revisar <ID>`) roda o
ESLint só sobre as linhas adicionadas pela tarefa, junta o checklist curto da IA e grava a evidência. Assim nada de
regra nova é inventado dentro do mentor, e o `lint` do projeto passa a impedir a mesma classe de desvio.

## Onde vive

Duas partes, duas casas:

- **Regras de convenção (ESLint)**: tarefa do projeto. Começa pelas de UI do multirão.
- **`task revisar` no mentor**: melhoria do pacote. Pela regra local, corrigida aqui em `.mentor/` e registrada em
  `docs-mentor/melhorias-do-pacote.md`; depois levada ao mentor-agent.

## Em aberto

- Barrar ou só avisar no fechamento, por perfil.
- Se a camada da IA roda sempre ou só quando a tarefa toca UI.
- Relação com o multirão de UI: o inventário de componentes do multirão é o insumo da pergunta de reuso.

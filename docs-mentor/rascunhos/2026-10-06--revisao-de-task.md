# Revisão de task: convenções e revisão de código sobre o que a tarefa criou e alterou

> Rascunho (06/10/26), pedido do mantenedor. Vira a tarefa de reserva registrada junto com este arquivo.
> Em 06/10/26 a CHORE-047 virou epico das melhorias do mentor; o comando `task revisar` e a fatia TASK-CHORE-050. As
> regras de ESLint de convencao ("Onde vive", primeira parte) ficam fora do epico, com o produto (multirao de UI).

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
2. **Revisão de código pela IA sobre o diff** (o que lint não pega). Lê o código criado e alterado pela tarefa e o
   contexto imediato (os arquivos tocados e quem chama o que mudou), **sem guia e sem documentação**, e responde a
   um roteiro fixo:
   - **Reuso:** existe componente, função ou tipo que já faz isso? (vai junto a lista gerada de `src/components/ui/`,
     componentes de domínio e utilitários exportados);
   - **SOLID e coesão:** responsabilidade única por função e módulo; dependência de abstração onde há troca real
     (motor de rotas, armazenamento); extensão sem editar o que já funciona;
   - **Padrões de projeto:** algum padrão consolidado resolveria um problema **presente no diff** (ex.: o mesmo
     `switch` por tipo em três lugares pede Strategy ou tabela; construção em muitos passos pede Builder;
     conversão entre formatos pede Adapter);
   - **Acoplamento e duplicação:** lógica repetida, conhecimento de um módulo vazando para outro, efeito colateral
     escondido;
   - **Legibilidade e testabilidade:** nomes, tamanho de função, ramos, o que fica difícil de testar;
   - **Erros e bordas:** o que acontece com vazio, falha e entrada inesperada.

   - **Requisitos não funcionais declarados pelo projeto:** a revisão confere os RNF vigentes porque **o projeto
     pede**, não porque quem revisa acha bom. Começa pela **RNF-21** (logs estruturados com pino): código novo com
     I/O, `catch`, migração ou fallback registra evento no nível certo, pela categoria do módulo, sem dado pessoal
     (RNF-20). A lista de RNF a conferir sai de `docs-mentor/requisitos/requisitos.json`, não do roteiro fixo: RNF
     novo entra na revisão sem mudar a ferramenta.

   **Contra o excesso:** a mesma revisão também aponta **abstração prematura** (padrão aplicado sem o problema
   existir, YAGNI). Todo achado diz o problema concreto que causa no código **desta tarefa** e o custo de corrigir;
   "poderia usar o padrão X" sem um problema nomeado não conta como achado.

   **Saída limitada:** no máximo os 5 achados mais relevantes, cada um com nível (`bloqueia`, `recomendacao` ou
   `observacao`, os níveis que o mentor já usa), arquivo e linha, problema e sugestão. Destino de cada um: corrigir
   na tarefa, virar dívida técnica ou tarefa, ou descartar com uma linha.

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
| **Revisão de código por IA sobre o diff** (roteiro fixo: reuso, SOLID, padrões, acoplamento, legibilidade, erros) | Sim para tudo o que regra não pega: desenho, responsabilidade, padrão faltando ou sobrando | Tokens; o limite de 5 achados e o escopo só no diff impedem que vire a REV |
| **Skill `revisao` do mentor e `/code-review` nativo** | Sim, mas trazem as áreas do guia e o parecer formal da REV | A revisão de task pode ser o modo leve da skill `revisao`, reaproveitando o roteiro dela |

**Direção recomendada para o planejamento:** as regras mecânicas viram **regras de ESLint do projeto** (ferramenta
consolidada, gate que já existe), com **catraca** para o legado. O comando do mentor (`task revisar <ID>`) roda o
ESLint só sobre as linhas adicionadas pela tarefa, monta o pacote do diff com o contexto imediato e a lista de
componentes, conduz a revisão de código pelo roteiro (modo leve da skill `revisao`) e grava a evidência. Assim nada de
regra nova é inventado dentro do mentor, e o `lint` do projeto passa a impedir a mesma classe de desvio.

## Onde vive

Duas partes, duas casas:

- **Regras de convenção (ESLint)**: tarefa do projeto. Começa pelas de UI do multirão.
- **`task revisar` no mentor**: melhoria do pacote. Pela regra local, corrigida aqui em `.mentor/` e registrada em
  `docs-mentor/melhorias-do-pacote.md`; depois levada ao mentor-agent.

## Em aberto

- Barrar ou só avisar no fechamento, por perfil.
- Se a revisão de código roda sempre ou só a partir de um tamanho de diff (ex.: tarefa Standard e Strict, não Light).
- Como medir que ela é leve de fato: tempo e tokens por tarefa, comparados com a REV.
- Relação com o multirão de UI: o inventário de componentes do multirão é o insumo da pergunta de reuso.

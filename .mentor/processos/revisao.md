---
carrega_quando: revisar código, ou o humano pedir revisão geral
---

# Processo · Revisão

Revisão julga **a mudança e seus critérios**, nunca quem escreveu. Um parecer sem achados é legítimo quando declara o escopo examinado.

## Quando é obrigatória

Somente tarefa criada após a ativação e cuja política contextual classifique a mudança como exigindo REV, antes do portão 2. Protótipo pessoal dispensa REV rotineira; segurança, autorização, migração e persistência com dado pessoal atual continuam sensíveis. O rótulo Light não altera a avaliação de risco. Tarefas anteriores continuam no legado, sem transição ou revisão retroativa.

Fora da REV, toda tarefa Standard ou Strict passa pela **revisão de task** antes do Portão 2: `node mentor.mjs task revisar <ID>` monta a revisão leve do código que a tarefa criou e alterou (lint só nas linhas novas, habilidades e padrões de stack do que foi tocado, RNF do projeto e o que falta criar), e a skill `revisao` diz como responder no modo leve. Os achados se gravam na tarefa com `task revisar <ID> --registrar <json>`, presos ao código revisado.

Melhoria exclusiva do próprio Mentor, limitada a `.mentor/` e seus registros não normativos em `docs-mentor/`, não entra nessa exigência. O fluxo REV serve para avaliar mudanças do produto; aplicar o mesmo rito ao mecanismo de auditoria cria recursão de processo. Mudança mista com código ou requisito normativo do produto segue a regra normal.

## Dimensões

Corretude (faz o que o critério de aceite diz) · legibilidade (quem mantém daqui a seis meses
entende) · testes (existem, e no nível certo) · segurança e dado pessoal · desempenho com impacto de
usuário · aderência às convenções do projeto, não às preferências do modelo.

### Classificação de dados geoespaciais neste projeto

No `routing-lab`, endereço, rua, número, CEP, coordenada e ID canônico derivado somente do endereço
são dados operacionais de localização. Não os classifique como dado pessoal nem recomende ocultá-los
apenas por serem localizações: a evidência precisa conservar esses valores para reproduzir e analisar
a roteirização. Proteja nomes, telefones, CPF e outros campos ou associações que identifiquem uma
pessoa; um identificador de pacote/rastreio só entra nessa categoria quando puder vincular a entrega
a alguém. Em caso de dúvida, confira os dados efetivamente presentes e o inventário do projeto, sem
inferir quem mora ou trabalha no endereço.

## Áreas e guia

Vale para toda revisão: a pedida em conversa (revisar, review, `/review`, `/code-review`) e a `REV`
do `auditar`. Antes do parecer, identifique as áreas que a mudança toca e carregue o guia de cada uma;
a pergunta da área é o mínimo que o parecer responde. A revisão nativa da ferramenta não substitui
este processo.

<!-- mentor:areas-de-revisao:inicio -->
<!-- Gerado de AREAS_DE_REVISAO (scripts/revisao-incremental.ts) por `node mentor.mjs manifesto`. Nao edite. -->

| Área | Quando se aplica | Pergunta que a revisão responde | Guia a carregar |
|---|---|---|---|
| persistência e migração | IndexedDB, storage, banco, schema, migração, versão do banco | O que acontece com dados já persistidos, upgrade parcial e concorrência entre abas? | `.mentor/guia/06-persistencia.md` |
| corretude e cálculos | código-fonte, algoritmo, cálculo, fórmula, heurística, roteamento | Há um caso de borda, contrato ou requisito cujo resultado o diff contradiz? | `.mentor/guia/07-codigo.md` |
| interface e uso | componente, tela, página, estilo, interação, acessibilidade | O fluxo, estado de erro e interação do usuário continuam compreensíveis e cobertos? | `.mentor/guia/08-interacao.md` |
| integridade das salvaguardas | `.mentor/`, hook, gate, executor, auditoria, revisão | A mudança mantém a regra e a evidência verificável ou abre um caminho de bypass? | `.mentor/guia/04-processo.md` · `.mentor/guia/10-qualidade.md` |
| segurança e privacidade | autenticação, token, segredo, permissão, log, dado pessoal | Há segredo ou dado pessoal exposto, ou permissão além do necessário? | `.mentor/guia/09-seguranca.md` |
| corretude do escopo | nenhuma das áreas acima | O diff atende aos critérios sem introduzir saída observável contraditória? | `.mentor/guia/07-codigo.md` |

A revisão de task (`task revisar`) carrega também a habilidade de cada área tocada, além das que o plano declarou:

| Habilidade | Carregada quando a mudança toca |
|---|---|
| `ui-design` | componente, tela, página ou estilo (`.tsx`, `.jsx`, `.css`, `.html`) |
| `test-design` | teste (`*.test.*`, `*.spec.*`) |
| `data-modeling` | armazenamento, IndexedDB, esquema ou migração |
| `github-ci` | esteira (`.github/workflows/`) |
| `contratos-de-api` | API, handler ou rota de servidor |
| `roteirizacao-geoespacial` | geometria, grafo viário ou construção de rota (src/utils/routing/, serviços e testes correspondentes) |
| `avaliacao-algoritmos-de-rota` | algoritmo, estrutura de grafo ou fixture de avaliação (aStar, graph, routePath, autoRouteAnchors, minHeap) |
| `seguranca-privacidade` | identidade, acesso, permissões, segredos, dados pessoais, retenção, armazenamento ou logs |
| `observabilidade-logs` | logs, telemetria, traces, métricas, monitoramento, diagnósticos, instrumentação, SLI ou SLO |

<!-- mentor:areas-de-revisao:fim -->

## Três níveis de achado

| Nível | Significa | Efeito |
|---|---|---|
| **Bloqueante** | está errado, ou vai quebrar | corrige antes de fechar |
| **Recomendação** | funciona, dá para ficar melhor | vira tarefa ou fica registrado |
| **Observação** | fica anotado, não pede ação | só o registro |

Achado sem nível é ruído: quem lê não sabe se precisa parar.

## Veredito

`APROVADO` · `APROVADO COM RESSALVAS` · `REPROVADO`.

⚠️ **Veredito de revisão não é rótulo de gate.** `APROVADO COM RESSALVAS` julga o código;
`APROVADO com ressalva` julga um comando (`processos/tarefa.md`). As grafias são quase iguais e as
duas existem porque as duas foram medidas em uso. Não troque uma pela outra.

## O auditor: quem escreve não aprova

**Contexto compartilhado propaga viés.** A revisão ocorre em sessão nova. O revisor recebe o dossiê curto, examina critérios, delta final, contratos e evidências indicadas; pode pedir contexto adicional por caminho e pergunta. A sessão é declarada em `sessao_revisora`, sem tratar essa declaração como prova técnica de independência.

```
mentor auditar preparar --tarefa TASK-...   captura a mudança candidata e gera REV-NNN
mentor auditar contexto REV-NNN --arquivo caminho --motivo "pergunta"
mentor auditar registrar REV-NNN           valida parecer, partes e conteúdo ainda atual
mentor auditar resolver REV-NNN-B01 --destino ... --ref "..."
```

O pacote inicial (índice e primeira parte) tem até 30 mil caracteres. Partes excedentes são nomeadas e examinadas sob demanda; aprovação exige que todas as partes necessárias estejam marcadas como lidas. O revisor informa `APROVADO`, `APROVADO COM RESSALVAS` ou `REPROVADO`, com limitações e achados concretos. `APROVADO COM RESSALVAS` mantém a cobertura parcial; mudança corrigida precisa de novo `REV` que referencia o anterior.

O parecer vale para conteúdo, critérios e contratos registrados. Alteração posterior relevante vence a cobertura; `task finalizar` e o pre-push verificam novamente quando REV é exigida. Os gates continuam prova separada, não são executados pelo revisor. `auditar preparar` sem flags só mostra os modos; `--lote-legado` permanece disponível apenas por escolha explícita. Não há checkpoint automático nem migração das tarefas legadas.

**E o auditor não abre tarefa.** O `registrar` recusa achado que já venha com destino. Achado
`bloqueia` sem destino conta como bloqueio no `doctor` até você decidir, no `resolver`, se vira tarefa,
dívida técnica, risco aceito ou descarte com motivo.

## Os limites da auto-revisão

A IA revisando o próprio código **não encontra o que não pensou em fazer**. Ela confere execução, não
concepção. Por isso a auto-revisão nunca substitui revisão humana em: decisão de produto, modelagem
de domínio, escolha de dependência, qualquer coisa que envolva dinheiro, dado pessoal ou
irreversibilidade.

Peça revisão humana explícita quando: o critério de aceite admite mais de uma leitura · a mudança
atravessa módulos que você não leu inteiros · duas tentativas falharam · você não consegue nomear o
que testaria para provar que está errado.

## Revisão geral do projeto

Avalia o projeto que existe hoje na `main`, não uma mudança. Procedimento, lembrete e relatório
`RG-NNN` em `processos/revisao-geral.md`.

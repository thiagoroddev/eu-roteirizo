# TASK-DOC-012 · Escrever os padroes de stack que faltam e sao usados no codigo (React, TypeScript, Leaflet direto (react-leaflet instalado, sem uso localizado), idb/IndexedDB, Vitest + Testing Library) e trocar a dispensa generica das outras ferramentas por motivo concreto, para a revisao de task conferir o padrao do projeto e nao o gosto do modelo

## Plano técnico (Portão 1)

A cópia abaixo preserva integralmente o plano estruturado registrado no JSON da tarefa. O plano foi ajustado com a aprovação do mantenedor para refletir o uso direto de Leaflet e a dependência react-leaflet instalada sem uso localizado. Os cinco padrões foram apresentados e aprovados individualmente conforme o processo de padrões de stack.

<!-- mentor:plano:inicio -->

```json
{
  "esforco": {
    "humano": "G",
    "ia": "G"
  },
  "plano": {
    "versao": 2,
    "muda": [
      "docs-mentor/padroes-de-stack/react.md (novo) — convenções de React observadas e aprovadas: componentes, composição, estado, hooks, efeitos, chaves e UI_LABELS; não transformar memoização em regra universal sem evidência.",
      "docs-mentor/padroes-de-stack/typescript.md (novo) — TypeScript strict, project references, aliases, localização dos tipos, uso observado de interface/type, unknown/any/assertions e nomes em inglês; separar regra da ADR de preferência ainda não aprovada.",
      "docs-mentor/padroes-de-stack/leaflet.md (novo) — Leaflet usado diretamente pela API imperativa (L.map, camadas, marcadores e polylines); marcadores SVG via L.divIcon; CSS e listeners conforme o código e ADR-008. react-leaflet está instalado, mas não há uso localizado no app; registrar isso sem alterar dependências.",
      "docs-mentor/padroes-de-stack/idb.md (novo) — idb/IndexedDB: bancos e DB_VERSION independentes, stores e chaves, transações, abort explícito, recuperação e migração conforme código atual e ADR-011.",
      "docs-mentor/padroes-de-stack/vitest.md (novo) — Vitest + Testing Library: configuração em vite.config.ts, ambiente jsdom e setupTests, localização de testes, fake-indexeddb e mocks reais do Leaflet; registrar exceções de ambiente somente se existirem no código.",
      "docs/contexto-projeto-ai.md — corrigir a nota de react-leaflet que diz “uso pontual”: a dependência está instalada, mas o código atual não tem imports/uso localizado; o mapa principal usa Leaflet direto.",
      "docs-mentor/contexto.json — apontar os cinco padrões às entradas React, TypeScript, Leaflet (react-leaflet instalado, sem uso localizado), idb e Vitest + Testing Library; alinhar versões dessas entradas às faixas declaradas em package.json; substituir a dispensa genérica somente nas entradas restantes que ainda a usam (Vite, React Router, SheetJS xlsx, ESLint + Prettier e vite-plugin-pwa), mantendo as justificativas concretas existentes para Cloudflare Pages/Workers e OpenStreetMap/Overpass.",
      "docs-mentor/tarefas/abertas/TASK-DOC-012.json — registrar este plano revisado e o esforço G/G, incluindo arquivos manuais e saídas geradas.",
      "docs-mentor/tarefas/abertas/TASK-DOC-012.md — preservar integralmente o plano técnico entre os marcadores mentor:plano.",
      "Saídas geradas pelo ciclo do Mentor: docs-mentor/tarefas/backlog.md, docs-mentor/tarefas/reserva.md, docs-mentor/tarefas/concluidas/0-indice.md e os registros de conclusão com nome derivado pelo CLI; não editar manualmente."
    ],
    "criterios_aceite": [
      {
        "texto": "Os cinco padrões (React, TypeScript, Leaflet por API direta; react-leaflet instalado sem uso localizado, idb/IndexedDB e Vitest + Testing Library) seguem processos/padroes-de-stack.md, têm Decidido, Por quê quando a escolha não é óbvia, Não usamos, Exemplo curto e Revisar quando, e respeitam o teto de 3.600 caracteres. Cada afirmação de Decidido é comprovada por código ou ADR aceita; preferência não resolvida é perguntada ao mantenedor com recomendação antes de ser tratada como regra.",
        "teste": "node mentor.mjs verificar para estrutura e integridade; leitura comparativa dos cinco padrões com package.json, configs, código e ADRs; aprovação de conteúdo do mantenedor conforme processos/padroes-de-stack.md."
      },
      {
        "texto": "Os padrões refletem os fatos atuais: React 18 e UI_LABELS; TypeScript strict e project references; Leaflet/react-leaflet com marcadores SVG e limpeza de eventos; persistência idb com versões, chaves e recuperação descritas sem universalizar uma decisão de um único banco; Vitest configurado em jsdom com Testing Library, fake-indexeddb e mocks do Leaflet. Não se prescrevem React.memo, user-event ou ambiente Node como padrão sem evidência de uso.",
        "teste": "Conferência por leitura de src/main.tsx, src/components/RouteMap.tsx, src/services/*Storage.ts, vite.config.ts, src/setupTests.ts e testes correspondentes; sem teste automatizado novo porque a tarefa não muda comportamento."
      },
      {
        "texto": "contexto.json aponta cada ferramenta-alvo ao respectivo arquivo e suas versões correspondem às faixas declaradas em package.json: React/react-dom ^18.2.0; TypeScript ~5.9.3; Leaflet ^1.9.4 e react-leaflet ^4.2.1 (instalado, sem uso localizado no app); idb ^8.0.3; Vitest ^4.1.11, Testing Library ^16.3.0 e jsdom ^27.3.0.",
        "teste": "Comparação direta de docs-mentor/contexto.json com package.json; node mentor.mjs verificar."
      },
      {
        "texto": "As únicas dispensas genéricas restantes — Vite, React Router, SheetJS xlsx, ESLint + Prettier e vite-plugin-pwa — passam a ter motivo concreto ligado à configuração/uso real. Nenhuma entrada conserva “Uso padrao configurado via package.json/vite”; justificativas concretas já existentes para Cloudflare e Overpass permanecem, e Tailwind/python-ortools mantêm seus padrões atuais.",
        "teste": "Busca exata pela frase genérica em docs-mentor/contexto.json e node mentor.mjs verificar."
      },
      {
        "texto": "Não há alteração de código do produto, dependência nova ou padrão novo para ferramenta usada apenas em configuração; toda habilidade e processo reutilizado está identificado e o escopo permanece coeso abaixo de XG.",
        "teste": "Revisão dos caminhos declarados em plano.muda e node mentor.mjs verificar; gates de produto e suíte de testes não se aplicam à documentação isolada."
      }
    ],
    "pedido_original": "criar habidados faltantes pertinentes ao projeto, padrao do projeto, se tem alguma coisa que falta que e usado no projeto e necessario pra manter padrao (06/10/26, Portao 1 da CHORE-047)",
    "solucao_sugerida": "Escrever cinco padrões de stack baseados no código e nas ADRs do projeto; registrar somente convenções observadas ou aprovadas, apontar cada ferramenta ao arquivo correspondente e substituir as dispensas genéricas restantes por motivos específicos.",
    "alternativas_profissionais": [
      {
        "pratica": "Manter apenas referências oficiais das bibliotecas e a configuração em package.json/vite.config.ts, sem padrões locais.",
        "pegaria_o_caso": "Evita documentação a manter, mas deixa task revisar sem uma fonte estável das escolhas do projeto e mantém a dispensa genérica que motivou a tarefa.",
        "custo": "Continua dependendo da interpretação do modelo e não separa convenção local de prática genérica."
      },
      {
        "pratica": "Criar um único documento amplo de front-end para React, TypeScript, Leaflet, IndexedDB e testes.",
        "pegaria_o_caso": "Centraliza a leitura, mas mistura ferramentas com gatilhos e decisões distintos e pode carregar orientação irrelevante em revisões específicas.",
        "custo": "Menos arquivos, porém acoplamento editorial maior e seleção menos precisa pela revisão de task."
      },
      {
        "pratica": "Criar cinco padrões curtos a partir de código/ADRs, mais justificativas concretas para ferramentas sem convenção durável.",
        "pegaria_o_caso": "Atende ao processo local de stack e dá à revisão documentos específicos sem fazer boas práticas genéricas passarem por decisão do projeto.",
        "custo": "Seis arquivos de conteúdo mantidos (cinco padrões e contexto), mais os registros de tarefa; a revisão conjunta das referências mantém as entradas coerentes. Recomendada."
      }
    ],
    "problema_canonico": "Documentação de convenções por tecnologia sustentada por evidência do próprio repositório, distinguindo comportamento observado de decisão aprovada e permitindo carregamento contextual pela revisão de tarefa.",
    "discordancia": {
      "o_que_faria_diferente": "Não copiaria guias genéricos de React, TypeScript, Leaflet, IndexedDB ou testes. Usaria o padrão existente de Tailwind, a configuração e o código como evidência; somente ADRs aceitas ou decisões confirmadas pelo mantenedor viram regra.",
      "o_que_preocupa": "O plano inicial estimava M/M, mas o processo atualizado conta arquivos mantidos: cinco padrões, contexto, JSON e narrativa somam oito arquivos manuais, faixa G. Há escolhas que o código sozinho não confirma, especialmente se interface/type e memoização são convenções deliberadas; devem ser perguntadas com recomendação, sem presumir. A inspeção confirmou que o app usa Leaflet diretamente; react-leaflet está instalado, mas sem imports/uso localizados, apesar da nota antiga “uso pontual”. O plano corrige a documentação e não muda a dependência.",
      "o_que_existe_pronto_80_porcento": "docs-mentor/padroes-de-stack/tailwind.md fornece o formato; node mentor.mjs stack <ferramenta> cria o esqueleto e registra o padrão; package.json, vite.config.ts, src/setupTests.ts, src/types e as ADRs contêm evidência do projeto."
    },
    "impacto": "Somente documentação e catálogo de ferramentas: cinco padrões locais, ponteiros/motivos em docs-mentor/contexto.json e correção da nota desatualizada em docs/contexto-projeto-ai.md. Nenhum código de produto, comportamento, runtime ou dependência muda.",
    "riscos": [
      "Confundir repetição observada com decisão do mantenedor; mitigar citando o arquivo/ADR e perguntando com recomendação quando o código não resolver a intenção.",
      "Versão ou convenção envelhecer; indicar fontes e gatilhos específicos em Revisar quando e conferir as versões contra package.json.",
      "Padrões amplos carregarem contexto irrelevante; manter um arquivo por ferramenta e não criar padrão para ferramentas de configuração já justificadas concretamente.",
      "A revisão no ramo de planejamento parte da main atual, enquanto o fechamento do épico está em outro ramo local; antes da execução, integrar a main atualizada e conferir novamente os fontes e a ADR-012.",
      "A documentação antiga afirma uso pontual de react-leaflet sem evidência no código atual; corrigir a afirmação e manter claro que a dependência continua instalada."
    ],
    "dependencias_novas": [],
    "proporcionalidade": "Pediram padrões das ferramentas usadas que faltam e motivos concretos para as dispensas genéricas. Proponho cinco padrões curtos, a atualização do catálogo e uma correção pontual de contexto que remove uma afirmação contradita pelo código; sete arquivos de conteúdo/documentação, mais JSON e narrativa da tarefa (nove arquivos manuais, G/G). A dependência react-leaflet permanece intacta e registrada apenas como instalada, sem uso localizado. As saídas CLI continuam regeneráveis e não aumentam o esforço.",
    "restricoes_reavaliadas": [
      {
        "restricao": "Não criar padrões para Vite, React Router, SheetJS, ESLint/Prettier ou vite-plugin-pwa; substituir apenas as dispensas genéricas por motivos concretos.",
        "onde_foi_escrita": "Plano aprovado da TASK-DOC-012, critérios de proporcionalidade e entradas ferramentas de docs-mentor/contexto.json.",
        "o_que_elimina_nesta_tarefa": "Elimina documentos novos sem convenção durável demonstrada; mantém justificativas ligadas à configuração e ao uso real.",
        "reconfirmada": true
      },
      {
        "restricao": "Manter as justificativas concretas existentes de Cloudflare Pages/Workers e OpenStreetMap/Overpass.",
        "onde_foi_escrita": "Entradas correspondentes em docs-mentor/contexto.json e decisões de infraestrutura existentes.",
        "o_que_elimina_nesta_tarefa": "Elimina reescrita de justificativas sem evidência nova; não cria padrão adicional para essas integrações.",
        "reconfirmada": true
      },
      {
        "restricao": "Manter Tailwind e python-ortools ligados aos padrões existentes.",
        "onde_foi_escrita": "docs-mentor/contexto.json e docs-mentor/padroes-de-stack/tailwind.md / python-ortools.md.",
        "o_que_elimina_nesta_tarefa": "Elimina duplicação de padrões já existentes.",
        "reconfirmada": true
      },
      {
        "restricao": "Não adicionar teste de comportamento nem dependência; a tarefa não altera runtime.",
        "onde_foi_escrita": "Plano aprovado da TASK-DOC-012, proporcionalidade e critérios de aceite.",
        "o_que_elimina_nesta_tarefa": "Elimina mudança de produto e nova dependência; a validação é documental e de integridade referencial.",
        "reconfirmada": true
      },
      {
        "restricao": "Manter react-leaflet instalado, registrando ausência de uso localizado sem remover ou alterar a dependência.",
        "onde_foi_escrita": "package.json, package-lock.json e plano aprovado da TASK-DOC-012.",
        "o_que_elimina_nesta_tarefa": "Elimina alteração de dependência; corrige somente a descrição para refletir o código atual.",
        "reconfirmada": true
      }
    ],
    "meio_de_validacao": {
      "tipo": "manual",
      "porque_nao_automatizado": "A aceitação de convenções é decisão do mantenedor e cada afirmação precisa ser julgada contra o código/ADR; o CLI consegue conferir apenas a integridade referencial e a estrutura.",
      "roteiro": "Conferir cada seção Decidido contra os arquivos e ADRs citados, aprovar ou corrigir as escolhas ainda abertas; executar node mentor.mjs verificar e confirmar que as cinco ferramentas apontam para os padrões e nenhuma dispensa genérica restou.",
      "artefato": null,
      "casos": null
    },
    "decisoes_aplicaveis": {
      "motivo_ausencia": "As diretrizes aplicáveis estão nos itens ADR-001, ADR-003, ADR-004, ADR-008 e ADR-011 listados; não há outra diretriz arquitetural ausente que altere este escopo documental.",
      "itens": [
        {
          "adr": "docs/arquitetura/ADR/ADR-001.md",
          "aplicacao": "Código e comentários em inglês; textos exibidos ficam em UI_LABELS em português. Aplicar nos padrões React e TypeScript.",
          "excecoes": null
        },
        {
          "adr": "docs/arquitetura/ADR/ADR-003.md",
          "aplicacao": "BrowserRouter, shell e navegação atual; referenciar no padrão React e dispensar padrão independente de React Router com motivo ligado a esta ADR e ao código.",
          "excecoes": null
        },
        {
          "adr": "docs/arquitetura/ADR/ADR-004.md",
          "aplicacao": "Componentes shadcn/Radix, localização de primitivas e UI_LABELS; o padrão React remete ao padrão Tailwind existente, sem duplicá-lo.",
          "excecoes": null
        },
        {
          "adr": "docs/arquitetura/ADR/ADR-008.md",
          "aplicacao": "Marcadores SVG via L.divIcon e semântica do mapa no padrão Leaflet; a ADR não registra adoção de react-leaflet.",
          "excecoes": null
        },
        {
          "adr": "docs/arquitetura/ADR/ADR-011.md",
          "aplicacao": "Migração de identidade e cópia de recuperação no padrão idb, incluindo o limite da decisão para o store de roteiros.",
          "excecoes": null
        },
        {
          "adr": "ADR-012 (TASK-CHORE-056; arquivo local na branch do épico)",
          "aplicacao": "Sizing por arquivos mantidos, exclusão de saídas regeneráveis da contagem e justificativa para não dividir uma entrega coesa; conferir a versão integrada antes da execução.",
          "excecoes": null
        },
        {
          "adr": ".mentor/processos/padroes-de-stack.md",
          "aplicacao": "Estrutura fixa, teto, entrevista curta com recomendação e aprovação de cada convenção.",
          "excecoes": null
        }
      ]
    },
    "reuso": {
      "existentes": [
        "docs-mentor/padroes-de-stack/tailwind.md: modelo aprovado de tamanho, seções e evidência por arquivo.",
        "node mentor.mjs stack <ferramenta>: esqueleto oficial e registro do ponteiro no contexto.",
        "package.json e package-lock.json: faixas e versões das dependências; não presumir versões a partir da memória.",
        "vite.config.ts e src/setupTests.ts: configuração real de Vitest/jsdom e polyfills globais.",
        "src/main.tsx, src/App.tsx, src/components/RouteMap.tsx, src/utils/markers/markerIcon.ts e testes do mapa: evidência React/Leaflet.",
        "src/services/routeStorage.ts, manifestStorage.ts e graphCache.ts, mais ADR-011: evidência de IndexedDB e limites entre bancos.",
        "src/types/*, src/constants/uiLabels.ts e ADR-001: evidência de TypeScript e idioma.",
        "docs-mentor/contexto.json: registro existente de ferramentas, padrões, versões e dispensa_motivo.",
        "docs/contexto-projeto-ai.md:22: contém a nota de “uso pontual” de react-leaflet que será corrigida à luz do código atual."
      ],
      "novos": [
        {
          "artefato": "Padrão local de React",
          "local": "docs-mentor/padroes-de-stack/react.md",
          "motivo": "Framework de interface central, sem padrão existente, com decisões atuais de componentes e UI em ADRs/código."
        },
        {
          "artefato": "Padrão local de TypeScript",
          "local": "docs-mentor/padroes-de-stack/typescript.md",
          "motivo": "Linguagem principal com strict e configuração por projetos, sem convenção local referenciável."
        },
        {
          "artefato": "Padrão local de Leaflet direto",
          "local": "docs-mentor/padroes-de-stack/leaflet.md",
          "motivo": "Biblioteca usada diretamente pelo mapa e pelos marcadores, com decisão específica na ADR-008; react-leaflet está instalado, mas sem uso localizado no app."
        },
        {
          "artefato": "Padrão local de idb/IndexedDB",
          "local": "docs-mentor/padroes-de-stack/idb.md",
          "motivo": "Camada persistente do produto com versões, chaves e recuperação que precisam seguir decisões explícitas."
        },
        {
          "artefato": "Padrão local de Vitest + Testing Library",
          "local": "docs-mentor/padroes-de-stack/vitest.md",
          "motivo": "Suíte usada no projeto com configuração jsdom, IndexedDB fake e mocks de Leaflet, sem padrão local."
        }
      ],
      "motivo_sem_reuso": null
    },
    "habilidades": {
      "planejamento": [
        {
          "nome": "planejamento",
          "motivo": "Mapear competência, evidência, reuso, lacuna e proporcionalidade antes de formalizar os cinco padrões.",
          "origem": ".mentor/skills/planejamento/SKILL.md"
        },
        {
          "nome": "consistencia-do-projeto",
          "motivo": "Consultar decisões arquiteturais; como o índice gerado não extrai as ADRs legadas, conferir os arquivos originais diretamente.",
          "origem": ".agents/skills/consistencia-do-projeto/SKILL.md"
        }
      ],
      "execucao": [
        {
          "nome": "data-modeling",
          "motivo": "Cobrir IndexedDB local-first, evolução, transação e recuperação ao redigir idb.md, sem universalizar as decisões do produto.",
          "origem": ".mentor/skills/data-modeling/SKILL.md"
        },
        {
          "nome": "test-design",
          "motivo": "Registrar com precisão o ambiente, fakes, mocks e limites da suíte Vitest existente; a habilidade orienta a documentação, sem criar teste novo.",
          "origem": ".mentor/skills/test-design/SKILL.md"
        }
      ]
    },
    "avaliacao": {
      "planejamento": {
        "complexidade": "Moderada",
        "dimensao_dominante": "incerteza",
        "justificativa": "Conferir cinco áreas de tecnologia e separar comportamento observado, decisão de ADR e escolhas ainda abertas; não há mudança de arquitetura ou dependência.",
        "perfil_modelo": "geral",
        "effort": "medio"
      },
      "execucao": {
        "complexidade": "Moderada",
        "dimensao_dominante": "incerteza",
        "justificativa": "Produzir sete arquivos de conteúdo/documentação compartilhada, conferir evidências e entrevistar o mantenedor somente onde código/ADR não determinam intenção; nove arquivos manuais contando os registros da tarefa.",
        "perfil_modelo": "geral",
        "effort": "medio"
      }
    },
    "estado_da_arte": {
      "implementacoes_consolidadas": [
        "Padrões por ferramenta, como docs-mentor/padroes-de-stack/tailwind.md (documentação interna; licença externa não se aplica).",
        "Guia único para React, TypeScript, mapa, persistência e testes (documentação interna; licença externa não se aplica).",
        "Documentação oficial dos fornecedores como referência isolada (documentação, não implementação runtime; não há licença de pacote a selecionar)."
      ],
      "motivo_descarte": "Não há implementação de software ou biblioteca a adotar nesta tarefa. Foi reutilizado o padrão por ferramenta do projeto; o guia único mistura domínios e a documentação dos fornecedores, sozinha, não registra decisões nem uso local. Licenças de software não se aplicam porque nenhuma dependência ou código runtime será introduzido.",
      "o_que_resta_construir": "Cinco documentos factuais por ferramenta, referências no contexto e correção da nota antiga sobre react-leaflet; nenhuma implementação de produto."
    },
    "custo_de_oportunidade": {
      "o_que_existe_pronto": "Código, package.json, configurações, ADRs, docs-mentor/contexto.json e o padrão Tailwind existente já fornecem as evidências e o modelo documental.",
      "custo_estimado": "Nove arquivos mantidos manualmente no plano: cinco padrões, contexto do Mentor, contexto do projeto e os dois registros da tarefa; esforço G/G aprovado. Não há estimativa de implementação runtime.",
      "dependencias_ou_infra": "Nenhuma dependência ou infraestrutura nova; usa-se o repositório e o CLI Mentor já existentes.",
      "tempo_substituido": "Nenhuma semana de desenvolvimento de produto é substituída; os padrões evitam redescoberta repetida de convenções em planejamentos e revisões futuras. Economia não medida."
    }
  }
}
```

<!-- mentor:plano:fim -->

## Decisões tomadas

- **React:** o padrão revisado (`react.md`), incluindo estado, effects, keys, `useMemo`/`useCallback` e ausência de `React.memo` como regra, foi aprovado em 08/10/26.
- **TypeScript:** o padrão completo foi aprovado em 08/10/26, incluindo a distinção flexível entre `interface` para objetos e `type` para uniões/aliases.
- **Leaflet:** o padrão de integração direta e a nota de `react-leaflet` instalado sem uso localizado foram aprovados em 08/10/26.
- **idb:** o padrão para os bancos IndexedDB do app foi aprovado em 09/10/26.
- **Vitest + Testing Library:** o padrão completo para configuração, ambiente, setup, testes e mocks foi aprovado em 09/10/26.
- Cada convenção foi apresentada integralmente e só vale depois da aprovação do mantenedor.

## O que não foi feito, e por que

Os cinco padrões de stack foram apresentados e aprovados individualmente. Não houve mudança de código do produto nem alteração ou remoção de dependências.

## Testes de descoberta

Nenhum teste foi criado ou executado. O escopo é documental; a validação prevista compara os textos com código/configuração/ADRs e executa `node mentor.mjs verificar`.

## Aprendizados

- A presença de uma dependência não comprova que o app a use: `react-leaflet` segue instalado, mas não foi localizado no código do app; a integração existente usa Leaflet diretamente.
- Os padrões registram fatos confirmados por código/configuração/ADRs e separam isso de convenções que precisaram de aprovação explícita do mantenedor.

## Roteiro Sugerido de Validação Manual (Usuário)

Não há tela ou comportamento do produto para validar manualmente. A leitura e aprovação dos padrões pelo mantenedor é a validação documental prevista no plano.

## Desfecho e Validação Real

Os cinco padrões aprovados foram escritos e vinculados às entradas correspondentes de `docs-mentor/contexto.json`, com versões alinhadas a `package.json`. A anotação antiga de `react-leaflet` como “uso pontual” foi corrigida para registrar que a dependência está instalada, mas não teve uso localizado no app; o mapa usa Leaflet diretamente. As visões do Mentor foram regeneradas. Nenhum código do produto ou dependência foi alterado.

`node mentor.mjs gerar` concluiu com “Vistas regeneradas.” `node mentor.mjs verificar` foi aprovado: 32 patches locais reconhecidos e válidos nas cinco famílias verificadas. `git diff --check` terminou sem apontamentos. Nenhum teste foi criado ou executado; para esta mudança documental, a revisão dos padrões e a verificação de integridade do Mentor cobrem o escopo. Validação manual de tela não se aplica; a aprovação do conteúdo foi registrada como validação aprovada no JSON da tarefa.

A varredura de segurança executada em 09/10/26 com `npm audit --json` retornou zero vulnerabilidades (118 dependências de produção, 714 de desenvolvimento e 81 opcionais). Não houve alteração de código de produto ou dependências. Ficou registrado como achado fora do escopo que `docs-mentor/contexto.json` ainda menciona vulnerabilidades moderada/baixa pendentes na TASK-CHORE-012, já concluída; não alterei esse registro nem criei tarefa de seguimento, conforme a instrução do mantenedor de apenas fechar esta tarefa.

```json mentor:memoria
{
  "resultado": "Cinco padrões de stack aprovados foram criados e ligados ao contexto; o padrão React, TypeScript, Leaflet direto, idb e Vitest refletem as fontes atuais e o Mentor verificou a integridade.",
  "aprendizados": [
    "Dependência instalada não comprova uso: react-leaflet não foi localizado no app, que usa Leaflet diretamente.",
    "A aprovação individual do mantenedor separa fatos observados de convenções adotadas."
  ],
  "limites_conhecidos": [
    "Nenhum runtime ou dependência foi alterado; npm audit retornou zero vulnerabilidades em 09/10/26.",
    "O contexto ainda contém uma nota antiga sobre vulnerabilidades resolvidas; foi reportada e não corrigida nesta tarefa por instrução do mantenedor."
  ]
}
```

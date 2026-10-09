# TASK-CHORE-057 · Adaptar habilidades gerais para persistencia local, testes algoritmicos e contratos

## Plano técnico inicialmente aprovado no Portão 1

### Objetivo e problema
Adaptar três habilidades gerais do Mentor para lacunas recorrentes evidenciadas neste projeto: persistência local-first no navegador, testes de algoritmos e contratos em sistemas sem backend. TASK-CHORE-056 estabeleceu critérios para adaptar cobertura parcial antes de criar uma skill; esta fatia aplica o critério.

### Alternativas profissionais
1. **Adaptar habilidades existentes com orientações condicionais por arquitetura (recomendado):** as competências já têm skills canônicas e o problema é viés para servidor/API; preserva-se o conteúdo atual e amplia-se o contexto.
2. Criar três skills novas: resolveria os casos, mas duplicaria orientação, seleção e manutenção, apesar da cobertura parcial existente.
3. Manter as skills e documentar somente padrões locais: ajuda este projeto, mas deixa a lacuna no Mentor genérico.
Não há ferramenta única para as três lacunas. Bibliotecas de property testing e validação de schema cobrem mecanismos, não substituem critérios de arquitetura/teste. Nenhuma dependência nova.

### Arquivos mantidos manualmente (5; esforço M)
- `.mentor/skills/data-modeling/SKILL.md`: manter recomendações relacionais e adicionar critérios contextuais para armazenamento local-first; distinguir IndexedDB de preferências; cobrir transações, migrações compatíveis/idempotentes e recuperação segundo requisitos, sem impor biblioteca.
- `.mentor/skills/test-design/SKILL.md`: acrescentar testes de algoritmos com invariantes, limites, empates, estados inalcançáveis, oráculos de referência pequenos quando viáveis e determinismo. Geração/property testing será opcional e proporcional.
- `.mentor/skills/contratos-de-api/SKILL.md`: manter HTTP e incluir fronteiras internas (UI/domínio/serviços, workers, persistência e importação/exportação); validar dados não confiáveis, sem exigir Zod, OpenAPI ou mocks de backend universalmente.
- `docs-mentor/melhorias-do-pacote.md`: registrar caso, mudança, arquivos, testes e ação futura no pacote.
- `docs-mentor/melhorias-do-pacote.test.ts`: adicionar C057-1..4 para conteúdo, fronteiras, cópias, patches e registro.

### Saídas geradas/rastreio (12; declarados, fora da contagem de esforço)
- `.agents/skills/{data-modeling,test-design,contratos-de-api}/SKILL.md` e `.claude/skills/{data-modeling,test-design,contratos-de-api}/SKILL.md`.
- `.agents/skills/.mentor-skills.json` e `.claude/skills/.mentor-skills.json`.
- `docs-mentor/patches-do-pacote.json`, com os três patches vinculados à tarefa e C057.
- `docs-mentor/contexto.json`, `docs-mentor/tarefas/backlog.md` e `docs-mentor/tarefas/reserva.md`, vistas geradas atualizadas pelo ciclo de iniciar/puxar a tarefa.

### Critérios de aceite e validação
- C057-1: orientação local-first preservando relacionais — `docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-1`.
- C057-2: invariantes, limites, oráculo e determinismo sem dependência obrigatória — C057-2.
- C057-3: HTTP e contratos internos sem pressupor backend — C057-3.
- C057-4: cópias iguais às fontes e patch/registro ligados — C057-4.
- Executar teste focado C057 e `node mentor.mjs verificar`. Por ser melhoria exclusiva do Mentor, gates de produto e validação manual não se aplicam, conforme `.mentor/nucleo.md` §2.

### Impacto, risco, reuso e proporcionalidade
Impacto restrito às skills do Mentor e registros/cópias. Risco principal: transformar instrução genérica em receita universal; mitigar explicitando contexto e gatilhos, evitando impor bibliotecas, deixando comandos/API em padrões de stack. Testes textuais não provam adequação em uso real; registrar a limitação e observar uso futuro. Reusar três skills canônicas, suíte, `node mentor.mjs gerar` e `node mentor.mjs patch registrar`; não criar novos artefatos funcionais ou dependências.

Pedida adaptação de três habilidades para lacunas recorrentes. Três fontes existentes mais registro/teste são a menor unidade completa (cinco arquivos manuais, M); doze saídas geradas/rastreio são declaradas e verificadas, sem contar no esforço. Não cria três skills novas nem substitui padrões de stack do projeto.

### Habilidades e avaliação
Planejamento: skill `planejamento` e processo `.mentor/processos/planejamento.md` (já carregados). Execução: `data-modeling`, `test-design`, `contratos-de-api` e `consistencia-do-projeto`. Decisões: nenhuma ADR de produto governa a edição genérica das skills; aplicam-se núcleo e processos do Mentor e o contrato do épico.

Planejamento: complexidade domínio 1, integração 1, novidade 2, risco 1; dominante novidade; effort medium. Execução: domínio 2, integração 2, novidade 2, risco 1; dominante integração; effort medium.

### Plano estruturado integral da versão inicial aprovada

A estrutura abaixo preserva todos os campos do plano do Portão 1; as evidências registradas durante a execução foram anexadas aos critérios correspondentes.

```json
{
  "muda": [
    ".mentor/skills/data-modeling/SKILL.md - manter orientação relacional e adicionar decisão contextual para persistência local-first no navegador, armazenamento, transações, migrações e recuperação.",
    ".mentor/skills/test-design/SKILL.md - adicionar testes algorítmicos por invariantes, bordas, empates, estados inalcançáveis, oráculo pequeno e determinismo.",
    ".mentor/skills/contratos-de-api/SKILL.md - generalizar contratos para fronteiras HTTP e internas: UI, domínio, serviços, workers, persistência e importação/exportação.",
    "docs-mentor/melhorias-do-pacote.md - registrar o caso, adaptação, arquivos, testes e trabalho futuro no Mentor.",
    "docs-mentor/melhorias-do-pacote.test.ts - proteger os critérios C057 e a integridade de cópias/registro.",
    ".agents/skills/data-modeling/SKILL.md - cópia gerada.",
    ".agents/skills/test-design/SKILL.md - cópia gerada.",
    ".agents/skills/contratos-de-api/SKILL.md - cópia gerada.",
    ".claude/skills/data-modeling/SKILL.md - cópia gerada.",
    ".claude/skills/test-design/SKILL.md - cópia gerada.",
    ".claude/skills/contratos-de-api/SKILL.md - cópia gerada.",
    ".agents/skills/.mentor-skills.json - hashes/fontes gerados.",
    ".claude/skills/.mentor-skills.json - hashes/fontes gerados.",
    "docs-mentor/patches-do-pacote.json - registrar as três fontes como correções TASK-CHORE-057.",
    "docs-mentor/contexto.json - vista gerada do estado e ciclo da tarefa.",
    "docs-mentor/tarefas/backlog.md - vista gerada do backlog após reservar/iniciar a tarefa.",
    "docs-mentor/tarefas/reserva.md - vista gerada das tarefas reservadas após puxar a fatia."
  ],
  "criterios_aceite": [
    {
      "texto": "data-modeling cobre persistência local-first sem remover ou universalizar recomendações relacionais; distingue IndexedDB de preferências e orienta transações, migrações compatíveis e recuperação conforme requisitos.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-1",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-1'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 39 skipped (40)\n   Start at  19:03:04\n   Duration  901ms (transform 336ms, setup 102ms, import 362ms, tests 5ms, environment 330ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-1",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-0-1791496985900.log",
        "executado_em": "08/10/26 19:03"
      }
    },
    {
      "texto": "test-design define testes proporcionais de algoritmos com invariantes, limites, casos discriminatórios, oráculo simples quando viável e determinismo, sem exigir nova dependência.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-2",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-2'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 39 skipped (40)\n   Start at  19:03:08\n   Duration  910ms (transform 323ms, setup 107ms, import 351ms, tests 5ms, environment 338ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-2",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-1-1791496989526.log",
        "executado_em": "08/10/26 19:03"
      }
    },
    {
      "texto": "contratos-de-api cobre HTTP e fronteiras internas relevantes também em projetos sem backend, sem exigir Zod, OpenAPI ou mocks de backend universalmente.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-3",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-3'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 39 skipped (40)\n   Start at  19:03:12\n   Duration  901ms (transform 325ms, setup 106ms, import 351ms, tests 5ms, environment 333ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-3",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-2-1791496993133.log",
        "executado_em": "08/10/26 19:03"
      }
    },
    {
      "texto": "cópias .agents/.claude correspondem às fontes e os três patches estão ligados à tarefa, teste e registro.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-4",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-4'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 39 skipped (40)\n   Start at  19:03:15\n   Duration  901ms (transform 321ms, setup 105ms, import 344ms, tests 6ms, environment 343ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-4",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-3-1791496996500.log",
        "executado_em": "08/10/26 19:03"
      }
    }
  ],
  "pedido_original": "O usuário autorizou prosseguir com a próxima fatia do épico de habilidades do Mentor e determinou que cada planejamento seja apresentado para autorização antes da execução.",
  "solucao_sugerida": "Adaptar nesta fatia as habilidades gerais de modelagem de dados, design de testes e contratos no Mentor local deste projeto antes de transferir ao repositório original do Mentor.",
  "alternativas_profissionais": [
    {
      "pratica": "Adaptar as habilidades existentes com seções condicionais por tipo de sistema/fronteira.",
      "pegaria_o_caso": "Sim. As competências já têm skills canônicas; a lacuna é o viés para servidor/API. Preserva cobertura atual e inclui browser local-first/algoritmos.",
      "custo": "Alterar três fontes e manter recomendações condicionais claras."
    },
    {
      "pratica": "Criar skills separadas para persistência local, teste algorítmico e contratos internos.",
      "pegaria_o_caso": "Sim, mas duplica instruções, seleção e manutenção apesar de já existir cobertura parcial; diverge do critério da fatia 056 de adaptar antes de criar.",
      "custo": "Mais artefatos, gatilhos, cópias e risco de divergência."
    },
    {
      "pratica": "Deixar as skills gerais e documentar somente padrões locais do projeto.",
      "pegaria_o_caso": "Parcialmente: ajuda o Eu Roteirizo, mas não melhora o Mentor para outros projetos.",
      "custo": "A lacuna recorrente permanece no pacote genérico."
    }
  ],
  "problema_canonico": "Sem nome canônico único: lacuna de cobertura em instruções reutilizáveis de engenharia; áreas envolvidas são persistência local-first, teste algorítmico e design por contrato.",
  "discordancia": {
    "o_que_faria_diferente": "Acrescentar orientações condicionais sem substituir as atuais por receitas exclusivas de browser ou algoritmos.",
    "o_que_preocupa": "Generalizações podem prescrever migração sem persistência local, HTTP sem backend ou testes probabilísticos frágeis; dizer quando aplicar, sem impor bibliotecas.",
    "o_que_existe_pronto_80_porcento": "Não há ferramenta que cubra as três lacunas. Bibliotecas de property testing e schema cobrem mecanismos pontuais, não critérios de arquitetura/teste; nenhuma dependência nova é necessária."
  },
  "estado_da_arte": {
    "implementacoes_consolidadas": [
      "Persistência local-first escolhe armazenamento pelos requisitos de durabilidade, volume, consultas, concorrência e recuperação.",
      "Testes algorítmicos usam invariantes, casos discriminatórios, oráculos de referência e geração de casos quando proporcional.",
      "Contratos descrevem as fronteiras reais e validam dados não confiáveis na entrada."
    ],
    "motivo_descarte": "Não adotar uma ferramenta ou biblioteca única: nenhuma cobre as três áreas; manter orientação agnóstica e condicional.",
    "o_que_resta_construir": "Integrar estes critérios às três skills existentes sem substituir padrões específicos de stack."
  },
  "custo_de_oportunidade": {
    "o_que_existe_pronto": "Skills canônicas existentes, padrões de stack, suítes de teste e ferramentas de geração/cópia já disponíveis.",
    "custo_estimado": "Cinco arquivos mantidos manualmente, esforço M, mais doze saídas geradas e registros gerados que serão conferidos.",
    "dependencias_ou_infra": "Nenhuma dependência ou infraestrutura nova.",
    "tempo_substituido": "Evita criar/manter três skills duplicadas e instruções locais repetidas em projetos futuros."
  },
  "reguas_de_medicao": "C057-1..4 verificam cobertura e limites; node mentor.mjs verificar verifica estrutura/sincronização. Adequação prática será observada no uso futuro.",
  "impacto": "Somente instruções .mentor/ e registros docs-mentor/ de melhorias/testes; cópias geradas .agents/ e .claude/. Sem alterações em produto, dados, UI ou arquitetura.",
  "riscos": [
    "Orientação geral pode ficar prescritiva ou duplicar padrões locais; limitar conteúdo ao método de decisão e manter APIs/comandos nos padrões de stack.",
    "Testes de texto provam cobertura declarada, não adequação futura no uso real.",
    "Geração incompleta pode deixar cópias ou hashes inconsistentes; gerar e verificar tudo no mesmo fluxo."
  ],
  "dependencias_novas": [],
  "proporcionalidade": "Pedida a adaptação de três habilidades para lacunas recorrentes. Atualizar três fontes existentes, proteger cada adaptação, registrar patches e regenerar cópias é suficiente; cinco arquivos mantidos (fontes, relatório e teste) correspondem a M. Doze arquivos gerados/de rastreio estão declarados, mas não contam no esforço. Não criar três skills nem mudar padrões de stack.",
  "restricoes_reavaliadas": [],
  "meio_de_validacao": {
    "tipo": "testes_automatizados",
    "porque_nao_automatizado": null,
    "roteiro": null,
    "artefato": "docs-mentor/melhorias-do-pacote.test.ts",
    "casos": "C057-1 a C057-4 e node mentor.mjs verificar. Por ser melhoria exclusiva do Mentor, sem gates do produto ou validação manual, conforme núcleo §2."
  },
  "composicao": {
    "o_que_esta_fatia_entrega": "Adapta três habilidades gerais para persistência browser local-first, algoritmos e contratos internos; aplica critério definido por TASK-CHORE-056. Segurança, observabilidade e roteirização ficam nas fatias posteriores.",
    "a_direcao_se_mantem": true,
    "porque": "Mantém objetivo do épico: cobrir lacunas do projeto no Mentor genérico, reaproveitando cobertura existente e aplicando localmente primeiro."
  },
  "versao": 2,
  "decisoes_aplicaveis": {
    "motivo_ausencia": "Nenhuma ADR de arquitetura do produto governa edição genérica das skills. Aplicam-se núcleo, processo de tarefa/teste e contrato herdado do épico.",
    "itens": []
  },
  "reuso": {
    "existentes": [
      ".mentor/skills/data-modeling/SKILL.md",
      ".mentor/skills/test-design/SKILL.md",
      ".mentor/skills/contratos-de-api/SKILL.md",
      "docs-mentor/melhorias-do-pacote.test.ts",
      "node mentor.mjs gerar",
      "node mentor.mjs patch registrar"
    ],
    "novos": [],
    "motivo_sem_reuso": "Corrigir nas skills canônicas existentes evita novo artefato funcional, skill ou dependência."
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Obrigatória para mapear cobertura, reuso, impacto e proporcionalidade.",
        "origem": ".mentor/skills/planejamento/SKILL.md e .mentor/processos/planejamento.md"
      }
    ],
    "execucao": [
      {
        "nome": "data-modeling",
        "motivo": "Orientar persistência local sem confundir com modelo relacional.",
        "origem": ".mentor/skills/data-modeling/SKILL.md"
      },
      {
        "nome": "test-design",
        "motivo": "Definir casos discriminatórios e testes de regressão.",
        "origem": ".mentor/skills/test-design/SKILL.md"
      },
      {
        "nome": "contratos-de-api",
        "motivo": "Cobrir contratos HTTP e internos sem pressupor backend.",
        "origem": ".mentor/skills/contratos-de-api/SKILL.md"
      },
      {
        "nome": "consistencia-do-projeto",
        "motivo": "Respeitar correção local e registro do pacote.",
        "origem": ".agents/skills/consistencia-do-projeto/SKILL.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": {
        "dominio": 1,
        "integracao": 1,
        "novidade": 2,
        "risco": 1
      },
      "dimensao_dominante": "novidade",
      "justificativa": "Reaproveita três competências, com tradução para instrução genérica e agnóstica à stack. Escopo só do Mentor.",
      "perfil_modelo": "prototipo pessoal",
      "effort": "medium"
    },
    "execucao": {
      "complexidade": {
        "dominio": 2,
        "integracao": 2,
        "novidade": 2,
        "risco": 1
      },
      "dimensao_dominante": "integracao",
      "justificativa": "Três fontes, quatro critérios de regressão, cópias e rastreio; cinco arquivos manuais correspondem a M.",
      "perfil_modelo": "prototipo pessoal",
      "effort": "medium"
    }
  },
  "documentos_herdados": [
    "docs-mentor/tarefas/abertas/TASK-CHORE-055.json",
    ".mentor/processos/tarefa.md",
    ".mentor/processos/teste.md",
    ".mentor/processos/planejamento.md",
    ".mentor/skills/planejamento/SKILL.md",
    ".mentor/nucleo.md"
  ]
}
```

## Replanejamento aprovado e executado após bloqueio no Portão 2

A tentativa de finalização executada após autorização do Portão 2 foi recusada pelo CLI. O comando classificou o diff como não exclusivo do Mentor porque `escopoExclusivoDoMentor` aceita `.mentor/` e certos registros `docs-mentor/`, mas não as cópias e índices gerados em `.agents/skills/` e `.claude/skills/`. Com essa classificação, apareceram exigências de validação manual e do gate de testes do produto, incompatíveis com a dispensa normativa para melhorias exclusivas do Mentor. O mesmo retorno exigiu memória estruturada v2; o bloco já foi acrescentado à narrativa. A tentativa foi registrada em `docs-mentor/tarefas/recusas.jsonl`.

### Correção proposta e alternativas

1. **Recomendado:** ajustar `.mentor/scripts/cobertura-incremental.ts` para aceitar somente paths gerados de skills/manifests quando a fonte correspondente `.mentor/skills/<nome>/SKILL.md` também estiver no diff. Incluir controles positivos e negativos em C057-5. Isso preserva a dispensa para correções do pacote e mantém gates para diffs mistos, skills sem fonte alterada e arquivos de produto.
2. Dispensar manualmente a validação e rodar gates completos do produto para este fechamento: contornaria a falha atual, mas repetiria custo desnecessário em cada correção Mentor-only sem reparar a regra.
3. Omitir as cópias geradas do escopo: deixaria `.agents/` e `.claude/` dessincronizados e esconderia arquivos que devem continuar declarados.

### Mudanças propostas por arquivo

- `.mentor/scripts/cobertura-incremental.ts`: classificar cópias `.agents/skills/<nome>/SKILL.md`, `.claude/skills/<nome>/SKILL.md` e índices `.mentor-skills.json` como saídas do Mentor somente quando houver fonte canônica correspondente no diff. Não aceitar genericamente qualquer arquivo em `.agents/`/`.claude/`.
- `docs-mentor/melhorias-do-pacote.test.ts`: adicionar C057-5 para cópia+fonte correspondente, manifests com fonte, cópia sem fonte, manifesto isolado e diff que contém arquivo de produto.
- `docs-mentor/melhorias-do-pacote.md`: complementar o caso e declarar a correção do classificador e C057-5.
- `docs-mentor/patches-do-pacote.json`: registrar a fonte `.mentor/scripts/cobertura-incremental.ts` com C057-5.
- `docs-mentor/tarefas/recusas.jsonl`: manter o registro gerado do bloqueio; não apagar histórico.

São seis arquivos mantidos manualmente (três skills, um módulo do Mentor, relatório e teste), faixa **G**. Treze saídas/registro são declaradas em `plano.muda` e conferidas, sem aumentar a contagem. Sem novas dependências.

### Aceite e validação propostos

- C057-1 a C057-4 permanecem aprovados e registrados.
- C057-5 deve demonstrar que as cópias geradas só contam como Mentor-only se ligadas às fontes canônicas alteradas, e que qualquer código de produto ou caminho de skill alheia impede a dispensa.
- Executar C057 direcionado e `node mentor.mjs verificar`; repetir `task revisar` e `task finalizar` para confirmar que esta tarefa deixa de pedir validação/gates do produto. Não executar gates do produto se o classificador reconhecer corretamente o escopo Mentor-only.

### Impacto e risco

O classificador é compartilhado por `task finalizar` e pelo hook pre-push. Uma exceção ampla poderia dispensar gates para arquivos alheios ao Mentor. A correspondência exata entre cópia e fonte, mais testes negativos de escopo misto e fonte ausente, limita esse risco. A alteração corrige o comportamento observado que bloqueou o fechamento desta fatia.

**Revisão do Portão 1:** o plano anterior foi executado para C057-1..4. O delta identificado no fechamento elevou o esforço de M para G. O usuário autorizou o replanejamento antes da implementação do classificador e de C057-5; ambos foram executados conforme aprovado.

### Plano estruturado integral revisado

```json
{
  "muda": [
    ".mentor/skills/data-modeling/SKILL.md - manter orientação relacional e adicionar decisão contextual para persistência local-first no navegador, armazenamento, transações, migrações e recuperação.",
    ".mentor/skills/test-design/SKILL.md - adicionar testes algorítmicos por invariantes, bordas, empates, estados inalcançáveis, oráculo pequeno e determinismo.",
    ".mentor/skills/contratos-de-api/SKILL.md - generalizar contratos para fronteiras HTTP e internas: UI, domínio, serviços, workers, persistência e importação/exportação.",
    "docs-mentor/melhorias-do-pacote.md - registrar o caso, adaptação, arquivos, testes e trabalho futuro no Mentor.",
    "docs-mentor/melhorias-do-pacote.test.ts - proteger os critérios C057 e a integridade de cópias/registro.",
    ".agents/skills/data-modeling/SKILL.md - cópia gerada.",
    ".agents/skills/test-design/SKILL.md - cópia gerada.",
    ".agents/skills/contratos-de-api/SKILL.md - cópia gerada.",
    ".claude/skills/data-modeling/SKILL.md - cópia gerada.",
    ".claude/skills/test-design/SKILL.md - cópia gerada.",
    ".claude/skills/contratos-de-api/SKILL.md - cópia gerada.",
    ".agents/skills/.mentor-skills.json - hashes/fontes gerados.",
    ".claude/skills/.mentor-skills.json - hashes/fontes gerados.",
    "docs-mentor/patches-do-pacote.json - registrar as três fontes como correções TASK-CHORE-057.",
    "docs-mentor/contexto.json - vista gerada do estado e ciclo da tarefa.",
    "docs-mentor/tarefas/backlog.md - vista gerada do backlog após reservar/iniciar a tarefa.",
    "docs-mentor/tarefas/reserva.md - vista gerada das tarefas reservadas após puxar a fatia.",
    ".mentor/scripts/cobertura-incremental.ts - classificar como escopo exclusivo do Mentor apenas cópias/manifests gerados que correspondam a fontes .mentor/skills alteradas.",
    "docs-mentor/tarefas/recusas.jsonl - preservar registro gerado da tentativa de finalização bloqueada que revelou a lacuna do classificador."
  ],
  "criterios_aceite": [
    {
      "texto": "data-modeling cobre persistência local-first sem remover ou universalizar recomendações relacionais; distingue IndexedDB de preferências e orienta transações, migrações compatíveis e recuperação conforme requisitos.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-1",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-1'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 39 skipped (40)\n   Start at  19:03:04\n   Duration  901ms (transform 336ms, setup 102ms, import 362ms, tests 5ms, environment 330ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-1",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-0-1791496985900.log",
        "executado_em": "08/10/26 19:03"
      }
    },
    {
      "texto": "test-design define testes proporcionais de algoritmos com invariantes, limites, casos discriminatórios, oráculo simples quando viável e determinismo, sem exigir nova dependência.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-2",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-2'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 39 skipped (40)\n   Start at  19:03:08\n   Duration  910ms (transform 323ms, setup 107ms, import 351ms, tests 5ms, environment 338ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-2",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-1-1791496989526.log",
        "executado_em": "08/10/26 19:03"
      }
    },
    {
      "texto": "contratos-de-api cobre HTTP e fronteiras internas relevantes também em projetos sem backend, sem exigir Zod, OpenAPI ou mocks de backend universalmente.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-3",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-3'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 39 skipped (40)\n   Start at  19:03:12\n   Duration  901ms (transform 325ms, setup 106ms, import 351ms, tests 5ms, environment 333ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-3",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-2-1791496993133.log",
        "executado_em": "08/10/26 19:03"
      }
    },
    {
      "texto": "cópias .agents/.claude correspondem às fontes e os três patches estão ligados à tarefa, teste e registro.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-4",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-4'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 39 skipped (40)\n   Start at  19:03:15\n   Duration  901ms (transform 321ms, setup 105ms, import 344ms, tests 6ms, environment 343ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-4",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-3-1791496996500.log",
        "executado_em": "08/10/26 19:03"
      }
    },
    {
      "texto": "O classificador aceita como Mentor-only fontes .mentor/ acompanhadas apenas por cópias/manifests gerados correspondentes; rejeita cópia sem fonte alterada e qualquer arquivo de produto ou skill alheia.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > TASK-CHORE-057 > C057-5",
      "evidencia": {
        "comando": "npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t 'C057-5'",
        "codigo_saida": 0,
        "saida": "RUN  v4.1.11 /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-TASK-CHORE-057\n\n\n Test Files  1 passed (1)\n      Tests  1 passed | 40 skipped (41)\n   Start at  19:34:11\n   Duration  916ms (transform 336ms, setup 106ms, import 360ms, tests 4ms, environment 339ms)\n\nnpm notice run eu-roteirizo@0.1.0 npx\nnpm notice run 'vitest' run docs-mentor/melhorias-do-pacote.test.ts -t C057-5",
        "log_ref": "docs-mentor/.evidencias/logs/TASK-CHORE-057-criterio-4-1791498852792.log",
        "executado_em": "08/10/26 19:34"
      }
    }
  ],
  "pedido_original": "O usuário autorizou a execução da TASK-CHORE-057 e depois autorizou sua finalização. Ao tentar fechar, o CLI exigiu validação/gates do produto porque não reconheceu as cópias geradas de skills em .agents/ e .claude/ como parte do escopo exclusivo do Mentor; o usuário autorizou replanejar para corrigir essa lacuna antes de fechar e commitar.",
  "solucao_sugerida": "Manter as três adaptações de skills já concluídas e acrescentar correção restrita ao classificador de escopo Mentor-only, com teste discriminatório que vincule cada cópia gerada à respectiva fonte canônica modificada.",
  "alternativas_profissionais": [
    {
      "pratica": "Ampliar o classificador com allowlist estrutural para cópias/manifests de skills geradas, aceitando cada cópia apenas quando sua fonte correspondente em .mentor/skills também aparece no diff.",
      "pegaria_o_caso": "Sim. Reconhece o artefato que o próprio gerador produz, mantém falso um diff que contenha produto/skill sem fonte canônica correspondente e permite que a regra de dispensa do Mentor seja aplicada corretamente.",
      "custo": "Mudança localizada em um módulo do Mentor e um teste de classificação; exige cobrir entradas positivas e negativas porque a função também participa do fluxo pre-push."
    },
    {
      "pratica": "Dispensar validação manual e rodar gates do produto manualmente para esta tarefa.",
      "pegaria_o_caso": "Poderia contornar o fechamento desta execução, mas manteria o defeito: próximas melhorias com skills copiadas continuariam acionando os gates proibidos pelo núcleo.",
      "custo": "Suíte e gates adicionais a cada ocorrência, custo repetido e possível contradição entre política documentada e execução do CLI."
    },
    {
      "pratica": "Excluir as cópias .agents/.claude do plano ou do commit para satisfazer o classificador atual.",
      "pegaria_o_caso": "Não. Deixaria os consumidores com cópias desatualizadas ou esconderia arquivos gerados que o núcleo exige declarar e verificar.",
      "custo": "Inconsistência das skills entre fontes e ferramentas, além de um caminho de bypass em vez de corrigir a classificação."
    }
  ],
  "problema_canonico": "Falso negativo de classificação de escopo: cópias geradas de skills do Mentor são tratadas como arquivos de produto pelo classificador de escopo exclusivo.",
  "discordancia": {
    "o_que_faria_diferente": "Aceitar apenas paths gerados correspondentes a fontes canônicas de skill que também estejam no conjunto alterado; não permitir genericamente qualquer caminho sob .agents/ ou .claude/.",
    "o_que_preocupa": "Uma allowlist ampla faria arquivos de produto ou skills independentes passarem pela dispensa e ignorarem gates. A correspondência exata da fonte e testes negativos reduzem esse risco.",
    "o_que_existe_pronto_80_porcento": "O classificador e a checagem dos índices já existem; não há biblioteca pronta para inferir que um caminho é saída do gerador, e uma dependência não resolveria a regra de escopo."
  },
  "estado_da_arte": {
    "implementacoes_consolidadas": [
      "Classificar diffs com predicados conservadores por caminho e exceções explícitas.",
      "Vincular artefatos gerados à fonte autoritativa por um mapeamento verificável."
    ],
    "motivo_descarte": "Não aceitar pastas inteiras de agentes/skills nem confiar só em extensão do arquivo; esses critérios não distinguem uma cópia gerada de um artefato independente.",
    "o_que_resta_construir": "Adicionar allowlist dos caminhos de skills/manifests gerados e exigir fonte correspondente .mentor/skills/<nome>/SKILL.md no mesmo diff."
  },
  "custo_de_oportunidade": {
    "o_que_existe_pronto": "Função escopoExclusivoDoMentor, gerador de cópias/manifests e teste do pacote.",
    "custo_estimado": "Seis arquivos mantidos manualmente, esforço G, mais treze saídas geradas/registro declarados e verificados.",
    "dependencias_ou_infra": "Nenhuma dependência ou infraestrutura nova.",
    "tempo_substituido": "Evita dispensas manuais e execução repetida de gates de produto em correções exclusivas do Mentor; conserva gates quando houver arquivo de produto ou cópia sem fonte correspondente."
  },
  "reguas_de_medicao": "C057-1..4 verificam as adaptações e integridade de suas cópias; C057-5 prova a classificação positiva e negativa de escopos; node mentor.mjs verificar verifica a integridade geral. O teste de classificação deve reprovar antes da alteração do classificador.",
  "impacto": "Além das três skills, toca .mentor/scripts/cobertura-incremental.ts, usado pelo fechamento da tarefa e pelo hook pre-push para distinguir mudanças exclusivas do Mentor. A alteração deve continuar conservadora para diffs mistos ou cópias sem fonte. Testes, registro e cópias ficam em docs-mentor/, .agents/ e .claude/. Não altera produto, dados ou UI.",
  "riscos": [
    "Uma allowlist excessiva poderia dispensar gates para mudanças que não vêm do Mentor; exigir fonte canônica correspondente e testar caminhos não permitidos.",
    "A função também participa do pre-push; uma regressão poderia mudar se o hook exige gates para outros diffs. Cobrir escopo misto e fonte ausente.",
    "O registro de recusa da tentativa de fechamento é histórico operacional e deve permanecer, mesmo que a lacuna seja corrigida."
  ],
  "dependencias_novas": [],
  "proporcionalidade": "O escopo original adaptou três skills e passou seus critérios. A tentativa autorizada de finalizar revelou um falso negativo reproduzível no classificador, que transforma uma melhoria exclusiva do Mentor em tarefa aparentemente de produto. Proponho uma correção estreita no módulo responsável, mais C057-5 com controles positivos e negativos; não adiciono regra genérica para .agents/.claude nem rodo gates de produto como paliativo. São seis arquivos mantidos manualmente (3 skills, classificador, relatório, teste), portanto esforço G; treze saídas geradas/registro estão declaradas e conferidas. Não há dependências.",
  "restricoes_reavaliadas": [],
  "meio_de_validacao": {
    "tipo": "testes_automatizados",
    "porque_nao_automatizado": null,
    "roteiro": null,
    "artefato": "docs-mentor/melhorias-do-pacote.test.ts",
    "casos": "C057-1 a C057-5 (C057-5 prova classificação correta e controles negativos), teste focado da tarefa e node mentor.mjs verificar. Nenhum gate de produto nem validação manual: depois da correção o classificador deve reconhecer o escopo exclusivamente Mentor conforme núcleo §2."
  },
  "composicao": {
    "o_que_esta_fatia_entrega": "Adapta as três habilidades gerais identificadas e corrige a classificação dos seus artefatos gerados no ciclo de fechamento/pre-push. C057-5 é uma correção habilitadora diretamente descoberta ao tentar concluir esta fatia. Segurança, observabilidade e roteirização continuam reservadas às fatias posteriores do épico.",
    "a_direcao_se_mantem": true,
    "porque": "Mantém objetivo do épico: cobrir lacunas do projeto no Mentor genérico, reaproveitando cobertura existente e aplicando localmente primeiro."
  },
  "versao": 2,
  "decisoes_aplicaveis": {
    "motivo_ausencia": "Nenhuma ADR de arquitetura do produto governa edição genérica das skills. Aplicam-se núcleo, processo de tarefa/teste e contrato herdado do épico.",
    "itens": []
  },
  "reuso": {
    "existentes": [
      ".mentor/skills/data-modeling/SKILL.md",
      ".mentor/skills/test-design/SKILL.md",
      ".mentor/skills/contratos-de-api/SKILL.md",
      "docs-mentor/melhorias-do-pacote.test.ts",
      "node mentor.mjs gerar",
      "node mentor.mjs patch registrar",
      ".mentor/scripts/cobertura-incremental.ts: escopoExclusivoDoMentor",
      "docs-mentor/tarefas/recusas.jsonl: registro da tentativa recusada"
    ],
    "novos": [],
    "motivo_sem_reuso": "Corrigir nas skills canônicas existentes evita novo artefato funcional, skill ou dependência."
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Obrigatória para mapear cobertura, reuso, impacto e proporcionalidade.",
        "origem": ".mentor/skills/planejamento/SKILL.md e .mentor/processos/planejamento.md"
      }
    ],
    "execucao": [
      {
        "nome": "data-modeling",
        "motivo": "Orientar persistência local sem confundir com modelo relacional.",
        "origem": ".mentor/skills/data-modeling/SKILL.md"
      },
      {
        "nome": "test-design",
        "motivo": "Definir casos discriminatórios e testes de regressão.",
        "origem": ".mentor/skills/test-design/SKILL.md"
      },
      {
        "nome": "contratos-de-api",
        "motivo": "Cobrir contratos HTTP e internos sem pressupor backend.",
        "origem": ".mentor/skills/contratos-de-api/SKILL.md"
      },
      {
        "nome": "consistencia-do-projeto",
        "motivo": "Respeitar correção local e registro do pacote.",
        "origem": ".agents/skills/consistencia-do-projeto/SKILL.md"
      },
      {
        "nome": "revisao",
        "motivo": "Revisar mudança no classificador que controla dispensa de gates no fechamento e pre-push.",
        "origem": ".mentor/skills/revisao/SKILL.md e .mentor/processos/revisao.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": {
        "dominio": 1,
        "integracao": 2,
        "novidade": 2,
        "risco": 2
      },
      "dimensao_dominante": "risco",
      "justificativa": "Replanejamento provocado por comportamento observado no CLI; precisa preservar a política de gates e limitar a exceção.",
      "perfil_modelo": "prototipo pessoal",
      "effort": "médio"
    },
    "execucao": {
      "complexidade": {
        "dominio": 2,
        "integracao": 3,
        "novidade": 2,
        "risco": 3
      },
      "dimensao_dominante": "risco",
      "justificativa": "Além das três skills, altera um classificador de escopo usado em task finalizar e pre-push. O diff precisa permitir somente cópias ligadas à fonte canônica e rejeitar caminhos mistos; seis arquivos manuais correspondem à faixa G.",
      "perfil_modelo": "prototipo pessoal",
      "effort": "alto"
    }
  },
  "documentos_herdados": [
    "docs-mentor/tarefas/abertas/TASK-CHORE-055.json",
    ".mentor/processos/tarefa.md",
    ".mentor/processos/teste.md",
    ".mentor/processos/planejamento.md",
    ".mentor/skills/planejamento/SKILL.md",
    ".mentor/nucleo.md",
    ".mentor/scripts/cobertura-incremental.ts",
    ".mentor/processos/entrega.md"
  ]
}
```

## Decisoes tomadas

- Manter as três habilidades canônicas e acrescentar orientação condicional: o armazenamento depende dos requisitos, os testes algorítmicos dependem das invariantes do domínio e contratos seguem as fronteiras reais.
- Não adicionar dependências nem criar skills paralelas. Detalhes de bibliotecas permanecem nos padrões de stack.
- Tratar dados do navegador como sujeitos a despejo e considerar migração parcial, concorrência entre abas e recuperação; não presumir sincronização ou cópia de segurança.
- Alterar `escopoExclusivoDoMentor` com allowlist para cópias geradas de skills e manifestos, condicionada à fonte canônica correspondente em `.mentor/skills/` no mesmo diff. Escopos mistos, cópias sem fonte e arquivos alheios continuam fora da dispensa.
- Validar esta melhoria com cinco testes direcionados, incluindo controles positivos e negativos, cópias regeneradas e o verificador do Mentor. A bateria/gates do produto e validação manual não se aplicam à melhoria exclusiva do Mentor.

## O que nao foi feito, e por que

- Não foram criadas skills novas, schemas executáveis ou dependências: as três competências já tinham fontes canônicas e o trabalho era adaptar sua cobertura.
- Não foram alterados código, dados, telas ou comportamento do Eu Roteirizo. Não se executaram gates completos do produto nem validação manual do app, dispensados para esta melhoria do Mentor.
- Não foi executada a suíte completa do projeto: a evidência cobre C057-1 a C057-5, o teste direcionado da tarefa, `node mentor.mjs verificar`, lint e typecheck do Mentor, proporcionais à mudança exclusiva do Mentor.

## Testes de descoberta

Os quatro critérios originais ficaram vermelhos antes da adaptação e depois passaram individualmente e em conjunto. A tentativa de `task finalizar` revelou que cópias geradas em `.agents/` e `.claude/` faziam o CLI classificar o diff como não exclusivo do Mentor. Após autorização do replanejamento, C057-5 reproduziu o falso negativo antes do ajuste e passou com a correspondência entre cópia e fonte canônica. A suíte direcionada da tarefa passou com cinco critérios aprovados; não foi repetida a finalização integrada após a correção.

## Aprendizados

- As fontes `.mentor/skills/` são as canônicas; `node mentor.mjs gerar` manteve `.agents/` e `.claude/` sincronizados e atualizou seus índices.
- A revisão leve do CLI informou “Nenhum codigo no escopo: nada a revisar” porque exclui `.md` e `docs-mentor/`; o diff completo foi conferido nesta tarefa. A política do Mentor dispensa REV independente para melhoria exclusiva do próprio Mentor.
- A edição no worktree exigiu autorização do sandbox porque o caminho do worktree está fora das raízes graváveis padrão. A execução prosseguiu no worktree correto, sem alterar a pasta principal.

## Roteiro Sugerido de Validacao Manual (Usuario)
Melhoria exclusiva do Mentor; nao altera o app. A validacao sera automatizada, sem roteiro manual de produto.

## Desfecho e Validacao Real

As três skills agora incluem, respectivamente, decisões de persistência local-first, estratégias para testar algoritmos e contratos em fronteiras internas. As recomendações existentes para modelagem relacional e APIs HTTP foram preservadas; os textos não exigem backend, IndexedDB para todo dado, Zod ou uma biblioteca de property testing. As cópias e manifestos gerados correspondem às fontes canônicas. O classificador agora reconhece as cópias `.agents/skills/` e `.claude/skills/` somente quando a skill canônica correspondente também foi alterada, e reconhece os manifestos gerados quando uma fonte canônica está no diff.

Os testes direcionados C057-1 a C057-5 passaram (cinco aprovados; cada seleção individual deixou 39 ou 40 ignorados). `node mentor.mjs verificar` aprovou as cinco famílias e reconheceu os patches locais. `npm run lint:mentor` terminou sem erros, com nove avisos preexistentes em arquivos não alterados; `npm run typecheck:mentor` passou; `git diff --check` não encontrou problemas. A primeira tentativa de `node mentor.mjs task finalizar TASK-CHORE-057` foi recusada por validação manual, memória v2 ausente e gate `testes` ausente. A memória foi acrescentada e a causa de escopo foi corrigida no classificador. A finalização integrada ainda não foi repetida após a correção, então sua resposta final permanece pendente. A tarefa segue aberta e sem commit. Não houve gates de produto, suíte completa ou validação manual do app, dispensados para melhoria exclusiva do Mentor.

Não houve mudança executável no produto, persistência real, concorrência de aplicação, UX ou comportamento de ambiente a observar. A peculiaridade operacional foi a permissão de escrita no worktree externo às raízes padrão; a autorização do sandbox foi concedida e as alterações ficaram no worktree da TASK-CHORE-057. A revisão manual do diff do classificador não encontrou achados; o comando mecânico de revisão não analisou `.mentor/scripts/`, então foram usados diretamente `npm run lint:mentor` e `npm run typecheck:mentor`.

```json mentor:memoria
{
  "resultado": "As três skills gerais do Mentor cobrem persistência local-first, testes algorítmicos e contratos em fronteiras internas. C057-1..5 passaram; o classificador vincula cópias geradas à fonte canônica e mantém escopos mistos fora da dispensa.",
  "aprendizados": [
    "Cópias geradas de skills só devem contar como escopo Mentor-only quando a fonte canônica correspondente estiver no mesmo diff; testar também cópia sem fonte, manifesto isolado e escopo com arquivo de produto.",
    "A revisão leve do CLI exclui documentação e testes em docs-mentor do escopo revisável; por isso o diff completo e os testes direcionados foram conferidos diretamente."
  ],
  "limites_conhecidos": [
    "As instruções foram protegidas por testes direcionados de conteúdo e fronteiras; sua adequação em projetos futuros depende do uso real do Mentor.",
    "C057-5 valida a regra isoladamente; a finalização integrada do CLI ainda precisa ser executada após a correção para confirmar que a dispensa opera no fluxo completo."
  ]
}
```

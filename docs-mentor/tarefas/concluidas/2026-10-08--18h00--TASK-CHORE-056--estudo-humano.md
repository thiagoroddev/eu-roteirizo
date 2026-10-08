# TASK-CHORE-056 · Planejamento: tornar explicita a analise de lacunas de habilidades

## Plano Técnico (Portão 1)

<!-- mentor:plano:inicio -->

Plano integral do Portão 1, atualizado após autorização do mantenedor para corrigir a regra de sizing e reavaliar o escopo da fatia.

```json
{
  "versao": 2,
  "muda": [
    ".mentor/skills/planejamento/SKILL.md - instruir análise explícita de cobertura, lacunas e decisão entre habilidade, padrão de stack ou processo.",
    ".mentor/processos/planejamento.md - tornar verificável o inventário de habilidades existentes, o critério para criar/adaptar e o registro da seleção no plano.",
    ".mentor/processos/tarefa.md - estimar esforço por arquivos mantidos manualmente, considerar saídas geradas separadamente e decidir divisão pela independência das entregas, com faixas sem sobreposição.",
    ".mentor/skills/revisao/SKILL.md - esclarecer como reportar habilidade ausente como achado acionável e quando recomendar criação ou adaptação.",
    ".agents/skills/planejamento/SKILL.md - cópia gerada da habilidade de planejamento.",
    ".claude/skills/planejamento/SKILL.md - cópia gerada da habilidade de planejamento.",
    ".agents/skills/revisao/SKILL.md - cópia gerada da habilidade de revisão.",
    ".claude/skills/revisao/SKILL.md - cópia gerada da habilidade de revisão.",
    ".agents/skills/.mentor-skills.json - índice gerado atualizado para as skills alteradas.",
    ".claude/skills/.mentor-skills.json - índice gerado atualizado para as skills alteradas.",
    "docs-mentor/melhorias-do-pacote.md - registrar o caso real e a correção local do Mentor conforme a regra do arquivo.",
    "docs-mentor/melhorias-do-pacote.test.ts - proteger os novos critérios contra regressão do pacote.",
    "docs-mentor/patches-do-pacote.json - registrar os arquivos normativos locais divergentes do pacote após a correção e o teste.",
    "docs-mentor/arquitetura/ADR/ADR-012.md - formalizar a decisão de sizing e divisão por entregas independentes.",
    ".agents/skills/consistencia-do-projeto/SKILL.md - cópia gerada das diretrizes extraídas das ADRs.",
    ".claude/skills/consistencia-do-projeto/SKILL.md - cópia gerada das diretrizes extraídas das ADRs.",
    "docs-mentor/skills/consistencia-do-projeto/SKILL.md - skill de projeto gerada a partir das ADRs."
  ],
  "criterios_aceite": [
    {
      "texto": "O processo e a skill de planejamento exigem avaliar as habilidades já existentes e registrar, para cada competência necessária, se ela é coberta por uma skill, padrão de stack ou processo, ou se há lacuna; criação/adaptação só é proposta quando há competência durável sem cobertura e escopo, gatilho e manutenção definidos.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > C056-1: processo e skill exigem inventário de cobertura e justificativa para adaptar/criar habilidade."
    },
    {
      "texto": "A habilidade de revisão direciona a registrar ausência de competência ou padrão relevante como achado concreto com sugestão e destino, sem criar automaticamente uma skill nem tratar toda ausência como defeito.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > C056-2: skill de revisão encaminha lacuna pertinente como achado acionável sem criação automática."
    },
    {
      "texto": "As cópias geradas das skills e seus índices apontam às fontes canônicas; o registro local do pacote contém o caso, a proteção contra regressão e os arquivos alterados.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > C056-3: cópias e índices gerados, registro de correção e registro de patch permanecem coerentes; node mentor.mjs verificar."
    },
    {
      "texto": "As faixas de esforço por arquivos mantidos manualmente não se sobrepõem; saídas geradas continuam listadas e validadas, mas não aumentam a contagem. XG reavalia divisão com base em entregas ou validações independentes e permite unidade coesa quando a justificativa fica no plano.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts > C056-4: faixas sem sobreposição, artefatos gerados fora da contagem e decisão de divisão por independência."
    },
    {
      "texto": "A decisão sobre sizing e divisão está formalizada na ADR-012, vinculada à tarefa; a habilidade de consistência do projeto foi gerada a partir dela e os registros permanecem coerentes.",
      "teste": "node mentor.mjs gerar e node mentor.mjs verificar; conferir ADR-012 e tarefa.adrs."
    }
  ],
  "pedido_original": "analisando o escopo geral desse projeto, e os detalhes das tarefas, e as ferramentas usadas, investigue quais habilidades seriam interessante ter para esse projeto, e para o mentor em qualquer projeto que ainda não tem, analise também se as existentes precisam de adaptação. certo, faça isso. pode criar um epico pra isso se precisar. aprovado. autorizo iniciar o epico conforme processos do mentor e worktree, inciar a primeira fatia, e cada planejamento precisa de autorização depois conforme processos padroes. Em 08/10/26: vc acha essa limitação de fatias por quantidade de arquivo eficiente? e 12 como limite?",
  "solucao_sugerida": "Criar e adaptar habilidades a partir do inventário do projeto e do Mentor; organizar o trabalho em épico e fatias, iniciando a primeira fatia com autorização individual de cada planejamento. No replanejamento autorizado em 08/10/26, revisar a contagem de esforço para separar arquivos mantidos de saídas geradas e decidir divisão pela independência das entregas.",
  "alternativas_profissionais": [
    {
      "pratica": "Matriz de competência e cobertura em planejamento (skills inventory / capability mapping), vinculando competências requeridas a instruções e artefatos existentes.",
      "pegaria_o_caso": "Sim. Torna visível se as habilidades investigadas no projeto e no Mentor cobrem cada competência e evita recomendar artefato novo sem lacuna demonstrada.",
      "custo": "Acrescenta uma etapa curta de inventário e manutenção da matriz; se virar catálogo duplicado de arquivos, cria divergência, então o registro deve apontar para fontes existentes e ficar no plano da tarefa."
    },
    {
      "pratica": "Descoberta por lacunas (gap analysis) com regra de decisão e gatilhos de manutenção, separando instruções reutilizáveis de convenções específicas de ferramenta e de processo.",
      "pegaria_o_caso": "Sim. Permite identificar tanto skills gerais do Mentor ainda ausentes quanto adaptações necessárias nas skills existentes sem confundir isso com padrões de stack do projeto.",
      "custo": "Exige julgamento contextual e pode gerar recomendações inconsistentes sem critério de recorrência, escopo, gatilho e responsável por manutenção."
    },
    {
      "pratica": "Planejar por entregas independentes e seus contratos/validações, usando volume de arquivos como estimativa e sinal para reavaliar, não como única regra de divisão.",
      "pegaria_o_caso": "Sim. Reconhece que cópias e índices gerados são saídas do mesmo trabalho e evita criar uma fatia sem resultado independente; preserva o alerta quando o trabalho manual passa do limite.",
      "custo": "Pede julgamento e justificativa quando uma entrega grande não pode ser dividida sem quebrar contrato ou exigir validação conjunta."
    }
  ],
  "problema_canonico": "Análise de lacunas de competências e seleção de capacidades reutilizáveis (skills/capability gap analysis); decomposição de trabalho por entregas independentes.",
  "discordancia": {
    "o_que_faria_diferente": "Manter a decisão de habilidade no plano individual e o método na skill/processo canônicos, sem criar um catálogo paralelo. Separar as adaptações gerais do Mentor das skills de domínio do projeto, que já estão em fatias distintas.",
    "o_que_preocupa": "A análise pode virar uma lista obrigatória inflada em tarefas simples ou criar uma skill para conhecimento que pertence a padrão de stack. A regra antiga também sobrepunha G e XG em 12 e contava cópias geradas como esforço independente, podendo forçar divisão artificial.",
    "o_que_existe_pronto_80_porcento": "O planejamento atual já selecionava habilidades especializadas e o processo de revisão já sugeria criar o que falta. Para sizing, não há fórmula que determine divisão só por contagem; a decomposição por entregas e validações independentes é a prática aplicável."
  },
  "impacto": "Processo transversal de planejamento, sizing/divisão de tarefas e habilidade de revisão do Mentor; cópias e índices gerados de skills e registro de divergência local do pacote. Sem alteração de código do produto.",
  "riscos": [
    "O inventário pode incentivar skills desnecessárias; mitigar exigindo lacuna durável, reutilização prevista, escopo, gatilho e custo de manutenção antes de propor criação.",
    "As cópias de skills podem divergir das fontes; regenerar pelo comando oficial e conferir igualdade.",
    "A classificação por arquivos mantidos pode ocultar risco de integração; por isso esforço também considera incerteza, acoplamento e validação, e todos os gerados continuam no escopo e na revisão.",
    "O teste de proteção pode validar apenas presença textual; cobrir comportamento das faixas, saídas geradas e critério de independência."
  ],
  "dependencias_novas": [],
  "estado_da_arte": {
    "implementacoes_consolidadas": [
      "Agent Skills open specification: formato SKILL.md e progressive disclosure, licença de implementação não aplicável ao padrão; https://agentskills.io/",
      "OpenAI Skills: descoberta por nome/descrição e workflows via SKILL.md; runtime do produto proprietário; https://developers.openai.com/plugins/concepts/skills",
      "Anthropic Claude Managed Agents Skills: skills filesystem-based e customizadas; runtime proprietário; https://platform.claude.com/docs/en/managed-agents/skills"
    ],
    "motivo_descarte": "Reutilizar formato, convenções e critérios de ativação das três referências. Não adotar um runtime/gerenciador externo: cada opção resolve empacotamento e carregamento, mas não decide a lacuna entre skill, padrão de stack ou processo e adicionaria dependência e acoplamento ao Mentor.",
    "o_que_resta_construir": "Regra local para inventariar competências necessárias, mapear cobertura existente, decidir adaptação ou criação durável com escopo/gatilho/manutenção, e registrar a habilidade escolhida no plano. Como alternativa externa nenhuma cobre isso, não há semanas de implementação economizadas a estimar."
  },
  "custo_de_oportunidade": {
    "o_que_existe_pronto": "O formato Agent Skills e os runtimes OpenAI/Anthropic cobrem empacotamento, descoberta e carregamento de instruções; as skills e o processo atuais já escolhem competências em algum nível.",
    "custo_estimado": "Zero de licença/dependência nova; implementação local pequena, restrita a texto normativo, cópias geradas e teste de proteção.",
    "dependencias_ou_infra": "Nenhuma nova. Os runtimes hospedados são descartados para preservar as fontes locais agnósticas de agente.",
    "tempo_substituido": "Nenhuma semana substituída: as opções consultadas não implementam análise de lacunas nem a decisão entre skill, padrão de stack e processo."
  },
  "decisoes_aplicaveis": {
    "motivo_ausencia": "ADRs de produto não regem a seleção das habilidades; ADR-012 formaliza a decisão de sizing do processo do Mentor.",
    "itens": [
      {
        "adr": "docs-mentor/melhorias-do-pacote.md (regra do topo)",
        "aplicacao": "Registrar caso real, arquivos, teste de proteção e patches locais do pacote conforme a regra.",
        "excecoes": null
      },
      {
        "adr": ".mentor/nucleo.md §2 e §9",
        "aplicacao": "A melhoria é exclusiva do Mentor; sem gates do produto, validação manual ou REV. A primeira fatia tem seu próprio Portão 1 antes da execução.",
        "excecoes": null
      },
      {
        "adr": "ADR-012",
        "aplicacao": "Formaliza o sizing por arquivos mantidos manualmente e a divisão de XG por entregas/validações independentes, aplicado ao processo local do Mentor.",
        "excecoes": null
      }
    ]
  },
  "reuso": {
    "existentes": [
      ".mentor/skills/planejamento/SKILL.md já requer seleção de habilidades especializadas.",
      ".mentor/processos/planejamento.md já requer listar habilidades de execução em plano.habilidades.execucao.",
      ".mentor/skills/revisao/SKILL.md já orienta sugerir criação quando uma habilidade buscada não aparece.",
      "node mentor.mjs gerar e as cópias de skills em .agents/skills/ e .claude/skills/.",
      "docs-mentor/melhorias-do-pacote.test.ts e node mentor.mjs patch registrar."
    ],
    "novos": [],
    "motivo_sem_reuso": null
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Planejamento individual de uma fatia de épico; método obrigatório pelo núcleo §9.",
        "origem": ".mentor/skills/planejamento/SKILL.md"
      }
    ],
    "execucao": [
      {
        "nome": "revisao",
        "motivo": "A tarefa adapta a skill que rege a revisão de mudanças e precisa preservar seu processo.",
        "origem": ".mentor/skills/revisao/SKILL.md"
      },
      {
        "nome": "test-design",
        "motivo": "Projetar testes de proteção que diferenciem as regras de cobertura e a decisão de criar/adaptar habilidade.",
        "origem": ".mentor/skills/test-design/SKILL.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": "Moderada",
      "dimensao_dominante": "incerteza",
      "justificativa": "A necessidade geral está delimitada, mas é preciso distinguir práticas de authoring de skills da análise de lacunas que esta tarefa define.",
      "perfil_modelo": "geral",
      "effort": "medio"
    },
    "execucao": {
      "complexidade": "Alta",
      "dimensao_dominante": "acoplamento",
      "justificativa": "A mudança afeta 17 caminhos declarados: sete documentos/fontes mantidos manualmente e dez saídas geradas ou atualizadas por comandos. O esforço G usa a contagem das sete entradas mantidas, com revisão explícita das saídas geradas.",
      "perfil_modelo": "geral de alta capacidade",
      "effort": "alto"
    }
  },
  "proporcionalidade": "Pediram investigar e evoluir habilidades adequadas ao projeto e ao Mentor. Esta fatia estabelece o método de cobertura, orienta a revisão, corrige a regra de sizing e formaliza a decisão em ADR-012. As 17 entradas em muda incluem dez saídas geradas/atualizadas automaticamente, que permanecem declaradas e verificadas mas não aumentam a contagem de esforço; sete fontes/documentos/teste/ADR editados manualmente correspondem a G/G. A regra manda reavaliar divisão a partir de 12 arquivos manuais, usando independência das entregas como critério, e exige justificar unidade coesa. Não há catálogo ou infraestrutura nova.",
  "restricoes_reavaliadas": [
    {
      "restricao": "XG (12+ arquivos) exige divisão automática antes de executar, sem distinguir arquivos gerados ou entregas coesas (processos/tarefa.md)",
      "onde_foi_escrita": ".mentor/processos/tarefa.md (e skill planejamento: XG exige divisao antes de executar)",
      "o_que_elimina_nesta_tarefa": "A regra atual força divisão pelo total de caminhos e sobrepõe G=5–12 com XG=12+. Nesta fatia, as dez saídas geradas/atualizadas não representam decisões independentes; a nova regra exclui saídas determinísticas da contagem, mantém todas no plano e exige reavaliar divisão pela independência de entregas e validações.",
      "reconfirmada": false,
      "porque": "O mantenedor autorizou revisar a regra em 08/10/26 após o caso concreto da TASK-CHORE-056. O esforço foi recalculado como G/G por sete arquivos mantidos manualmente; a faixa XG será preservada como gatilho de reavaliação, não de divisão automática."
    }
  ],
  "meio_de_validacao": {
    "tipo": "testes_automatizados",
    "porque_nao_automatizado": null,
    "roteiro": null,
    "artefato": null,
    "casos": null
  },
  "composicao": {
    "o_que_esta_fatia_entrega": "Entrega o critério reutilizável para mapear competências às skills e padrões existentes, reconhecer lacunas e decidir com justificativa entre reutilizar, adaptar ou propor habilidade nova; alinha a habilidade de revisão; e estabelece sizing sem sobreposição que considera arquivos mantidos, declara saídas geradas e avalia divisão pela independência das entregas. As fatias seguintes aplicam a análise de habilidades a capacidades gerais e ao domínio de roteirização.",
    "a_direcao_se_mantem": true,
    "porque": "A direção se mantém: o levantamento anterior identificou lacunas tanto no método do Mentor quanto nas capacidades gerais e de domínio deste projeto; esta fatia transforma a análise em prática recorrente antes de aplicar as demais."
  }
}
```

<!-- mentor:plano:fim -->

## Decisoes tomadas
O plano reavaliado distingue sete arquivos mantidos manualmente de dez caminhos gerados/registrados automaticamente, formaliza a decisão na ADR-012 e inclui a habilidade de consistência gerada a partir dela. As faixas P/M/G/XG não se sobrepõem; XG exige analisar a divisão pelas entregas e validações independentes, com justificativa quando o trabalho é coeso.

## O que nao foi feito, e por que
As habilidades gerais e de domínio continuam nas fatias seguintes do épico.

## Testes de descoberta
O caso da geração mostrou que cópias e índices mudam junto com as fontes sem exigir decisões independentes. C056-4 protege a contagem e a regra de divisão, além de C056-1 a C056-3 para cobertura, revisão e integridade dos registros.

## Aprendizados
O comando de geração atualiza também os índices .mentor-skills.json; esses caminhos devem continuar listados e conferidos, embora não contem como arquivos mantidos manualmente para estimar esforço.

## Roteiro Sugerido de Validacao Manual (Usuario)
Não se aplica à fatia planejada: ela altera apenas instruções e registros do Mentor, sem comportamento de produto para validação manual.

## Desfecho e Validacao Real
C056-1 a C056-4 passaram nos testes direcionados. A ADR-012 formaliza a decisão sobre sizing e divisão por entregas independentes, e o comando node mentor.mjs gerar produziu a habilidade de consistência do projeto. O gate completo de testes passou: 163 arquivos e 1.798 testes (`docs-mentor/.evidencias/logs/TASK-CHORE-056-testes-1791491626333.log`). `node mentor.mjs verificar` aprovou as cinco famílias e reconheceu 26 patches locais válidos. `git diff --check` não apontou problemas. A tarefa altera somente instruções e registros do Mentor; validação manual do produto não se aplica. O uso da geração confirmou que os índices `.mentor-skills.json` também são atualizados e precisam permanecer no escopo e na conferência do diff, ainda que não contem como arquivos mantidos manualmente.

```json mentor:memoria
{
  "resultado": "Ajustadas as regras de sizing/divisão de tarefas e a análise de cobertura e lacunas de habilidades no planejamento e na revisão do Mentor.",
  "aprendizados": [
    "As cópias e os índices .mentor-skills.json são atualizados pela geração e devem continuar no escopo e na conferência.",
    "A suíte completa passou com 163 arquivos e 1.798 testes; os testes direcionados C056-1 a C056-4 também passaram."
  ],
  "limites_conhecidos": [
    "Esta fatia define o método; a investigação e adaptação das habilidades gerais e específicas do domínio continuam nas próximas fatias do épico."
  ]
}
```

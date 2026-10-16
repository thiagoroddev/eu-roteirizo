# TASK-CHORE-058 · Criar habilidades gerais de seguranca, privacidade e observabilidade

<!-- mentor:plano:inicio -->
## Plano tecnico completo para o Portao 1

O bloco abaixo preserva integralmente o contrato de plano apresentado para aprovacao.

<pre>
{
  "versao": 2,
  "muda": [
    ".mentor/skills/seguranca-privacidade/SKILL.md — nova fonte canônica com orientação reutilizável de segurança e privacidade, aplicabilidade por contexto, limites legais e referências oficiais e proteção do contexto quando um agente de IA processa conteúdo não confiável.",
    ".mentor/skills/observabilidade-logs/SKILL.md — nova fonte canônica para logs, métricas, traces, diagnósticos, privacidade da telemetria e alertas acionáveis.",
    ".mentor/scripts/revisao-incremental.ts — incluir os dois nomes em HABILIDADES_DE_REVISAO, com sinais de caminho específicos; normalizar maiúsculas e camelCase para reconhecer arquivos como graphDiagnostics.ts sem falsos positivos como CatalogTable.tsx.",
    ".mentor/processos/revisao.md — bloco gerado pela função canônica tabelaDasAreasDeRevisao(); a atualização local não roda mentor manifesto, pois esse comando recalcula manifesto.json e altera a base do registro de patches.",
    ".agents/skills/seguranca-privacidade/SKILL.md — cópia gerada da fonte canônica.",
    ".agents/skills/observabilidade-logs/SKILL.md — cópia gerada da fonte canônica.",
    ".agents/skills/.mentor-skills.json — índice gerado atualizado.",
    ".claude/skills/seguranca-privacidade/SKILL.md — cópia gerada da fonte canônica.",
    ".claude/skills/observabilidade-logs/SKILL.md — cópia gerada da fonte canônica.",
    ".claude/skills/.mentor-skills.json — índice gerado atualizado.",
    "docs-mentor/melhorias-do-pacote.md — registrar a lacuna observada, a mudança local, arquivos, teste e trabalho futuro no pacote.",
    "docs-mentor/melhorias-do-pacote.test.ts — teste C058 para seleção contextual das skills, cobrindo sinais positivos e negativos.",
    "docs-mentor/patches-do-pacote.json — registrar as divergências locais do pacote v0.16.0 pelo comando oficial."
  ],
  "criterios_aceite": [
    {
      "texto": "As duas skills têm escopos distintos e descrições discriminantes. Segurança e privacidade tratam ameaças, limites de confiança, permissões, segredos e ciclo de dados pessoais; observabilidade trata sinais e diagnóstico operacional. Ambas respeitam as decisões do projeto, não presumem conformidade legal e não obrigam provedor ou dependência. Quando um agente de IA participa, a orientação também minimiza o contexto e trata arquivos, páginas e saídas externas como dados não confiáveis, sem expor segredos.",
      "teste": "Revisão técnica das duas fontes; node mentor.mjs verificar valida frontmatter, cópias e índices."
    },
    {
      "texto": "task revisar carrega seguranca-privacidade em caminhos fortes de identidade, acesso, segredo, privacidade, armazenamento de dados ou logs; carrega observabilidade-logs em logs, telemetry, tracing, metrics, monitoring ou diagnostics; mudanças sem sinal relacionado não carregam essas skills.",
      "teste": "docs-mentor/melhorias-do-pacote.test.ts &gt; C058-1: seleção contextual com casos positivos e negativos, incluindo manifestStorage.ts, graphDiagnostics.ts e CatalogTable.tsx."
    },
    {
      "texto": "As cópias de Codex e Claude e a tabela gerada de revisão acompanham as fontes; a entrada Corrigidas aqui e o registro de patches apontam para o teste e os arquivos desta tarefa.",
      "teste": "node mentor.mjs gerar; atualização do bloco por tabelaDasAreasDeRevisao(); npm run test:mentor -- -t C058; node mentor.mjs verificar."
    }
  ],
  "pedido_original": "prossiga (retomar o épico TASK-CHORE-055 pela próxima fatia pendente TASK-CHORE-058, com aprovação individual do plano antes da execução)",
  "solucao_sugerida": "A fatia já registrada propõe criar habilidades gerais de segurança e privacidade e de observabilidade e logs, acionadas quando o contexto ou os caminhos tocados indicarem pertinência.",
  "alternativas_profissionais": [
    {
      "pratica": "Reutilizar somente .mentor/guia/09-seguranca.md e a skill github-ci existente, sem criar skills gerais.",
      "pegaria_o_caso": "Cobre controles específicos já definidos pelo projeto e configuração de segurança do GitHub, mas não fornece uma orientação carregável e reutilizável em outros projetos nem separa observabilidade de segurança da plataforma.",
      "custo": "Evita novos arquivos, mas mantém a lacuna que motivou o épico e obriga cada planejamento a reconstruir a seleção e as referências."
    },
    {
      "pratica": "Criar uma única skill combinada de segurança, privacidade e observabilidade.",
      "pegaria_o_caso": "Reúne preocupações conectadas, especialmente o risco de vazamento por logs, mas seus gatilhos diferem: autenticação e autorização não exigem sempre telemetria, e mudanças de métricas não exigem sempre revisão de segurança completa.",
      "custo": "Menos arquivos, porém carrega contexto irrelevante em mais tarefas e dificulta descrições e seletores precisos."
    },
    {
      "pratica": "Criar duas skills coesas, referenciando padrões oficiais aplicáveis e usando o seletor de caminhos que já existe.",
      "pegaria_o_caso": "Atende ao contrato da Fatia 3 do épico, mantém segurança/privacidade e observabilidade distintas, e usa o mecanismo de seleção e geração existente sem criar runtime ou dependência.",
      "custo": "Mantém duas fontes canônicas e seus acionadores; cópias e índices são gerados, e o teste protege a seleção positiva e negativa."
    }
  ],
  "problema_canonico": "Lacuna de competência reutilizável em secure software development, privacy engineering e observabilidade de software (logs, métricas e traces), somada a roteamento contextual de skills.",
  "discordancia": {
    "o_que_faria_diferente": "Manteria as duas skills separadas, com descrição curta e acionamento somente por contexto declarado no plano ou por caminhos de alta confiança. Não faria carga global nem ampliaria a skill github-ci.",
    "o_que_preocupa": "Sinais muito amplos elevam custo de contexto e tornam a revisão ruidosa; orientação genérica pode ser confundida com regra legal universal; telemetria pode vazar dado pessoal ou criar custo sem responder a uma pergunta operacional.",
    "o_que_existe_pronto_80_porcento": "O guia .mentor/guia/09-seguranca.md já cobre regras locais do Eu Roteirizo, a skill github-ci cobre proteções do GitHub, e NIST/OWASP/OpenTelemetry oferecem referências especializadas. Nenhum deles implementa a seleção contextual de skills agnóstica de projeto que falta ao Mentor."
  },
  "impacto": "Somente no Mentor: catálogo de skills, seleção carregada por task revisar e cópias geradas para Codex/Claude; registro local de melhoria e teste do pacote. Nenhum código de produto, dado persistido, gate ou infraestrutura de observabilidade será alterado.",
  "riscos": [
    "Gatilhos amplos carregam orientação sem pertinência e aumentam tokens; limitar a sinais de caminho claros, testar negativos e manter seleção explícita no plano para contexto que nomes de arquivo não revelam.",
    "Skills duplicam o guia local ou a skill github-ci; delimitar a skill como orientação geral e remeter ao contexto e aos padrões de stack do projeto.",
    "Orientação jurídica ou de conformidade pode ser incorreta fora da jurisdição; tratar lei, fundamento e certificação como decisões do projeto, citar fontes oficiais e não afirmar conformidade sem evidência.",
    "Logs e traces podem reter segredos, identificadores pessoais ou dados de alta cardinalidade; incorporar minimização, redação na origem, acesso, retenção, custo e testes proporcionais.",
    "Cópias geradas podem divergir das fontes; regenerar e verificar os destinos e índices.",
    "Conteúdo malicioso em arquivos, páginas ou saídas de ferramentas pode tentar direcionar o agente ou expor dados; tratar essas fontes como dados, limitar contexto e conferir o diff resultante."
  ],
  "dependencias_novas": [],
  "estado_da_arte": {
    "implementacoes_consolidadas": [
      "NIST SP 800-218 SSDF 1.1: práticas de desenvolvimento seguro integráveis a ciclos de desenvolvimento; documento oficial de orientação, não pacote de software nem runtime. Aplicar como referência geral, sem alegar conformidade automática. Referência: https://csrc.nist.gov/pubs/sp/800/218/final.",
      "NIST Privacy Framework: estrutura de gestão de risco de privacidade; documento de orientação sem força de lei segundo a própria página oficial. Usar como referência e confirmar a versão vigente no momento da tarefa. Referência: https://www.nist.gov/privacy-framework/privacy-framework.",
      "OWASP ASVS 5.0.0 e Secure Code Review Cheat Sheet: requisitos e método de verificação de aplicações web; conteúdo do projeto ASVS sob CC BY-SA 4.0. Referência opcional para tarefas web, sem copiar o catálogo nem impor escopo web a todo projeto. Referência: https://owasp.org/projects/asvs; o conteúdo do projeto ASVS está sob CC BY-SA 4.0.",
      "OWASP Logging Cheat Sheet e OpenTelemetry Signals: orientações de logging de aplicação e vocabulário de logs, métricas e traces. Serão referências; não serão adicionados SDK, collector ou backend. Referências: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html e https://opentelemetry.io/docs/concepts/signals/.",
      "OWASP Secure Coding with AI Cheat Sheet: referência opcional para riscos específicos de desenvolvimento assistido por agentes; não implica instalar ou alterar ferramentas de IA. Referência: https://cheatsheetseries.owasp.org/cheatsheets/Secure_Coding_with_AI_Cheat_Sheet.html."
    ],
    "motivo_descarte": "As referências são padrões e documentação, não ferramentas substitutas para skills nem para o seletor local. Não adotar scanner, agente de telemetria, SDK ou backend: isso mudaria a arquitetura do produto e não resolveria a lacuna de orientação do Mentor. As fontes serão apontadas por links; não haverá cópia extensa de conteúdo de terceiros. A orientação OWASP para desenvolvimento com IA será citada de modo condicional, sem criar uma terceira skill nem ampliar permissões do agente.",
    "o_que_resta_construir": "Duas instruções curtas e agnósticas de projeto, seus sinais de carregamento na revisão leve e um teste local de seleção. Reuso do mecanismo de HABILIDADES_DE_REVISAO, geração e verificação existentes."
  },
  "custo_de_oportunidade": {
    "o_que_existe_pronto": "NIST SSDF, NIST Privacy Framework, OWASP ASVS, OWASP Logging e OpenTelemetry cobrem práticas e vocabulário; guia 09 e github-ci já cobrem parte das regras deste projeto.",
    "custo_estimado": "Sem licença ou dependência de software adicionada. As referências são documentação/padrões, não implementações de código que substituam esta tarefa.",
    "dependencias_ou_infra": "Nenhuma. Não haverá fornecedor, SDK, serviço, scanner ou pipeline novo.",
    "tempo_substituido": "Nenhuma semana de implementação de produto é substituída: os materiais existentes não fornecem skills portáteis nem integração com o seletor do Mentor. A implementação local fica limitada às instruções, sinais e verificação descritos."
  },
  "decisoes_aplicaveis": {
    "motivo_ausencia": "Não há ADR de produto aplicável: a mudança não altera arquitetura ou dependências do produto. O contexto N2 declara tratamento atual de dado pessoal, e .mentor/guia/09-seguranca.md continua sendo a regra local; .mentor/nucleo.md §§2, 6 e 9 delimitam autorização, reporte de riscos e fontes normativas. ADR-012 rege apenas dimensionamento e divisão.",
    "itens": [
      {
        "adr": "ADR-012",
        "aplicacao": "Contar seis arquivos mantidos manualmente; listar e validar separadamente as sete saídas geradas. A divisão depende de entregas ou validações independentes, não da contagem bruta. O contrato do épico já reúne as duas skills e o seletor comum.",
        "excecoes": null
      }
    ]
  },
  "reuso": {
    "existentes": [
      ".mentor/guia/09-seguranca.md contém controles e decisões específicos do Eu Roteirizo, inclusive privacidade de dados pessoais; não será copiado para a skill geral.",
      ".mentor/skills/github-ci/SKILL.md cobre configuração de segurança e CI do GitHub; não cobre segurança da aplicação agnóstica de plataforma nem observabilidade.",
      ".mentor/scripts/revisao-incremental.ts já possui AREAS_DE_REVISAO para segurança e privacidade, HABILIDADES_DE_REVISAO por caminho e geração da tabela em .mentor/processos/revisao.md.",
      "node mentor.mjs gerar e node mentor.mjs verificar mantêm cópias e índices de skills em .agents/skills/ e .claude/skills/.",
      ".mentor/skills/planejamento/SKILL.md e .mentor/processos/planejamento.md fazem análise de lacunas; TASK-CHORE-056 concluiu esse critério.",
      ".mentor/skills/test-design/SKILL.md e docs-mentor/melhorias-do-pacote.test.ts já oferecem o lugar e o método para testar os novos sinais."
    ],
    "novos": [
      {
        "artefato": "Skill geral de segurança e privacidade, com orientação segura por contexto e limites de aplicabilidade.",
        "local": ".mentor/skills/seguranca-privacidade/SKILL.md",
        "motivo": "Competência durável e acionável em projetos distintos, ausente no catálogo; distinta do guia local e da skill GitHub."
      },
      {
        "artefato": "Skill geral de observabilidade e logs, com seleção proporcional de sinais e controles de privacidade/custo.",
        "local": ".mentor/skills/observabilidade-logs/SKILL.md",
        "motivo": "Competência durável e acionável em implementação e diagnóstico, ausente no catálogo; seus gatilhos diferem dos de segurança."
      }
    ],
    "motivo_sem_reuso": null
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Planejamento individual de uma fatia de épico, conforme núcleo §9 e TASK-CHORE-056.",
        "origem": ".mentor/skills/planejamento/SKILL.md"
      }
    ],
    "execucao": [
      {
        "nome": "test-design",
        "motivo": "Projetar seleção discriminatória por caminho, incluindo casos positivos, negativos e camelCase sem falsos positivos.",
        "origem": ".mentor/skills/test-design/SKILL.md"
      },
      {
        "nome": "seguranca-privacidade",
        "motivo": "Skill nova produzida nesta tarefa para orientar análise de ameaças e dados pessoais em projetos; seu texto será delimitado pelo contexto e por referências oficiais.",
        "origem": ".mentor/skills/seguranca-privacidade/SKILL.md"
      },
      {
        "nome": "observabilidade-logs",
        "motivo": "Skill nova produzida nesta tarefa para orientar instrumentação e diagnóstico sem impor fornecedor nem expor dados.",
        "origem": ".mentor/skills/observabilidade-logs/SKILL.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": "Moderada",
      "dimensao_dominante": "incerteza",
      "justificativa": "A lacuna e os padrões relevantes foram identificados; o julgamento principal é delimitar instruções e sinais úteis em qualquer projeto sem duplicar regras locais ou carregar contexto excessivo.",
      "perfil_modelo": "geral",
      "effort": "medio"
    },
    "execucao": {
      "complexidade": "Moderada",
      "dimensao_dominante": "acoplamento",
      "justificativa": "Duas fontes de skill alimentam o mesmo seletor, cópias e tabela geradas, teste local e registro do pacote. O acoplamento é local e já tem mecanismo existente; não há código do produto nem dependências.",
      "perfil_modelo": "geral",
      "effort": "medio"
    }
  },
  "proporcionalidade": "Pediram duas competências gerais identificadas na análise do épico; proponho duas fontes pequenas e separadas, sinais de caminho no seletor existente, cópias geradas, um teste discriminatório e o registro local exigido para alterações do pacote. Isso corresponde ao tamanho porque as competências têm gatilhos diferentes mas compartilham geração, revisão e evidência; seis arquivos mantidos manualmente classificam o trabalho como G, sem alcançar XG e sem benefício em criar tarefas ou infraestrutura extras. As sete saídas geradas ficam declaradas, mas fora da contagem de esforço conforme ADR-012.",
  "restricoes_reavaliadas": [
    {
      "restricao": "Fatia 3 do épico agrupa segurança/privacidade e observabilidade/logs; a ADR-012 manda avaliar divisão pela independência de entregas e validações.",
      "onde_foi_escrita": "docs-mentor/tarefas/abertas/TASK-CHORE-055.json &gt; plano_do_epico.contrato_entre_fatias; docs-mentor/arquitetura/ADR/ADR-012.md.",
      "o_que_elimina_nesta_tarefa": "Criar duas tarefas novas apenas porque são duas skills, apesar de compartilharem seletor, geração, registro e validação.",
      "reconfirmada": true,
      "porque": "Mantenho a fatia coesa: os sinais são independentes dentro do mesmo seletor, mas ambos passam pela mesma geração e por testes positivos/negativos; nenhuma entrega tem infraestrutura própria. Seis arquivos mantidos são G e ficam abaixo do limiar XG."
    },
    {
      "restricao": "Uma skill nova só se justifica por competência durável, recorrente, com gatilho distinguível e sem cobertura existente.",
      "onde_foi_escrita": ".mentor/processos/planejamento.md §3; .mentor/skills/planejamento/SKILL.md; concluído em TASK-CHORE-056.",
      "o_que_elimina_nesta_tarefa": "Adaptar github-ci para cobrir segurança de aplicação/privacidade ou criar uma skill combinada que carregaria observabilidade em revisões de autenticação e vice-versa.",
      "reconfirmada": true,
      "porque": "O guia 09 é local e github-ci é específico da plataforma. As duas competências se repetem entre projetos e seus sinais são distinguíveis; cada skill terá descrição própria, limites e seleção por contexto."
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
    "o_que_esta_fatia_entrega": "A Fatia 3 do TASK-CHORE-055 acrescenta duas capacidades gerais ausentes — segurança/privacidade e observabilidade/logs — ao catálogo local e à revisão leve, acionadas por contexto explícito ou sinais de caminho confiáveis. Ela reutiliza o critério de lacunas da Fatia 1/TASK-CHORE-056, as adaptações gerais da Fatia 2/TASK-CHORE-057 e deixa a Fatia 4/TASK-CHORE-059 com as skills de domínio e a confiabilidade de habilidades declaradas.",
    "a_direcao_se_mantem": true,
    "porque": "TASK-CHORE-056, TASK-CHORE-057 e TASK-CHORE-059 concluíram partes coerentes do contrato; a lacuna desta fatia continua aberta. A dependência declarada em TASK-CHORE-056 está concluída. O inventário confirmou skill de segurança/privacidade ausente e seleção de skills limitada a nomes de arquivo; o plano adiciona orientação e sinais estreitos sem alterar o produto."
  }
}
</pre>
<!-- mentor:plano:fim -->

## Decisoes tomadas

- Mantive as duas habilidades separadas porque os caminhos que as acionam e as perguntas que respondem são diferentes.
- Normalizei camelCase e usei limites de palavra nos sinais para reconhecer `graphDiagnostics.ts` e evitar falso positivo em `CatalogTable.tsx`.
- `node mentor.mjs gerar` atualizou cópias e índices. A tabela de revisão foi renderizada por `tabelaDasAreasDeRevisao()`; `node mentor.mjs manifesto` não foi usado porque recalcularia `.mentor/manifesto.json` e mudaria a base de comparação dos patches locais.
- Preservei as entradas históricas de patches e anexei as quatro entradas desta tarefa no fim do arquivo para que a verificação considere os digests atuais.

## O que nao foi feito, e por que

- Não foram alterados produto, provedor de telemetria, dependências, infraestrutura ou regras jurídicas.
- Não corrigi nesta fatia a duplicação histórica de registros de patch: `registrarPatch` substitui a primeira ocorrência do caminho, enquanto a verificação usa a última. Registrei o achado em “Anotadas” para planejamento separado no pacote.

## Testes de descoberta

- C058-1 confirma os sinais camelCase de `manifestStorage.ts`, `authenticateUser.ts`, `graphDiagnostics.ts` e `routeMetrics.ts`, e que `CatalogTable.tsx` e `RouteTable.tsx` não carregam as novas habilidades.
- C058-2 confirma as fontes, cópias, índices, tabela, vínculo dos patches desta tarefa e preservação dos vínculos históricos de CHORE-044 e RF-091.

## Aprendizados

- A geração de vistas e cópias por `gerar` não regenera a tabela de `processos/revisao.md`; essa tabela depende da função canônica e deve ser atualizada sem recalcular o manifesto local.
- O registro de patches contém mais de uma ocorrência para alguns caminhos históricos; até corrigir o comando, confirmar a ordem e preservar os registros anteriores antes de atualizar um digest.

## Roteiro Sugerido de Validacao Manual (Usuario)
Nao se aplica: a tarefa altera somente o Mentor, os registros de pacote e as copias das skills; nao altera produto ou interface.

## Desfecho e Validacao Real

- `npm run test:mentor -- -t C058`: passou (2 testes; 46 demais testes ignorados pelo filtro).
- `node mentor.mjs verificar`: APROVADO, com 34 patches locais reconhecidos e válidos.
- `git diff --check`: passou.
- Os testes observaram a seleção das habilidades nos caminhos previstos e ausência de seleção nos dois nomes de tabela. Não houve validação manual de produto nem gates de produto: a mudança é exclusiva do Mentor, como permite o núcleo §2.
- Ambiente: worktree `task/TASK-CHORE-058`, Node v26.10.0. A atualização da tabela e a ordenação dos registros de patch foram feitas preservando o manifesto e o histórico local.
- Conclusão: as duas habilidades, os seletores, as cópias, a tabela, os testes e o registro local estão implementados e verificados. A tarefa permanece aberta para o Portão 2; nada foi finalizado, commitado ou enviado.

```json mentor:memoria
{
  "resultado": "As habilidades de segurança/privacidade e observabilidade/logs foram criadas, acionadas por sinais de caminho normalizados, copiadas para Codex e Claude, listadas na tabela de revisão e registradas como patches locais. C058 passou e mentor verificar foi aprovado.",
  "aprendizados": [
    "mentor gerar atualiza cópias e índices, mas a tabela de revisão depende da função canônica tabelaDasAreasDeRevisao(); não rodar mentor manifesto no projeto porque ele recalcula a base local dos patches.",
    "Nomes camelCase precisam ser normalizados e sinais devem respeitar limites de palavra para evitar falsos positivos como log dentro de catalog.",
    "O registro de patch tem entradas históricas repetidas por caminho; patch registrar substitui a primeira enquanto a verificação usa a última. Preservar o histórico e registrar esse defeito para correção separada."
  ],
  "limites_conhecidos": [
    "A validação automatizada foi focada nos dois testes C058; 46 outros testes foram filtrados e a suíte completa não foi executada.",
    "Não foram executados gates de produto nem validação manual porque a mudança é exclusiva do Mentor.",
    "O acionamento automático depende de nomes de caminhos; contexto que não aparece no caminho continua dependendo das habilidades declaradas no plano."
  ]
}
```

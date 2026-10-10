# TASK-RF-097 · Unificar preparação dos provedores e identidade da malha entre CLI e worker

## Portão 1 · Plano aprovado

Em 10/10/2026, após revisar o escopo da C2a e sua separação da C2b, o mantenedor autorizou prosseguir. Esta autorização cobre a preparação compartilhada entre CLI e worker, o fingerprint topológico versionado e as contraprovas descritas abaixo.

<!-- mentor:plano:inicio -->

## Plano de engenharia aprovado

Cópia integral do plano estruturado registrado em `TASK-RF-097.json`:

```json
{
  "versao": 2,
  "muda": [
    "__utilidades-back-office__/routing-lab/providers/prepareLabRun.ts",
    "__utilidades-back-office__/routing-lab/providers/prepareLabRun.test.ts",
    "__utilidades-back-office__/routing-lab/core/manifest.ts",
    "__utilidades-back-office__/routing-lab/core/manifest.test.ts",
    "__utilidades-back-office__/routing-lab/node/run.ts",
    "__utilidades-back-office__/routing-lab/node/run.test.ts",
    "__utilidades-back-office__/routing-lab/browser/lab.worker.ts",
    "__utilidades-back-office__/routing-lab/browser/lab.worker.test.ts",
    "__utilidades-back-office__/routing-lab/README.md",
    "docs-mentor/tarefas/abertas/TASK-BG-075.md",
    ".mentor-saidas/routing-lab/TASK-RF-097/"
  ],
  "criterios_aceite": [
    {
      "texto": "CLI e worker usam a mesma preparação para ancorar o cenário e construir os provedores, consumindo a configuração efetiva da C1.",
      "teste": "__utilidades-back-office__/routing-lab/providers/prepareLabRun.test.ts"
    },
    {
      "texto": "A preparação Valhalla recebe os mesmos pontos efetivos em ambos os adaptadores, incluindo extremos e a rota de referência, e preserva as opções de costing selecionadas.",
      "teste": "__utilidades-back-office__/routing-lab/node/run.test.ts e __utilidades-back-office__/routing-lab/browser/lab.worker.test.ts"
    },
    {
      "texto": "O fingerprint local muda quando mudam arestas dirigidas ou restrições de conversão, e permanece igual para grafos semanticamente idênticos inseridos em ordens diferentes.",
      "teste": "__utilidades-back-office__/routing-lab/core/manifest.test.ts"
    },
    {
      "texto": "A preparação não altera a quantidade de pacotes nem cria pontos por pacote: o controle de cinco pacotes no mesmo endereço continua representando três pontos.",
      "teste": "__utilidades-back-office__/routing-lab/providers/prepareLabRun.test.ts"
    }
  ],
  "pedido_original": "Continuidade da iniciativa TASK-BG-075 após a mesclagem da PR #81; avançar a próxima fatia C2.",
  "solucao_sugerida": "C2a: extrair a preparação compartilhada dos provedores e fortalecer a identidade da malha local. Persistência de eventos NDJSON e captura detalhada HTTP/matriz serão refinadas como fatia posterior C2b.",
  "problema_canonico": "Paridade de adaptadores e proveniência de execução em sistemas de roteamento.",
  "alternativas_profissionais": [
    {
      "pratica": "Manter a criação de provedores separada no CLI e no worker, cobrindo cada ramo com testes próprios.",
      "pegaria_o_caso": "Ainda deixaria divergências como o conjunto de pontos Valhalla e a fonte de semáforos serem resolvidas de forma diferente.",
      "custo": "Duplica regras de preparação e torna a equivalência dependente de disciplina manual."
    },
    {
      "pratica": "Executar o CLI por meio do Web Worker com DOM simulado.",
      "pegaria_o_caso": "Compartilharia a seleção dos provedores, mas acoplaria a automação Node ao protocolo de apresentação e a um ambiente DOM artificial.",
      "custo": "Aumenta a superfície e não fornece uma fonte de verdade headless para preparação."
    },
    {
      "pratica": "Extrair uma fábrica headless compartilhada e mantê-la independente dos adaptadores de I/O.",
      "pegaria_o_caso": "Garante que ambos recebam cenário ancorado, grafo/fingerprint, sinais e provedores com as mesmas opções.",
      "custo": "Exige contraprovas de rede falsa e um contrato claro para os metadados ainda indisponíveis do Valhalla remoto."
    }
  ],
  "discordancia": {
    "o_que_faria_diferente": "Manter esta fatia em preparação e identidade do grafo; implementar o journal incremental HTTP/matriz em C2b após estabilizar essa fronteira.",
    "o_que_preocupa": "Atualizar o fingerprint altera a comparação com manifestos antigos; a versão precisa ser explícita, e não se deve alegar versão de tiles ou proveniência remota que o Valhalla não expõe.",
    "o_que_existe_pronto_80_porcento": "executeLabRun e resolveExecutionConfiguration já são compartilhados; assignVehicleAnchors, collectScenarioPoints, provedores, fetchTrafficSignals e hash SHA-256 já existem e podem ser compostos."
  },
  "estado_da_arte": {
    "implementacoes_consolidadas": [
      "Fábrica headless compartilhada entre adaptadores de execução.",
      "Fingerprint determinístico sobre uma representação canônica das entradas relevantes."
    ],
    "motivo_descarte": "Não há necessidade de novo serviço, framework, pacote ou mecanismo DOM.",
    "o_que_resta_construir": "Uma preparação canônica que cubra local, local-time e Valhalla e uma serialização de grafo que inclua coordenadas, adjacências dirigidas e restrições de conversão."
  },
  "custo_de_oportunidade": {
    "o_que_existe_pronto": "Resolvedor C1, provedores atuais, coleta de pontos, ancoragem e helper SHA-256.",
    "custo_estimado": "G; uma fronteira compartilhada mais os dois adaptadores e contraprovas de identidade do grafo.",
    "dependencias_ou_infra": "Nenhuma nova. Testes usam providers fake e respostas HTTP determinísticas.",
    "tempo_substituido": "Reduzir divergência e diagnóstico manual entre worker e CLI; a captura incremental de logs virá depois desta fatia."
  },
  "impacto": "Ferramenta interna do routing-lab. Alinha preparação de provedores entre browser/worker e Node/CLI e muda a semântica do fingerprint local de coordenadas para identidade topológica versionada. Não muda algoritmos, ranking, agrupamento ou o app de produção.",
  "riscos": [
    "Fingerprint novo não deve ser comparado como equivalente aos fingerprints v1 de manifestos históricos.",
    "A identidade do grafo local não informa versão de tiles, dados remotos ou HTTP do Valhalla; essa proveniência permanece pendente.",
    "Alinhamento da preparação pode alterar a quantidade de chamadas externas; testes precisam contar payloads/pontos e usar rede fake.",
    "A refatoração não pode reinterpretar endereço + número nem transformar cinco pacotes em cinco marcadores."
  ],
  "dependencias_novas": [],
  "proporcionalidade": "G: dez arquivos mantidos (fábrica, testes, dois adaptadores, fingerprint e documentação) mais saída de evidências. ADR-012 permite manter a fatia coesa porque paridade e identidade são uma única preparação/proveniência; journal incremental, captura HTTP/matriz e UI ficam em C2b para evitar uma tarefa XG.",
  "restricoes_reavaliadas": [
    {
      "restricao": "Preservar um ponto por endereço rua + número; pacotes permanecem individualizados.",
      "onde_foi_escrita": "Plano aprovado da TASK-RF-097 e comportamento canônico de agrupamento do routing-lab.",
      "o_que_elimina_nesta_tarefa": "Evita reinterpretar cinco pacotes como cinco pontos; o controle de cinco pacotes em três endereços segue produzindo três pontos.",
      "reconfirmada": true
    },
    {
      "restricao": "Não alterar custo, ranking, política de agrupamento nem motores de produção.",
      "onde_foi_escrita": "Plano aprovado da TASK-RF-097, fronteira C2a da iniciativa TASK-BG-075.",
      "o_que_elimina_nesta_tarefa": "Mantém a mudança na preparação interna do laboratório e na identidade da malha, sem ampliar o escopo para a lógica de otimização ou produto.",
      "reconfirmada": true
    },
    {
      "restricao": "Não usar rede real nos testes automatizados.",
      "onde_foi_escrita": "Plano aprovado da TASK-RF-097 e convenção de testes determinísticos do routing-lab.",
      "o_que_elimina_nesta_tarefa": "Evita flutuação de serviço externo e mantém os testes reproduzíveis por spies e respostas fixadas.",
      "reconfirmada": true
    }
  ],
  "meio_de_validacao": {
    "tipo": "testes_automatizados",
    "porque_nao_automatizado": null,
    "roteiro": null,
    "artefato": ".mentor-saidas/routing-lab/TASK-RF-097/",
    "casos": "Matriz fake de preparação para local/local-time/Valhalla; Valhalla com referência/extremos; grafos com nós iguais e adjacências/restrições diferentes; permutação de inserção; cenário de cinco pacotes e três endereços."
  },
  "composicao": {
    "o_que_esta_fatia_entrega": "Preparação de provedores única para CLI e worker e fingerprint local que distingue topologia/direção/restrições.",
    "a_direcao_se_mantem": true,
    "porque": "Esta é a base verificável para a próxima fatia C2b, que emitirá eventos incrementais e persistirá proveniência HTTP/matriz sem copiar logs manualmente."
  },
  "decisoes_aplicaveis": [
    {
      "adr": "ADR-002",
      "aplicacao": "A identidade da malha preserva direção das arestas e restrições de conversão; a referência legada está em docs/arquitetura/ADR/ADR-002.md."
    },
    {
      "adr": "ADR-012",
      "aplicacao": "A fatia mantém preparação e identidade topológica coesas; journal incremental, captura HTTP/matriz e visualização ficam para C2b."
    }
  ],
  "reuso": {
    "existentes": [
      "__utilidades-back-office__/routing-lab/core/executionConfiguration.ts: entrada efetiva validada pela C1.",
      "__utilidades-back-office__/routing-lab/core/runner.ts: execução comum após preparação.",
      "__utilidades-back-office__/routing-lab/core/scenario.ts: collectScenarioPoints.",
      "src/utils/routing/graph.ts: RoadGraph, arestas dirigidas e TurnRestrictions.",
      "__utilidades-back-office__/routing-lab/core/manifest.ts: SHA-256 e fingerprint v1 a evoluir.",
      "__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts: cliente/provedores e preparação de matrizes.",
      "__utilidades-back-office__/routing-lab/providers/trafficSignals.ts: fonte Overpass/fallback.",
      "__utilidades-back-office__/routing-lab/core/vehicleAnchor.ts: assignVehicleAnchors."
    ],
    "novos": [
      {
        "artefato": "prepareLabRun",
        "local": "__utilidades-back-office__/routing-lab/providers/prepareLabRun.ts",
        "motivo": "Fonte única para ancoragem, seleção/configuração dos provedores e preparação assíncrona utilizada nos dois adaptadores."
      }
    ]
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Refinamento em ondas, escopo da fatia e Portão 1.",
        "origem": ".agents/skills/planejamento/SKILL.md"
      },
      {
        "nome": "consistencia-do-projeto",
        "motivo": "Decisões arquiteturais e direcionalidade do grafo.",
        "origem": ".agents/skills/consistencia-do-projeto/SKILL.md"
      }
    ],
    "execucao": [
      {
        "nome": "contratos-de-api",
        "motivo": "Contrato interno entre adaptadores Node e browser/worker.",
        "origem": ".agents/skills/contratos-de-api/SKILL.md"
      },
      {
        "nome": "test-design",
        "motivo": "Contraprovas discriminatórias para preparação e fingerprint topológico.",
        "origem": ".agents/skills/test-design/SKILL.md"
      },
      {
        "nome": "roteirizacao-geoespacial",
        "motivo": "Preservar semântica de grafo dirigido e restrições OSM no fingerprint.",
        "origem": ".agents/skills/roteirizacao-geoespacial/SKILL.md"
      },
      {
        "nome": "revisao",
        "motivo": "Revisar a fronteira compartilhada e risco de proveniência antes do Portão 2.",
        "origem": ".agents/skills/revisao/SKILL.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": "Moderada",
      "dimensao_dominante": "validacao_discriminatoria",
      "justificativa": "Planejamento M/alta: reuso dos provedores existentes e delimitação entre a preparação comum e os adaptadores, com cuidado de compatibilidade do fingerprint v1.",
      "perfil_modelo": "geral de alta capacidade",
      "effort": "alto"
    },
    "execucao": {
      "complexidade": "Alta",
      "dimensao_dominante": "validacao_discriminatoria",
      "justificativa": "Execução G/alta: dois adaptadores, identidade canônica de grafo dirigido/restrições e contraprovas de paridade, ordem e escala.",
      "perfil_modelo": "geral de alta capacidade",
      "effort": "alto"
    }
  }
}
```

<!-- mentor:plano:fim -->

## Decisões tomadas

- A fatia cobre C2a: preparação única dos provedores para CLI e worker e fingerprint local que inclui a topologia relevante.
- A configuração efetiva compartilhada da C1 é a fonte de verdade; os adaptadores continuam responsáveis por I/O próprio.
- O fingerprint será versionado e incluirá direção das arestas e restrições de conversão; sem afirmar versão/proveniência de tiles remotos.
- Agrupamento canônico por rua + número permanece intacto: vários pacotes no endereço continuam um ponto; o caso de controle de cinco pacotes em três endereços deve continuar com três pontos.
- Journal NDJSON, captura incremental HTTP/matriz e acesso aos logs pela UI ficam para C2b.

## O que não foi feito, e por que

- Nenhuma correção em algoritmo, ranking, agrupamento ou motor de produção: não pertence a esta fatia.
- Nenhum journal incremental ou telemetria HTTP/matriz: C2b depende da fronteira compartilhada estabilizada.
- Nenhum teste automatizado dependerá de rede real; provedores fake e respostas determinísticas são suficientes para discriminar os contratos.

## Testes de descoberta

As contraprovas foram executadas e preservadas em `.mentor-saidas/routing-lab/TASK-RF-097/verification.json`. CLI e worker agora passam a mesma lista ao preparar as matrizes: três entregas, dois extremos externos e uma âncora da rota de referência; o caso de cinco pacotes em três endereços permanece em três pontos de entrega. A topologia dirigida, as restrições por nó e por via mudam o fingerprint; reverter a ordem de inserção não muda. Uma malha de 150 mil nós também confirmou que a caixa do Overpass é calculada sem exceder o limite de argumentos do JavaScript.

## Aprendizados

A execução do núcleo já era compartilhada, mas a preparação em dois adaptadores permitia divergência que o teste de paridade de configuração da C1 não percebia. Um fingerprint por nós não identifica a malha efetivamente percorrível. A versão v2 impede comparar a identidade topológica como se fosse o fingerprint histórico v1. A revisão também encontrou dois limites concretos na implementação nova — expansão de uma malha em argumentos de função e ordenação dependente da localidade — que foram corrigidos e cobertos por acumulação iterativa e ordenação binária canônica.

## Roteiro sugerido de validação manual (usuário)

Como a mudança é infraestrutura interna do laboratório, a validação principal é automatizada. Para inspeção consultiva após implementação: execute o mesmo cenário e configuração pela tela/worker e pela CLI; compare pontos Valhalla preparados, âncoras, opções e fingerprint; confirme que grafos com coordenadas iguais e topologias distintas geram fingerprints distintos; confirme que a permutação da ordem de inserção não altera o fingerprint; importe o cenário de controle com cinco pacotes em três endereços e confira três pontos no mapa.

## Desfecho e validação real

A preparação compartilhada foi implementada em `providers/prepareLabRun.ts` e passou a ser usada pela CLI e pelo worker para ancorar o cenário, escolher os provedores e preparar pontos Valhalla ou semáforos local-time. O CLI agora inclui extremos e a rota de referência, e recebe a mesma lista efetiva de pontos que o worker. O fingerprint local `road-graph-v2` cobre coordenadas, arestas dirigidas, atributos de rota, modalidade e restrições por nó/via, com ordenação independente da ordem de inserção e da localidade do processo.

O controle de agrupamento passou com cinco pacotes em três endereços e três pontos de entrega. Os quatro arquivos de teste diretamente alterados passaram com **48/48 testes**. Os quatro gates oficiais também passaram: tipos, lint, suíte integral (**172 arquivos; 1.992 testes aprovados; zero falhas e zero ignorados**) e build. O Python do ambiente não tinha OR-Tools; instalei em /tmp as versões travadas pelo próprio requirements-ortools.txt, sem alterar dependências versionadas. Os logs completos estão em .mentor-saidas/routing-lab/TASK-RF-097/.

A revisão leve não encontrou bloqueios; registrou uma recomendação para C2b: emitir eventos estruturados de I/O/matriz a partir da fronteira compartilhada por um módulo único, incluindo status e duração e sem coordenadas ou endereços. Essa telemetria, o journal incremental e a inspeção dos logs em tempo real não pertencem à C2a e seguem planejados em TASK-BG-075. Também permanece o limite conhecido de B05/D: o adaptador de snapshot Node descarta `turnRestrictions` ao carregar snapshots, portanto a identidade nova só pode incluir restrições presentes no grafo em memória.

Não foi chamada a rede real do Valhalla, OSM ou Overpass; os testes provam os contratos locais com spies e respostas determinísticas, não a correção de uma resposta remota particular. Nenhuma rota, custo, ranking, política de agrupamento ou código de produção foi alterado. A validação visual do mapa foi dispensada com justificativa registrada: esta fatia não altera UI nem o algoritmo de otimização, e sua preparação/fingerprint foi coberta pela suíte integral. A entrega segue o fluxo vigente do projeto: integração local à main e push, sem PR.


```json mentor:memoria
{
  "resultado": "A C2a unificou a preparação de provedores na CLI e no worker e versionou o fingerprint local com topologia dirigida e restrições. O caso de cinco pacotes em três endereços continua em três pontos; os quatro gates finais passaram com 1.992 testes.",
  "aprendizados": [
    "Compartilhar o executor não bastava: os adaptadores ainda divergiam na lista de pontos preparada para Valhalla e local-time.",
    "Um fingerprint só de coordenadas/nós não identifica a malha percorrível; direção, atributos de aresta e restrições fazem parte da identidade local.",
    "A falha inicial da suíte era ambiental; instalar as dependências travadas pelo projeto e repetir o gate separou ausência de pacote Python de defeito de código."
  ],
  "limites_conhecidos": [
    "Não foram feitas chamadas reais a Valhalla, OSM ou Overpass; as provas cobrem contratos locais com respostas determinísticas.",
    "O adaptador de snapshot Node ainda descarta turnRestrictions ao carregar snapshots, limite conhecido da trilha B05/D.",
    "O fingerprint local não declara versão de tiles nem proveniência do Valhalla remoto."
  ]
}
```

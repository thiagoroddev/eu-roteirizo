# TASK-BG-076 · Aplicar o objetivo efetivo na receita OR-Tools

<!-- mentor:plano:inicio -->
~~~json
{
  "pedido_original": "prossiga, e corriga o comentário dentro da proxima fatia",
  "solucao_sugerida": "Inspecionar o parser canônico e seus consumidores, corrigir o comentário obsoleto e alinhar o contrato OR-Tools ao seletor explícito de métrica local, preservando a fórmula global como régua comum de avaliação.",
  "problema_canonico": "Contrato do objetivo local OR-Tools: o seletor da receita escolhe a métrica veicular da matriz; a fórmula global avalia as rotas de forma comum. O bridge precisa registrar a métrica e manter unidades separadas.",
  "muda": [
    "__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.ts - usar o seletor local explícito de métrica; quando ausente, projetar somente fórmulas representáveis, usar premissas efetivas e explicar custos sem somar unidades distintas.",
    "__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.test.ts - provar objetivo local por tempo/distância, precedência do seletor diante da régua global, recusa quando não há seletor nem projeção inequívoca, e premissas de serviço.",
    "__utilidades-back-office__/routing-lab/core/recipe.ts - incluir premissas operacionais no contexto e permitir que a receita devolva motivo de incompatibilidade.",
    "__utilidades-back-office__/routing-lab/core/runner.ts - encaminhar as premissas e materializar incompatibilidade como status incompatível antes de pontuar rota.",
    "__utilidades-back-office__/routing-lab/core/runner.test.ts - provar status e ausência de solução/score para fórmula recusada.",
    "__utilidades-back-office__/routing-lab/providers/ortoolsServer.py - separar custo da matriz de segundos de serviço e remover total de unidades misturadas.",
    "__utilidades-back-office__/routing-lab/providers/ortoolsServer.test.ts - verificar com soma independente custo de arcos dirigidos e serviço em segundos.",
    "__utilidades-back-office__/routing-lab/spikes/ortools/contracts.ts - explicitar a métrica usada pela matriz e documentar serviço em segundos; totalCost fica apenas opcional/depreciado para respostas antigas.",
    "src/utils/addressImport.ts - corrigir cabeçalho que declara o parser inativo; documentar consumidores e identidade rua normalizada + número, sem alterar runtime.",
    "__utilidades-back-office__/routing-lab/providers/ortoolsClient.ts - adaptar respostas de falha/fallback ao contrato sem total de unidades misturadas.",
    "__utilidades-back-office__/routing-lab/providers/ortoolsClient.test.ts - atualizar fixtures e provar resposta normalizada do cliente no novo contrato."
  ],
  "criterios_aceite": [
    {
      "texto": "Quando a receita informa costMetric, a matriz usa essa escolha local mesmo se a fórmula global avaliar outra grandeza; a matriz preserva direção e a tentativa registra a métrica escolhida. Sem seletor, somente uma fórmula com exatamente um termo veicular ativo e positivo e demais parcelas constantes para o conjunto fixo de visitas pode ser projetada; fórmulas não representáveis são recusadas.",
      "teste": "routing-lab/algorithms/ortoolsRecipe.test.ts: matriz dirigida em que tempo e distância dão ordens diferentes; seletor local prevalece sobre fórmula global; sem seletor, testar projeção inequívoca, duas métricas veiculares, waitSeconds, peso não positivo e métrica desconhecida."
    },
    {
      "texto": "Fórmula não representável sem costMetric explícito aparece como incompatível, não como rota concluída, e não dispara HTTP; a fórmula/seletor aceito segue pela execução real do runner.",
      "teste": "routing-lab/core/runner.test.ts e algorithms/ortoolsRecipe.test.ts: verificar status, ausência de score/solução e spy de zero chamadas ao cliente; executar caso compatível via runner."
    },
    {
      "texto": "O contrato identifica a métrica veicular da matriz, retorna custo de arco e serviço em segundos separadamente e não publica total que some metros e segundos; serviço usa as premissas efetivas.",
      "teste": "routing-lab/providers/ortoolsServer.test.ts e algorithms/ortoolsRecipe.test.ts: oráculo independente para matriz dirigida, eco da métrica, ausência de totalCost novo e premissas diferentes do default."
    },
    {
      "texto": "O cabeçalho de addressImport.ts reflete o uso atual e a regra canônica; cinco pacotes em três identidades/pontos seguem comportamento normal, preservando todos os pacotes.",
      "teste": "src/__tests__/utils/addressImport.test.ts: contrato existente de rua+número e multiconjunto; rg -n 'normalizeAddressImport|parseAddress' src para confirmar consumidores."
    }
  ],
  "impacto": "Adaptador OR-Tools do routing-lab, contexto/resultado do runner, contrato HTTP Python/TypeScript e comentário do parser. Não altera agrupamento, quantidade de pontos, ranking geral ou motor do produto.",
  "riscos": [
    "Sem seletor local explícito, termos variáveis não projetáveis devem produzir incompatibilidade explícita; um seletor explícito representa intencionalmente o objetivo local do OR-Tools e pode diferir da régua global.",
    "Ignorar custo por parada só é equivalente para ordenação enquanto o conjunto fixo de visitas é atendido exatamente uma vez.",
    "Serviço permanece em segundos e não pode compor um total com uma métrica de distância.",
    "A métrica escolhida no card é objetivo local; a fórmula global continua sendo a avaliação comum, e ambas precisam estar visíveis nos diagnósticos da tentativa.",
    "A correção documental não deve alterar parseAddress, normalizeAddressImport ou stopGrouping."
  ],
  "dependencias_novas": [],
  "proporcionalidade": "Correção B03 com matriz sintética e oráculos independentes, mais comentário factual solicitado. R02 atravessa manifesto, eventos, comparativos e benchmark; fica como fronteira seguinte para não transformar esta fatia em XG.",
  "restricoes_reavaliadas": [
    {
      "restricao": "Rua normalizada + número define identidade canônica; vários pacotes/complementos podem formar um marcador/ponto, sem perda das ocorrências.",
      "onde_foi_escrita": "TASK-BG-075, TASK-RF-097 e src/utils/addressImport.ts.",
      "o_que_elimina_nesta_tarefa": "5 pacotes→3 endereços/pontos é controle de normalidade, não bug por si só.",
      "reconfirmada": true,
      "porque": "Nenhuma lógica de parser ou agrupamento será alterada."
    },
    {
      "restricao": "Endereços, números e coordenadas isolados permanecem dados operacionais neste projeto e não são ocultados por si sós.",
      "onde_foi_escrita": ".mentor/processos/revisao.md e orientação explícita do mantenedor.",
      "o_que_elimina_nesta_tarefa": "Testes usam IDs e matrizes sintéticos; nenhuma redação nova é introduzida.",
      "reconfirmada": true,
      "porque": "A mudança é de contrato e documentação."
    },
    {
      "restricao": "B03 não é causa demonstrada da ordem 13/14 na imagem.",
      "onde_foi_escrita": "Achado B03 de docs-mentor/tarefas/abertas/TASK-BG-075.md.",
      "o_que_elimina_nesta_tarefa": "A correção não altera ordem quando a fórmula e a métrica já são equivalentes no conjunto de visitas fixo.",
      "reconfirmada": true,
      "porque": "Não existe reprodução causal ligando este defeito àquela permutação."
    }
  ],
  "meio_de_validacao": {
    "tipo": "testes_automatizados",
    "porque_nao_automatizado": null,
    "roteiro": "TDD dirigido nos três módulos; Python HTTP sem rede externa; typecheck, lint, suíte obrigatória e build. Smoke local com matriz sintética confirma a resposta real do OR-Tools.",
    "artefato": null,
    "casos": [
      "objetivo por tempo versus distância",
      "fórmula não suportada sem chamada HTTP",
      "custo e serviço em unidades separadas",
      "controle negativo de 5 pacotes e 3 identidades"
    ]
  },
  "decisoes_aplicaveis": {
    "motivo_ausencia": "ADR-002 trata o roteamento OSM de produção, não o contrato da função objetivo no solver do laboratório.",
    "itens": [
      {
        "adr": "ADR-012",
        "aplicacao": "Manter a fronteira coesa em uma tarefa G; fórmula, resposta e cliente Python/TypeScript são um contrato indivisível. R02 cruza métricas e comparação e fica na próxima fatia."
      }
    ]
  },
  "reuso": {
    "existentes": [
      "__utilidades-back-office__/routing-lab/core/objective.ts - avaliador efetivo.",
      "__utilidades-back-office__/routing-lab/providers/matrix.ts - matriz dirigida.",
      "__utilidades-back-office__/routing-lab/core/runner.ts - preparação de premissas e tentativas.",
      "__utilidades-back-office__/routing-lab/providers/ortoolsServer.py e spikes/ortools/contracts.ts - bridge existente.",
      "src/utils/addressImport.ts e src/__tests__/utils/addressImport.test.ts - regra canônica e provas."
    ],
    "novos": []
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Refinar B03 e separar R02 pela independência das validações.",
        "origem": ".agents/skills/planejamento/SKILL.md"
      },
      {
        "nome": "avaliacao-algoritmos-de-rota",
        "motivo": "Provar equivalência de custo em matriz dirigida sem confundir pacote com ponto.",
        "origem": ".agents/skills/avaliacao-algoritmos-de-rota/SKILL.md"
      },
      {
        "nome": "roteirizacao-geoespacial",
        "motivo": "Preservar extremos e orientação dos arcos sem tocar identidade geográfica.",
        "origem": ".agents/skills/roteirizacao-geoespacial/SKILL.md"
      }
    ],
    "execucao": [
      {
        "nome": "contratos-de-api",
        "motivo": "Manter resposta Python/TypeScript com unidades explícitas.",
        "origem": ".agents/skills/contratos-de-api/SKILL.md"
      },
      {
        "nome": "test-design",
        "motivo": "Criar contraprovas vermelhas e controles normais.",
        "origem": ".agents/skills/test-design/SKILL.md"
      },
      {
        "nome": "revisao",
        "motivo": "Revisar semântica do objetivo e do contrato antes de fechar.",
        "origem": ".agents/skills/revisao/SKILL.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": "alta",
      "dimensao_dominante": "validacao_discriminatoria",
      "justificativa": "Matriz pequena assimétrica separa custo e ordem com oráculo exato.",
      "perfil_modelo": "avancado",
      "effort": "alto"
    },
    "execucao": {
      "complexidade": "alta",
      "dimensao_dominante": "acoplamento",
      "justificativa": "Receita TypeScript, runner e serviço Python compartilham contrato de custo.",
      "perfil_modelo": "avancado",
      "effort": "alto"
    }
  },
  "alternativas_profissionais": [
    {
      "pratica": "Manter o objetivo local simples declarado pela receita e comparar todas as rotas pela fórmula comum, com proveniência e unidades explícitas.",
      "pegaria_o_caso": "Sim; o seletor da receita determina a matriz de busca e o runner reavalia a sequência por uma fórmula comum independente.",
      "custo": "Menor escopo, nenhuma dependência nova."
    },
    {
      "pratica": "Trocar para VROOM BSD-2-Clause ou jsprit Apache-2.0.",
      "pegaria_o_caso": "Não sem preservar a separação entre objetivo local, fórmula comum e unidades do bridge.",
      "custo": "Reintegração C++/Java, empacotamento e revalidação."
    }
  ],
  "estado_da_arte": {
    "implementacoes_consolidadas": [
      "OR-Tools RoutingModel usa callback/matriz de arcos: https://developers.google.com/optimization/routing/tsp",
      "VROOM, motor C++ BSD-2-Clause: https://github.com/VROOM-Project/vroom",
      "jsprit, toolkit Java Apache-2.0: https://github.com/graphhopper/jsprit"
    ],
    "motivo_descarte": "As alternativas trocam o motor, mas não corrigem a proveniência do objetivo nem a mistura de unidades; o projeto já tem OR-Tools local.",
    "o_que_resta_construir": "Registrar a métrica local, separar unidades, tratar projeção sem seletor e testar a fronteira com a avaliação comum."
  },
  "custo_de_oportunidade": {
    "o_que_existe_pronto": "OR-Tools local, avaliador efetivo, matriz dirigida e cliente HTTP.",
    "custo_estimado": "Nenhuma licença ou dependência nova.",
    "dependencias_ou_infra": "Infra já usada por RF-100.",
    "tempo_substituido": "Reuso evita cerca de 1–2 semanas de substituição/integração, estimativa de engenharia, não benchmark."
  },
  "composicao": {
    "o_que_esta_fatia_entrega": "Corrige B03 e o comentário de identidade solicitado, preservando agrupamento e pacotes.",
    "a_direcao_se_mantem": true,
    "porque": "É a correção seguinte da onda D após RF-100; eventos RF-098/099 dão proveniência. R02 fica para fatia posterior."
  }
}
~~~
<!-- mentor:plano:fim -->

## Decisoes tomadas
O cabeçalho atual declara o parser inativo, embora MapPage, SummaryPage, importação e módulos do routing-lab usem o parser. A identidade segue rua normalizada + número e cada pacote permanece registrado.

## O que nao foi feito, e por que
R02 (contadores reais, seed e enforcement de maxOperations) fica para uma fatia posterior porque atravessa manifestos, eventos, comparativos e benchmark. A ordem 13/14 da imagem não será atribuída a B03 sem reprodução causal.

## Testes de descoberta
Matrizes dirigidas pequenas separam objetivo por tempo e distância. Registrar aqui qualquer nova borda revelada durante a implementação.

## Aprendizados
A métrica objetiva local OR-Tools (Tempo ou Distância) é distinta do motor viário A* por tempo e também distinta da fórmula global usada para comparar todas as rotas. O agrupamento por endereço canônico preserva a contagem de pacotes, mas os números/ordens de paradas exibidos podem mudar após agrupamento e otimização; a sequência importada 13/14 não representa um índice fixo no resultado.

## Roteiro Sugerido de Validacao Manual (Usuario)
Executar fórmula compatível contra matriz sintética e conferir a sequência; executar uma fórmula não suportada e confirmar status incompatível sem requisição ao solver. O comentário do parser é documental e não altera o mapa.

## 5. Desfecho e Validação Real
A correção aplica o seletor local explícito da receita ao objetivo da matriz OR-Tools, mantém a fórmula global como régua comum e separa custo dos arcos e serviço em segundos. Fórmulas que não podem ser representadas sem ambiguidade são recusadas antes da chamada ao solver. O comentário do parser foi alinhado aos consumidores atuais e à identidade rua normalizada + número; o runtime de importação e agrupamento não mudou.

Os gates automatizados passaram: `npm run test` (inclui a suíte do laboratório), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:lab` (914 testes em 86 arquivos), `npm run build:lab`, `git diff --check` e `node mentor.mjs verificar` (37 patches locais válidos). Os quatro critérios de aceitação também têm evidências registradas no JSON da tarefa.

Na validação manual do dossiê e das capturas fornecidas, o motor da malha foi A* por tempo; OR-Tools Paradas Agrupadas v1 declarou objetivo local por tempo e v2 por distância, sob a mesma fórmula global de comparação. O cenário tinha 48 endereços canônicos, 83 pacotes e 24 grupos de paradas; os 48 endereços do perfil aparecem na rota, sem perda de paradas. A sequência importada 13/14 aparece em outros índices da rota porque a ordem é otimizada e os rótulos são regenerados, sem evidência de que os destinos tenham sido ignorados.

Na comparação dessa única rodada, a v1 marcou 12.874,49 s e a v2 12.902,33 s na régua comum: diferença de 27,84 s (aprox. 0,22%) a favor da v1. Isso não prova menor tempo bruto de veículo nem superioridade repetível: a régua pondera deslocamento veicular, caminhada e atendimento, e cada solver tem limite de 10 s. O dossiê não discrimina hoje, por receita, a métrica local nem os componentes brutos necessários para auditar o trade-off; essa lacuna foi identificada para uma tarefa subsequente. Não há reprodução causal do relato original de 13/14 nesta rodada.

~~~json mentor:memoria
{
  "resultado": "Contrato OR-Tools atualizado para distinguir objetivo local (Tempo ou Distância) da fórmula global comum; respostas separam custo dos arcos e serviço em segundos. Validação do dossiê confirmou endereços e pacotes preservados e mostrou diferença pequena de score comum nesta rodada.",
  "aprendizados": [
    "A* por tempo identifica o motor de malha; não substitui nem determina a métrica local da receita OR-Tools.",
    "Uma sequência importada pode mudar na rota otimizada e os números de parada podem ser regenerados; compare identidades canônicas e multiconjuntos de pacotes antes de apontar perda.",
    "Scores na fórmula comum não substituem a divulgação de distância e tempo brutos por receita, sobretudo quando objetivos locais diferem."
  ],
  "limites_conhecidos": [
    "A rodada fornecida é um único cenário heurístico com limite de 10 s; a diferença de 0,22% não sustenta uma conclusão estatística ou geral.",
    "A causa da ordem observada originalmente para as paradas 13/14 permanece sem reprodução causal."
  ]
}
~~~

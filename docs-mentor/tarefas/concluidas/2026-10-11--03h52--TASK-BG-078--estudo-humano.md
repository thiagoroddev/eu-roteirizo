# TASK-BG-078 · Reutilizar vértices existentes no map matching

<!-- mentor:plano:inicio -->
~~~json
{
  "muda": [
    "src/utils/routing/match.ts - preservar a fração da projeção calculada pelo map matching e, quando a projeção for o início/fim de uma aresta, devolver o NodeId existente em vez de criar um vértice sintético desconectado.",
    "src/__tests__/utils/routing/match.test.ts - cobrir projeção nos extremos t=0/t=1, reutilização do nó sem mutar o grafo/restrições, e manutenção do comportamento sintético para projeção interior.",
    "__utilidades-back-office__/routing-lab/providers/localRoadProvider.test.ts - fixar a reprodução B06 com grafo dirigido e proibição de conversão; comprovar que o provedor encontra o caminho legal A→B→D→C e soma sua distância independente."
  ],
  "criterios_aceite": [
    {
      "texto": "Uma projeção que termina exatamente em um endpoint de aresta reutiliza o nó viário correspondente e não insere nó sintético; projeção interior continua dividindo as arestas dirigidas como hoje.",
      "teste": "src/__tests__/utils/routing/match.test.ts: casos de t=0, t=1 e projeção interior; comparar NodeId, número de nós e preservação de restrições."
    },
    {
      "texto": "A reprodução B06 deixa de classificar a perna A→C como desconectada: sob a restrição de conversão em B, o provedor percorre A→B→D→C (~341,42 m), sem atravessar a conversão proibida B→C (~200 m).",
      "teste": "__utilidades-back-office__/routing-lab/providers/localRoadProvider.test.ts: fixture dirigida preservada em .mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/restricted-graph.json; oráculo de distância soma as três arestas conhecidas, sem usar A* para calcular o esperado."
    },
    {
      "texto": "A correção preserva direção das arestas e restrições OSM; não cria conectividade entre vias separadas só por proximidade geométrica, nem altera custo, ranking, agrupamento ou identidade de pacotes.",
      "teste": "match.test.ts e localRoadProvider.test.ts: verificar referência/regras de conversão e caminho sem a aresta proibida; suíte completa do projeto."
    }
  ],
  "pedido_original": "“Investigue qualquer inconsistencia, erro que possa ter no código”. Autorização para continuar a iniciativa: “prossiga”. O plano TASK-BG-075 já registra B06 como falha do matching de destino, distinta do caso de agrupamento 5 pacotes→3 pontos, que é normal quando os endereços canônicos são três.",
  "solucao_sugerida": null,
  "alternativas_profissionais": [
    {
      "pratica": "Reutilizar o NodeId de origem/destino quando a projeção já está no endpoint da aresta; manter vértice sintético somente no interior.",
      "pegaria_o_caso": "Sim: o destino C passa a ser o mesmo nó compartilhado por todas as chegadas legais, sem apagar a restrição B→C.",
      "custo": "Pequena alteração no resultado estruturado de nearestEdge para transportar t, mais testes unitários e um teste integrado do provedor."
    },
    {
      "pratica": "Criar um nó sintético e religá-lo a todas as arestas incidentes com coordenadas próximas.",
      "pegaria_o_caso": "Poderia conectar o caminho, mas é arriscado: coordenadas iguais/próximas não provam que vias são topologicamente conectadas (pontes, túneis ou geometrias separadas).",
      "custo": "Mais lógica de tolerância, risco de inventar conectividade e mais casos geoespaciais para validar."
    }
  ],
  "problema_canonico": "Map matching de extremidade: duplicação sintética de um vértice viário existente rompe a topologia e pode transformar um destino alcançável em inalcançável.",
  "discordancia": {
    "o_que_faria_diferente": "Nada a objetar à correção mínima; usaria a fração t já produzida pela projeção, sem inferir identidade por proximidade entre coordenadas.",
    "o_que_preocupa": "Empates entre arestas no mesmo vértice não devem determinar conectividade; a identidade deve vir do endpoint da projeção escolhida. Não se deve descartar a restrição que bloqueia B→C.",
    "o_que_existe_pronto_80_porcento": "projectPointOnSegment já calcula t; nearestEdge seleciona a aresta; matchToGraph divide arestas; LocalRoadProvider executa a busca e o oracle independente já confirmou a sequência legal."
  },
  "impacto": "Altera o map matching compartilhado em src/utils/routing/match.ts, usado pelo app e por provedores locais do routing-lab. O resultado muda somente quando uma projeção clampa a extremidade de uma aresta: o endpoint existente volta a representar o nó, permitindo as chegadas realmente conectadas. Não altera cálculo da aresta, objetivo, penalidades, ranking, agrupamento ou dados de entregas.",
  "riscos": [
    "Adicionar a fração t ao tipo EdgeMatch pode afetar fixtures que comparam sua forma completa; localizar e atualizar usos e testes sem enfraquecer asserções.",
    "Uma projeção clamped no extremo precisa reutilizar somente o NodeId daquele endpoint; ligar todas as arestas próximas pode inventar conexão entre níveis viários separados.",
    "A busca deve continuar obedecendo às restrições de conversão: a alternativa ilegal de 200 m não pode virar controle positivo.",
    "A fixture é sintética e prova topologia/custo do contrato, não certifica que dados OSM reais descrevam corretamente a rua."
  ],
  "dependencias_novas": [],
  "proporcionalidade": "A campanha científica preservada reproduz uma falha com quatro nós e três caminhos: A* alcança C por A→B→D→C, mas o provedor declara desconexão após projetar C em B→C. Três arquivos bastam para corrigir a fronteira compartilhada, provar extremos e preservar a rota legal; não é necessário alterar matriz, motores ou o modelo de agrupamento.",
  "restricoes_reavaliadas": [
    {
      "restricao": "A malha local é dirigida; restrições OSM limitam transições entre arestas e precisam permanecer ativas durante matching e busca.",
      "onde_foi_escrita": "docs/arquitetura/ADR/ADR-002.md e src/utils/routing/graph.ts.",
      "o_que_elimina_nesta_tarefa": "A reprodução mantém a restrição de B→C e prova a chegada legal via B→D→C; não apaga regras para obter conectividade.",
      "reconfirmada": true,
      "porque": "O defeito só é interpretável com a topologia e a restrição originais preservadas."
    },
    {
      "restricao": "Rua normalizada + número define um ponto; vários pacotes podem continuar agrupados em um marcador sem perda de pacotes.",
      "onde_foi_escrita": "TASK-BG-075, TASK-RF-097 e src/utils/addressImport.ts.",
      "o_que_elimina_nesta_tarefa": "Nenhuma contagem de pacotes/pontos é alterada; o teste usa apenas nós viários sintéticos.",
      "reconfirmada": true,
      "porque": "Mantém a proteção contra correção de um comportamento de agrupamento normal."
    },
    {
      "restricao": "Testes de grafos e matching são determinísticos e não usam OSM/rede como oráculo.",
      "onde_foi_escrita": "Habilidades roteirizacao-geoespacial e avaliacao-algoritmos-de-rota; .mentor/processos/teste.md.",
      "o_que_elimina_nesta_tarefa": "O cenário, as restrições e o custo esperado ficam fixos em fixture local; a distância esperada é somada pelas três arestas conhecidas.",
      "reconfirmada": true,
      "porque": "Evita flutuação de tiles/serviços e distingue validade da rota de dados externos."
    },
    {
      "restricao": "Endereços isolados são dados operacionais do projeto; dados que identifiquem uma pessoa continuam protegidos.",
      "onde_foi_escrita": "docs-mentor/contexto.json, .mentor/processos/revisao.md e orientação do mantenedor.",
      "o_que_elimina_nesta_tarefa": "Só coordenadas e IDs sintéticos aparecem na fixture; não se adiciona mascaramento nem dado de destinatário.",
      "reconfirmada": true,
      "porque": "A evidência técnica não precisa de dados reais para reproduzir B06."
    }
  ],
  "meio_de_validacao": {
    "tipo": "testes_automatizados",
    "porque_nao_automatizado": null,
    "roteiro": "Primeiro registrar vermelho do teste de integração B06. Depois passar os testes de match de endpoint/interior e a rota legal do provedor; executar typecheck, lint, testes completos com ROUTING_LAB_PYTHON configurado e build. Pela regra de tarefa para algoritmos, solicitar confirmação humana do comportamento da rota antes de finalizar.",
    "artefato": ".mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/restricted-graph.json e restricted-graph-results.json",
    "casos": [
      "projeção t=0 e t=1 reutilizam endpoints",
      "projeção interior mantém nó sintético",
      "A→B→D→C chega legalmente a C e mede ~341,42 m",
      "B→C permanece proibida; 200 m não é aceito como rota",
      "restrições e direção sobrevivem ao matching"
    ]
  },
  "composicao": {
    "o_que_esta_fatia_entrega": "Corrige o B06 do plano BG-075 sem remover restrições, restaurando conectividade topológica quando destino ou origem está no endpoint de aresta.",
    "a_direcao_se_mantem": true,
    "porque": "A iniciativa continua detectando e corrigindo defeitos demonstrados com uma prova mínima; o trabalho fica na fronteira de matching e deixa B07/B08 e campanhas futuras para fatias próprias."
  },
  "decisoes_aplicaveis": {
    "motivo_ausencia": "A skill consolidada não contém diretrizes estruturadas aceitas; consultei diretamente a ADR-002 aceita para malha dirigida e ausência de arestas proibidas.",
    "itens": [
      {
        "adr": "docs/arquitetura/ADR/ADR-002.md",
        "diretriz": "Roteamento local sobre grafo OSM dirigido; sentidos proibidos não são criados e a busca local deve respeitar a topologia.",
        "aplicacao": "O matching reutiliza o NodeId do endpoint selecionado e mantém as restrições no grafo; não abre novas ligações geométricas."
      }
    ]
  },
  "reuso": {
    "existentes": [
      "src/utils/routing/match.ts: projectPointOnSegment, nearestEdge e matchToGraph.",
      "src/utils/routing/graph.ts: RoadGraph, Edge e restrições por nó/via.",
      "src/utils/routing/aStar.ts: busca que considera estado e restrições de conversão.",
      "__utilidades-back-office__/routing-lab/providers/localRoadProvider.ts e seu teste: integração da malha local sem rede externa.",
      "Fixture B06 preservada em .mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/restricted-graph.json."
    ],
    "novos": []
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Refinar a próxima fronteira já prevista na onda D da iniciativa BG-075.",
        "origem": ".agents/skills/planejamento/SKILL.md"
      }
    ],
    "execucao": [
      {
        "nome": "spike-e-investigacao",
        "motivo": "Reproduzir B06 no código atual antes de alterar a implementação.",
        "origem": ".agents/skills/spike-e-investigacao/SKILL.md"
      },
      {
        "nome": "avaliacao-algoritmos-de-rota",
        "motivo": "Provar validade/custo numa fixture dirigida com um oráculo independente.",
        "origem": ".agents/skills/avaliacao-algoritmos-de-rota/SKILL.md"
      },
      {
        "nome": "roteirizacao-geoespacial",
        "motivo": "Preservar direção, identidade de vértices e restrições OSM durante map matching.",
        "origem": ".agents/skills/roteirizacao-geoespacial/SKILL.md"
      },
      {
        "nome": "test-design",
        "motivo": "TDD vermelho-verde e casos discriminatórios para extremidade versus interior.",
        "origem": ".agents/skills/test-design/SKILL.md"
      },
      {
        "nome": "revisao",
        "motivo": "Executar a revisão leve obrigatória antes do fechamento.",
        "origem": ".agents/skills/revisao/SKILL.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": "moderada",
      "dimensao_dominante": "validacao_discriminatoria",
      "justificativa": "A falha tem reprodução mínima preservada, mas o plano precisa separar endpoint/topologia de restrições e validar a mesma sequência em duas camadas.",
      "perfil_modelo": "geral",
      "effort": "medio"
    },
    "execucao": {
      "complexidade": "moderada",
      "dimensao_dominante": "profundidade_raciocinio",
      "justificativa": "A alteração compartilha matching com app e lab; o ponto crítico é preservar as transições legais sem criar conectividade por proximidade.",
      "perfil_modelo": "geral",
      "effort": "medio"
    }
  }
}
~~~
<!-- mentor:plano:fim -->

## Decisões tomadas
A projeção carrega a posição sobre a aresta. Se o ponto cai no endpoint, o matching reaproveita o NodeId existente; a projeção interior continua sintética. As restrições de conversão permanecem ativas.

## O que não será feito, e por quê
Não remover restrições, ligar todas as arestas próximas, mudar custo/ranking/agrupamento ou alterar dados de romaneio. O B06 é um defeito de identidade topológica no endpoint.

## Testes de descoberta
A fixture preservada reproduziu a falha antes da correção: A* direto encontra A→B→D→C (341,4216 m), enquanto LocalRoadProvider retorna `unreachable-no-network-path`; o destino era representado pelo nó sintético `match:B-C`, embora C já existisse no grafo. O teste de integração ficou vermelho junto com os testes que demonstram que `nearestEdge` descartava `t` e `matchToGraph` inseria vértices sintéticos nos dois extremos.

## Aprendizados
Coordenadas coincidentes não bastam para provar conectividade: a correção usa apenas o NodeId do endpoint da aresta que venceu o matching. Assim, não liga vias próximas, não remove a restrição em B e não modifica o grafo nos extremos. Projeções interiores continuam dividindo a aresta dirigida e preservando os metadados/restrições.

## Roteiro Sugerido de Validação Manual (Usuario)
1. No worktree desta tarefa, execute `npm test -- src/__tests__/utils/routing/match.test.ts __utilidades-back-office__/routing-lab/providers/localRoadProvider.test.ts`.
2. Confira no teste `conecta endpoints existentes pela rota legal e respeita a restrição de conversão` que o provedor classifica a perna como conectada pela malha, relata `Test 10`, `Test 30` e `Test 40`, e mede aproximadamente 341,42 m.
3. Confirme que `Test 20` (conversão B→C) não aparece no percurso, que a regra de conversão continua no grafo e que a contagem de pacotes/pontos não faz parte desta prova.

A fixture é sintética e determinística; esta validação confirma o comportamento do algoritmo no caso B06, não a precisão dos dados de rua de um romaneio real.

## Desfecho e Validacao Real
Implementação concluída. Os testes novos foram vistos falhando antes da alteração; depois passaram os 24 testes dos dois arquivos focados. Os gates Mentor de tipos, lint, testes completos e build estão APROVADOS na árvore atual; a suíte completa usou `ROUTING_LAB_PYTHON=/tmp/ortools076-venv/bin/python` para executar os testes de integração OR-Tools. A revisão leve da tarefa foi registrada sem achados.

A primeira execução vermelha da suíte completa também continha falhas ambientais de OR-Tools com `python3` sem a dependência; elas desapareceram ao usar o ambiente local configurado. O usuário executou o comando focado no checkout principal e confirmou a saída de 2 arquivos e 24 testes aprovados; a validação humana foi registrada no Mentor. A prova é sintética e confirma somente o contrato topológico/custo do B06.

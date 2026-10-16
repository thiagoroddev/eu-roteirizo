# TASK-BG-077 · Exibir métrica local efetiva do OR-Tools no dossiê

<!-- mentor:plano:inicio -->
~~~json
{
  "muda": [
    "__utilidades-back-office__/routing-lab/core/exportReport.ts - ler a métrica do snapshot imutável da tentativa e declará-la por receita, com rótulo e unidade corretos; distinguir valor ausente/desconhecido sem consultar configuração atual do catálogo.",
    "__utilidades-back-office__/routing-lab/core/exportReport.test.ts - provar no dossiê completo a coexistência de v1 por tempo e v2 por distância sob o mesmo motor A* por tempo e fórmula comum, além de snapshot legado sem seletor."
  ],
  "criterios_aceite": [
    {
      "texto": "Cada tentativa OR-Tools com costMetric=duration ou costMetric=distance identifica o objetivo local explicitamente, usando o snapshot daquela execução; Tempo mapeia para vehicleTravelSeconds em segundos e Distância para vehicleDistanceMeters em metros.",
      "teste": "routing-lab/core/exportReport.test.ts: gerar um relatório com duas tentativas OR-Tools e snapshots duration/distance; conferir os rótulos, unidades e fonte por tentativa."
    },
    {
      "texto": "O relatório mantém separados o motor viário (A* por tempo), o objetivo local de cada receita e a fórmula global comum usada para os scores; os totais brutos de tempo e distância continuam visíveis e os scores existentes não mudam.",
      "teste": "routing-lab/core/exportReport.test.ts: fixture com A* por tempo, fórmula global comum e métricas físicas diferentes por receita; verificar cada campo sob sua seção, score comum e componentes brutos."
    },
    {
      "texto": "Snapshot sem costMetric ou com valor desconhecido não recebe inferência baseada no catálogo atual: o relatório marca a métrica efetiva como não registrada ou o valor como desconhecido, mantendo a fórmula armazenada separada.",
      "teste": "routing-lab/core/exportReport.test.ts: tentativa OR-Tools antiga sem seletor e tentativa com costMetric inesperado; nenhuma pode ser rotulada falsamente como Tempo ou Distância."
    }
  ],
  "pedido_original": "“o dossie então tem uma falha. Tem duas versoes do OR tools pq uma miniza o tempo e a outra a distancia”. A captura mostra OR-Tools Paradas Agrupadas v1 com Métrica: Tempo e v2 com Métrica: Distância, ambas na rodada cujo motor viário é A* por tempo.",
  "solucao_sugerida": null,
  "alternativas_profissionais": [
    {
      "pratica": "Renderizar o valor configurado a partir do snapshot imutável da tentativa e rotular semântica/unidade em uma seção de proveniência local.",
      "pegaria_o_caso": "Sim; v1 e v2 são snapshots da mesma rodada com duration e distance distintos.",
      "custo": "Dois arquivos; nenhum cálculo ou migração."
    },
    {
      "pratica": "Adicionar um novo campo tipado de métrica efetiva ao manifesto e propagá-lo pelo runner e adaptador OR-Tools.",
      "pegaria_o_caso": "Sim, mas replica no schema um valor já preservado em recipeSnapshot.parameters e exigiria mudança de contrato histórico.",
      "custo": "Mais módulos, compatibilidade retroativa e testes de execução sem evidência de que snapshot seja insuficiente."
    }
  ],
  "problema_canonico": "Proveniência de objetivo em relatório experimental: identificar por tentativa a métrica que dirige a busca OR-Tools, separada do motor viário e da fórmula global que pontua todas as rotas.",
  "discordancia": {
    "o_que_faria_diferente": "Nada a objetar à correção mínima: usar o snapshot por tentativa preserva a proveniência histórica sem duplicar o contrato.",
    "o_que_preocupa": "Manifestos antigos ou customizados podem não registrar costMetric; o relatório deve indicar a lacuna, sem completar o dado pela configuração atual.",
    "o_que_existe_pronto_80_porcento": "RecipeSnapshot já serializa parameters e exportReport já mostra score comum e medidas físicas por tentativa; falta apenas apresentar costMetric com semântica."
  },
  "impacto": "Somente o gerador do dossiê analítico do routing-lab e seu teste. Não altera busca, matriz, sequência, score, agrupamento, seleção de motor ou produto.",
  "riscos": [
    "Usar a receita atualmente cadastrada em vez do recipeSnapshot pode atribuir a configuração de hoje a uma execução histórica; a fonte deve ser exclusivamente o snapshot da tentativa.",
    "Confundir A* por tempo com o objetivo OR-Tools ou com a fórmula comum recriaria a ambiguidade observada; o texto e o teste devem preservar três campos distintos.",
    "Snapshots antigos podem não conter costMetric; ausência deve permanecer explícita e não ser convertida em evidência afirmativa."
  ],
  "dependencias_novas": [],
  "proporcionalidade": "O pedido identificou uma lacuna específica de observabilidade no dossiê. Alterar dois arquivos é suficiente porque recipeSnapshot já persiste o seletor e o gerador já mostra fórmula comum e medidas físicas por tentativa; não há motivo demonstrado para alterar contratos, execução ou UI.",
  "restricoes_reavaliadas": [
    {
      "restricao": "A métrica objetiva local da receita OR-Tools, o motor que constrói os custos viários e a fórmula global de comparação são papéis independentes.",
      "onde_foi_escrita": "TASK-BG-076 e contrato de objetivo no routing-lab.",
      "o_que_elimina_nesta_tarefa": "Impede que A* por tempo seja interpretado como métrica do solver ou que a fórmula global seja apresentada como objetivo local quando o card selecionou distância/tempo explicitamente.",
      "reconfirmada": true,
      "porque": "É a distinção central do defeito reproduzido pelas versões v1/v2 na mesma rodada."
    },
    {
      "restricao": "Rua normalizada + número define um ponto canônico; quantidade de pacotes permanece preservada e pode exceder a quantidade de pontos/paradas.",
      "onde_foi_escrita": "TASK-BG-075, TASK-RF-097 e src/utils/addressImport.ts.",
      "o_que_elimina_nesta_tarefa": "Nenhuma interpretação de agrupamento ou contagem de endereços é alterada; o foco é somente proveniência da métrica no relatório.",
      "reconfirmada": true,
      "porque": "O dossiê pode continuar exibindo um ponto para vários pacotes sem tratar agrupamento como perda."
    },
    {
      "restricao": "Endereços, números e coordenadas sem vínculo a pessoa são dados operacionais do projeto e não devem ser ocultados por padrão.",
      "onde_foi_escrita": ".mentor/processos/revisao.md, docs-mentor/contexto.json e orientação explícita do mantenedor.",
      "o_que_elimina_nesta_tarefa": "A mudança não adiciona mascaramento; a fixture usa dados sintéticos.",
      "reconfirmada": true,
      "porque": "A saída do laboratório mantém utilidade operacional e esta tarefa só acrescenta uma métrica."
    },
    {
      "restricao": "Não alterar algoritmo, score comum, agrupamento, sequência, malha viária ou comportamento de produção.",
      "onde_foi_escrita": "Iniciativa TASK-BG-075; esta correção é uma fatia de proveniência do relatório.",
      "o_que_elimina_nesta_tarefa": "A mudança é de apresentação do snapshot já registrado, sem novos cálculos nem efeitos colaterais.",
      "reconfirmada": true,
      "porque": "A comparação numérica da rodada deve permanecer exatamente igual."
    }
  ],
  "meio_de_validacao": {
    "tipo": "testes_automatizados",
    "porque_nao_automatizado": null,
    "roteiro": "Teste determinístico do gerador completo do dossiê com tentativas sintéticas, snapshot OR-Tools, fórmula comum e motor A* por tempo; execução focada do teste e gates declarados pelo projeto.",
    "artefato": null,
    "casos": [
      "costMetric duration e distance simultâneos no mesmo dossiê",
      "motor A* por tempo separado do objetivo local e score comum",
      "tempo e distância brutos continuam legíveis por tentativa",
      "snapshot legado sem seletor e seletor desconhecido sem inferência"
    ]
  },
  "composicao": {
    "o_que_esta_fatia_entrega": "Identificação da métrica local de cada tentativa OR-Tools no dossiê, mantendo explícitas a fórmula de comparação e a seleção do motor da rodada.",
    "a_direcao_se_mantem": true,
    "porque": "Fecha uma lacuna de proveniência comprovada na evidência real e contribui para que a iniciativa TASK-BG-075 detecte divergências sem depender da captura visual."
  },
  "decisoes_aplicaveis": {
    "motivo_ausencia": "Nenhuma ADR altera a apresentação do snapshot já persistido; não há mudança de cálculo ou contrato de execução.",
    "itens": []
  },
  "reuso": {
    "existentes": [
      "__utilidades-back-office__/routing-lab/core/manifest.ts - LabRunAttempt persiste recipeSnapshot por execução.",
      "__utilidades-back-office__/routing-lab/core/recipe.ts - RecipeSnapshot preserva parâmetros efetivos serializáveis.",
      "__utilidades-back-office__/routing-lab/core/exportReport.ts - já imprime o motor da rodada, fórmula comum, score e medidas físicas por tentativa.",
      "__utilidades-back-office__/routing-lab/core/exportReport.test.ts - fixtures e teste determinístico do dossiê completo."
    ],
    "novos": []
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Delimitar a correção mínima dentro da iniciativa TASK-BG-075.",
        "origem": ".agents/skills/planejamento/SKILL.md"
      }
    ],
    "execucao": [
      {
        "nome": "test-design",
        "motivo": "Provar rótulos distintos, ausência de inferência e separação entre motor, objetivo e score comum.",
        "origem": ".agents/skills/test-design/SKILL.md"
      },
      {
        "nome": "revisao",
        "motivo": "Executar a revisão leve obrigatória da mudança antes do Portão 2.",
        "origem": ".agents/skills/revisao/SKILL.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": "moderada",
      "dimensao_dominante": "proveniencia",
      "justificativa": "O dado necessário já existe no snapshot; o risco é atribuir uma configuração atual a uma execução histórica ou misturar papéis.",
      "perfil_modelo": "geral",
      "effort": "medio"
    },
    "execucao": {
      "complexidade": "baixa",
      "dimensao_dominante": "acoplamento",
      "justificativa": "A implementação e o contrato público ficam no gerador e no teste, sem alteração de schema ou solver.",
      "perfil_modelo": "geral",
      "effort": "baixo"
    }
  }
}
~~~
<!-- mentor:plano:fim -->

## Decisões tomadas
O dossiê vai ler a métrica do `recipeSnapshot` registrado na própria tentativa. Ela será rotulada separadamente do motor da malha e da fórmula global que pontua as rotas. Ausência ou valor desconhecido será explicitado, sem consultar a receita atual.

## O que não será feito, e por quê
Não alterar OR-Tools, A*, a matriz, as rotas, os scores, o agrupamento ou o formato do manifesto. As métricas físicas e a fórmula comum já aparecem no relatório; a lacuna comprovada é não expor `costMetric` por tentativa.

## Testes de descoberta
Uma rodada com duas versões (duration e distance) precisa exibir objetivos locais distintos sob o mesmo A* por tempo e fórmula comum. Também será coberto snapshot legado sem seletor e valor desconhecido, para impedir inferência silenciosa.

## Aprendizados
O motor viário (A* por tempo), o objetivo local do OR-Tools (`costMetric`) e a fórmula global de comparação são três informações independentes. O snapshot por tentativa é a fonte histórica correta; ausência ou valor desconhecido deve continuar explícito, sem completar pelo catálogo atual.

## Roteiro sugerido de validação manual
Exportar um dossiê com as versões OR-Tools v1 e v2 selecionadas. Conferir que o cabeçalho mantém A* por tempo, que a seção de cada receita identifica Tempo ou Distância conforme seu snapshot e que scores e fórmula global continuam iguais aos resultados da rodada.

## Desfecho e validação real
O dossiê agora lista o objetivo local de cada tentativa OR-Tools a partir do `recipeSnapshot`: `duration` é Tempo (`vehicleTravelSeconds`, segundos) e `distance` é Distância (`vehicleDistanceMeters`, metros). Snapshots sem seletor aparecem como não registrados; seletores desconhecidos mantêm o valor sem inferir unidade. A seção inclui tentativas que falharam, pois a configuração registrada continua sendo evidência útil do que foi executado. Motor A*, fórmula comum, scores e medições físicas seguem em seus campos separados.

A validação focada passou com 33 testes. A suíte completa passou com 2.046 testes em 173 arquivos; foi definida `ROUTING_LAB_PYTHON=/tmp/ortools076-venv/bin/python` para os testes de integração Python do OR-Tools. Typecheck, lint e build também passaram. O build terminou com um aviso do Vite sobre chunks acima de 500 kB. A revisão leve foi registrada sem achados. Não fiz smoke manual no navegador: a mudança é apenas de apresentação no relatório, e o contrato foi exercitado no gerador determinístico e na suíte completa; a dispensa do gate manual foi registrada com justificativa.

```json mentor:memoria
{
  "resultado": "O dossiê identifica a métrica local OR-Tools por tentativa usando o snapshot, separada do A* e da fórmula comum.",
  "aprendizados": [
    "Não inferir configuração histórica pelo catálogo atual.",
    "Exibir tentativa falha ainda pode preservar proveniência do objetivo configurado.",
    "Scores comuns e medidas físicas devem permanecer verificáveis ao lado do objetivo local."
  ],
  "limites_conhecidos": [
    "A revisão do relatório real no navegador não foi executada; a validação desta fatia usa fixtures determinísticas e a suíte automatizada.",
    "Valores de costMetric diferentes de duration e distance aparecem como desconhecidos, sem unidade semântica."
  ]
}
```

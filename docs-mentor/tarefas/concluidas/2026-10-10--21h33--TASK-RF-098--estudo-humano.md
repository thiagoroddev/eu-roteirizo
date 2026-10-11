# TASK-RF-098 · Emitir eventos incrementais de provedores e matriz no CLI do laboratorio

## Portão 1 · Plano

Em 10/10/2026, o mantenedor autorizou finalizar a fatia anterior e iniciar a próxima. Este plano refina apenas a primeira fatia vertical de C2b já definida em TASK-BG-075: captura incremental pelo CLI, sem ampliar para UI/browser ou decisões internas que os motores não expõem.

<!-- mentor:plano:inicio -->

## Plano de engenharia

Registro estruturado completo em docs-mentor/tarefas/abertas/TASK-RF-098.json:

```json
{
  "versao": 2,
  "muda": [
    "__utilidades-back-office__/routing-lab/core/runEvents.ts",
    "__utilidades-back-office__/routing-lab/core/runner.ts",
    "__utilidades-back-office__/routing-lab/core/runner.test.ts",
    "__utilidades-back-office__/routing-lab/providers/matrix.ts",
    "__utilidades-back-office__/routing-lab/providers/matrix.test.ts",
    "__utilidades-back-office__/routing-lab/providers/prepareLabRun.ts",
    "__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts",
    "__utilidades-back-office__/routing-lab/providers/valhallaProvider.test.ts",
    "__utilidades-back-office__/routing-lab/node/run.ts",
    "__utilidades-back-office__/routing-lab/node/run.test.ts",
    "__utilidades-back-office__/routing-lab/README.md",
    ".mentor-saidas/routing-lab/TASK-RF-098/"
  ],
  "criterios_aceite": [
    {
      "texto": "O CLI cria events.ndjson antes da primeira preparação/provedor e acrescenta eventos JSON Lines versionados, com runId, sequência monotônica e timestamp. Em execução concluída, o marcador terminal só é gravado após relatórios; falha/cancelamento encerram como parcial/cancelado e nunca declaram conclusão completa.",
      "teste": "__utilidades-back-office__/routing-lab/node/run.test.ts: evento aparece durante a chamada fake do provedor, linhas parseiam e sequência/terminal refletem o resultado; falha e cancelamento deixam status terminal não concluído."
    },
    {
      "texto": "Chamadas HTTP Valhalla do CLI registram método, caminho sem credenciais, duração, status/classe de falha e hashes do pedido/resposta; payloads técnicos necessários à reprodução são preservados sem nome ou CPF de destinatário.",
      "teste": "__utilidades-back-office__/routing-lab/providers/valhallaProvider.test.ts: respostas e falhas fake para /sources_to_targets, /route e /trace_attributes; comparar evento com payload enviado/recebido e confirmar que credenciais de URL não aparecem."
    },
    {
      "texto": "A matriz dirigida registra progresso e linhas normalizadas incrementais, correlacionando cada par ordenado por IDs de ponto com valores/evidência do provedor; o total inclui células diagonais e respeita assimetria. Parcelas e eventos de tempo fornecidos pelo motor sobrevivem à construção assíncrona usada pelo runner.",
      "teste": "__utilidades-back-office__/routing-lab/providers/matrix.test.ts e __utilidades-back-office__/routing-lab/core/runner.test.ts: N=1 e N=2, ida/volta assimétrica, coordenadas coincidentes com IDs distintos, callback que chega exatamente a N² e metadados temporais publicados nas pernas do manifesto."
    },
    {
      "texto": "Ativar a captura não muda configuração efetiva, sequência, métricas ou elegibilidade da rodada determinística; eventos distinguem valores do provedor e valores normalizados consumidos pelo solver.",
      "teste": "__utilidades-back-office__/routing-lab/core/runner.test.ts e __utilidades-back-office__/routing-lab/node/run.test.ts: comparar execução com sink observador e sem sink no mesmo cenário/provedor fake."
    },
    {
      "texto": "Erro de escrita do diário não pode ser confundido com falha de receita nem produzir evidência de rodada completa; erros do provedor e cancelamento preservam contexto já emitido e encerram explicitamente.",
      "teste": "__utilidades-back-office__/routing-lab/node/run.test.ts: erro de writer/fake filesystem, HTTP 500 e AbortSignal durante preparação/matriz."
    }
  ],
  "pedido_original": "Prossiga com a próxima fatia da iniciativa autorizada: o laboratório precisa captar logs/evidências enquanto executa receitas e motores, eliminando a cópia manual posterior e ajudando a detectar falhas automaticamente; preserve o agrupamento rua+número, em que vários pacotes podem corresponder a um único ponto.",
  "solucao_sugerida": "Implementar primeiro no CLI um diário NDJSON incremental com eventos tipados, instrumentação HTTP do Valhalla e captura das linhas originais/normalizadas da matriz dirigida; manter o contrato no núcleo compartilhável para futura adoção pelo worker.",
  "alternativas_profissionais": [
    {
      "pratica": "Manter apenas summary.json/summary.md ao final e pedir que o operador copie console e resposta HTTP depois da falha.",
      "pegaria_o_caso": "Não preserva progresso antes de erro, cancelamento ou encerramento abrupto; mantém o trabalho manual que motivou a iniciativa.",
      "custo": "Pouco código, mas investigação depende de repetição manual e logs transitórios."
    },
    {
      "pratica": "Usar Pino (MIT) como logger JSON do CLI e adicionar serializers de domínio.",
      "pegaria_o_caso": "Resolve formato estruturado e destinos de arquivo, mas não define correlação com linhas da matriz, hashes, status parcial ou contrato que o worker poderá reutilizar.",
      "custo": "Dependência e configuração de logger/transport; ainda exige contrato científico e testes das fronteiras."
    },
    {
      "pratica": "Adotar OpenTelemetry Logs API/SDK (Apache-2.0) e exportar para coletor/backend.",
      "pegaria_o_caso": "Ajuda correlação e semântica padronizada, mas não captura automaticamente payload cru/normalizado nem oferece diário local reexecutável sem instrumentação específica.",
      "custo": "SDK/exportadores e operação de coletor desproporcionais a ferramenta local; ainda restaria construir os eventos da matriz."
    }
  ],
  "problema_canonico": "Proveniência de execução e diário incremental de eventos em pipeline experimental de roteirização.",
  "discordancia": {
    "o_que_faria_diferente": "Separar diário de evidências do texto de console: contrato puro versionado no core, adaptador de arquivo no CLI, callbacks nos limites reais de HTTP/matriz e consumidores de UI em fatia posterior.",
    "o_que_preocupa": "Log completo da matriz cresce em O(n²), escrita pode contaminar medições e payloads incluem coordenadas; o formato precisa declarar estado parcial e nunca receber nome/CPF.",
    "o_que_existe_pronto_80_porcento": "executeLabRun já expõe callbacks de tentativa, ValhallaClient injeta fetchFn e buildDirectedDistanceMatrixAsync já possui callback de progresso; falta correlacioná-los e persistir evidência antes da preparação."
  },
  "estado_da_arte": {
    "implementacoes_consolidadas": [
      "JSON Lines/NDJSON (https://jsonlines.org/): um valor JSON UTF-8 por linha, útil para leitura incremental e pipelines; adotado como formato, sem dependência ou licença de software.",
      "Pino (https://github.com/pinojs/pino, licença MIT): logger Node estruturado em JSON com destinos/transports; descartado como contrato porque não conhece semântica de matriz ou proveniência científica.",
      "OpenTelemetry Logs (https://opentelemetry.io/docs/specs/otel/logs/data-model/ e https://github.com/open-telemetry/opentelemetry-js, Apache-2.0): modelo de logs e eventos com SDK/exportadores; deferido porque não há backend/collector e não substitui a captura de entradas/saídas de rota."
    ],
    "motivo_descarte": "A necessidade primária é um arquivo local reprocessável iniciado antes da preparação e com dados técnicos exatos; JSON Lines atende diretamente. Pino automatiza transporte/serialização, não o contrato de domínio. OpenTelemetry agrega custo de SDK/exportação sem remover instrumentação de matriz. O envelope pode mapear eventName/timestamp/attributes sem acoplar ao SDK.",
    "o_que_resta_construir": "Contrato discriminado de eventos do routing-lab, captura nos limites de cliente/provedor/matriz, diário incremental do CLI, encerramento parcial seguro e testes de correspondência entre payload real, matriz normalizada e resultado."
  },
  "custo_de_oportunidade": {
    "o_que_existe_pronto": "JSON Lines sem biblioteca; Pino (MIT) e OpenTelemetry JS (Apache-2.0) para logging genérico. No repositório já existem callbacks do runner, fetchFn injetável, callback de progresso da matriz, fingerprints e saídas locais versionadas.",
    "custo_estimado": "Sem nova dependência ou serviço. Pino poderia economizar ~0,5 semana de plumbing genérico, mas não elimina contrato/captura de matriz; OpenTelemetry pode economizar 1–2 semanas se já houver coletor, inexistente aqui.",
    "dependencias_ou_infra": "Somente APIs Node já usadas para criar/escrever arquivos; nenhum pacote, coletor, backend ou rede real nos testes.",
    "tempo_substituido": "No máximo 0,5 semana de formatação genérica é substituída; a instrumentação dos dados de domínio continua necessária com qualquer alternativa. Evita infraestrutura distribuída que não reduziria a investigação manual."
  },
  "impacto": "Ferramenta interna do routing-lab e artefatos de experimento. Diário incremental no CLI para chamadas Valhalla, progresso/linhas da matriz e tentativas. A matriz assíncrona passa a preservar parcelas/eventos já fornecidos pelo motor, alinhando-a à síncrona e permitindo auditoria dos legs; distância, duração, sequência, score e elegibilidade permanecem inalterados. Endereço/coordenada são permitidos pela política atual de .mentor-saidas; nome e CPF continuam excluídos.",
  "riscos": [
    "Volume O(n²) da matriz pode inflar evidências; registrar por linha e omitir geometria detalhada quando não necessária.",
    "Latência de captura pode contaminar duração; esta fatia não usa seus tempos para declarar eficiência e registra/documenta o limite para a campanha F.",
    "Erro de I/O ou encerramento abrupto pode deixar diário parcial; ausência de marcador final completo significa evidência inconclusiva.",
    "Payload HTTP pode revelar coordenadas ou configuração; remover credenciais/query da URL e nunca serializar nome, CPF ou labels de destinatário.",
    "O progresso atual pula células diagonais; sem caracterização/correção, o log pode apresentar matriz incompleta quando ela está pronta.",
    "Endpoint do serviço OR-Tools, Overpass/sinais e telemetria worker ainda não são capturados; não declarar C2 completa."
  ],
  "dependencias_novas": [],
  "proporcionalidade": "G/IA: onze arquivos de código, teste e documentação exigem decisão manual; os demais são saídas geradas. A fatia vertical limita captura a CLI, Valhalla e matriz; worker/IndexedDB/UI, serviço OR-Tools e auditor são fronteiras independentes fora do escopo para evitar XG. O contrato no core evita protocolo descartável.",
  "restricoes_reavaliadas": [
    {
      "restricao": "Preservar um ponto por endereço rua+número; pacotes permanecem individualizados, podendo cinco pacotes continuar representados por três endereços/pontos.",
      "onde_foi_escrita": "TASK-BG-075, TASK-RF-097 e convenção de agrupamento do routing-lab.",
      "o_que_elimina_nesta_tarefa": "O log correlaciona pontos e matriz sem inferir que quantidade de pacotes deva igualar quantidade de pontos/paradas.",
      "reconfirmada": true,
      "porque": "Instrumentação é passiva e não pode desagrupar endereço nem converter pacote em ponto."
    },
    {
      "restricao": "Não alterar custo, ranking, seleção, agrupamento ou motores do produto.",
      "onde_foi_escrita": "TASK-BG-075 e plano aprovado da TASK-RF-097; isolamento experimental do routing-lab.",
      "o_que_elimina_nesta_tarefa": "A mudança fica em eventos/evidência; resultados determinísticos devem permanecer iguais com e sem observador.",
      "reconfirmada": true,
      "porque": "Essa separação permite investigar motores sem correção oportunista neles."
    },
    {
      "restricao": "Não usar rede real nos testes automatizados.",
      "onde_foi_escrita": ".mentor/processos/teste.md e planos anteriores do routing-lab.",
      "o_que_elimina_nesta_tarefa": "Fakes de fetch/provedores verificam payload, sucesso, erro e cancelamento sem instabilidade externa.",
      "reconfirmada": true,
      "porque": "A rede real é validação manual opcional, não um gate."
    },
    {
      "restricao": "Nunca incluir nome ou CPF de destinatário em .mentor-saidas; endereços, coordenadas e rastreio são permitidos pela política atual.",
      "onde_foi_escrita": ".mentor-saidas/LEIA-ME.md e TASK-BG-075.",
      "o_que_elimina_nesta_tarefa": "Eventos registram payload técnico, sem serializar o cenário com nome/CPF.",
      "reconfirmada": true,
      "porque": "Os artefatos são versionados e precisam permitir reprodução sem incluir os identificadores proibidos."
    },
    {
      "restricao": "ADR-012 exige reavaliar/dividir esforço XG e planejar em ondas.",
      "onde_foi_escrita": "docs/arquitetura/ADR/ADR-012.md e .mentor/processos/tarefa.md.",
      "o_que_elimina_nesta_tarefa": "Este filho cobre CLI/provedores/matriz; consumo browser, serviço solver, detecção e eficiência permanecem em fatias futuras.",
      "reconfirmada": true,
      "porque": "Onze arquivos manuais mantêm o esforço G e evitam acoplar UI e persistência."
    }
  ],
  "meio_de_validacao": {
    "tipo": "testes_automatizados",
    "porque_nao_automatizado": null,
    "roteiro": null,
    "artefato": ".mentor-saidas/routing-lab/TASK-RF-098/",
      "casos": "Testes de core/runner.test.ts, providers/matrix.test.ts, providers/valhallaProvider.test.ts e node/run.test.ts com fakes; N=1/N=2, direção assimétrica, coordenadas coincidentes com IDs distintos, parcelas/eventos de tempo preservados até o manifesto, HTTP válido/erro, cancelamento, escrita falha e equivalência do manifesto com/sem captura. Depois gates typecheck, lint, testes e build. Não medir eficiência com execução instrumentada."
  },
  "composicao": {
    "o_que_esta_fatia_entrega": "Contrato versionado e diário NDJSON incremental no CLI, com HTTP Valhalla e matriz original/normalizada/progresso ligados ao mesmo runId.",
    "a_direcao_se_mantem": true,
    "porque": "Primeira fatia executável da C2b prevista em TASK-BG-075 e dependente da preparação única de TASK-RF-097; não substitui captura do solver/worker nem auditoria."
  },
  "decisoes_aplicaveis": [
    {
      "adr": "ADR-012",
      "aplicacao": "Dividir C2b por fronteiras independentes; este filho cobre diário incremental e instrumentação do CLI/provedores/matriz."
    },
    {
      "adr": "ADR-002",
      "aplicacao": "Preservar entradas dirigidas e registrar (fromId,toId) como par ordenado; não normalizar matriz como simétrica."
    }
  ],
  "reuso": {
    "existentes": [
      "__utilidades-back-office__/routing-lab/core/runner.ts: callbacks de tentativa e preparação de matriz.",
      "__utilidades-back-office__/routing-lab/providers/matrix.ts: matriz dirigida, onProgress e MatrixEntry.",
      "__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts: fetchFn injetável e sources_to_targets.",
      "__utilidades-back-office__/routing-lab/providers/prepareLabRun.ts: fábrica compartilhada para propagar observador.",
      "__utilidades-back-office__/routing-lab/core/manifest.ts: fingerprints SHA-256 e manifestos.",
      "__utilidades-back-office__/routing-lab/node/run.ts: diretório de saída e summary.json/summary.md.",
      "__utilidades-back-office__/routing-lab/node/run.test.ts: fakes HTTP e diretórios temporários.",
      ".mentor-saidas/LEIA-ME.md: política de dados permitidos nas evidências."
    ],
    "novos": [
      {
        "artefato": "Contrato discriminado de eventos LabRunEvent v1.",
        "local": "__utilidades-back-office__/routing-lab/core/runEvents.ts",
        "motivo": "Fonte tipada única para CLI e futura adoção pelo worker, sem importar APIs Node no core."
      }
    ]
  },
  "habilidades": {
    "planejamento": [
      {
        "nome": "planejamento",
        "motivo": "Fatiamento C2b, reuso e critérios verificáveis.",
        "origem": ".agents/skills/planejamento/SKILL.md"
      },
      {
        "nome": "consistencia-do-projeto",
        "motivo": "Aplicar ADR-012 e manter isolamento do laboratório.",
        "origem": ".agents/skills/consistencia-do-projeto/SKILL.md"
      }
    ],
    "execucao": [
      {
        "nome": "contratos-de-api",
        "motivo": "Contrato interno versionado entre runner, providers, CLI e futura fronteira worker.",
        "origem": ".agents/skills/contratos-de-api/SKILL.md"
      },
      {
        "nome": "test-design",
        "motivo": "Caracterizar o callback diagonal perdido e provar que instrumentação não altera resultados.",
        "origem": ".agents/skills/test-design/SKILL.md"
      }
    ]
  },
  "avaliacao": {
    "planejamento": {
      "complexidade": "Moderada",
      "dimensao_dominante": "acoplamento",
      "justificativa": "C2b já define contrato/proveniência; o refinamento separa CLI/provedores/matriz de consumidores browser/solver e detectores.",
      "perfil_modelo": "geral de alta capacidade",
      "effort": "alto"
    },
    "execucao": {
      "complexidade": "Alta",
      "dimensao_dominante": "validacao_discriminatoria",
      "justificativa": "A captura cruza core, HTTP, matriz assíncrona e filesystem; eventos ausentes, fora de ordem ou terminal falso exigem contraprovas offline.",
      "perfil_modelo": "geral de alta capacidade",
      "effort": "alto"
    }
  }
}
```

<!-- mentor:plano:fim -->

## Decisões tomadas

- O contrato de eventos será versionado e ficará no núcleo puro; a gravação em arquivo pertence ao adaptador Node.
- events.ndjson começará antes da preparação, para que falhas de provedor e matriz não desapareçam antes do summary.json.
- A matriz permanece dirigida; eventos da linha mantêm fromId e toId ordenados e não equiparam pacotes a pontos.
- Captura inclui dados técnicos necessários à reprodução, mas exclui nome e CPF; a política existente permite endereços/coordenadas em evidências versionadas.
- Tempos dessa execução instrumentada não serão tratados como benchmark de eficiência; a avaliação comparativa de instrumentação continua na fatia F de TASK-BG-075.

## O que nao foi feito, e por que

- Persistência/consumo do diário pelo Worker, IndexedDB e UI: outra fronteira independente, planejada em C2b seguinte.
- Instrumentação do endpoint do serviço OR-Tools, semáforos Overpass, configurações completas, hashes de código/tiles e eventos internos de melhoria: permanecem no restante de C2b; esta fatia não declara captura total.
- Auditoria automática, geração/redução de contraexemplos e decisão de eficiência: permanecem nas fatias A, E e F de TASK-BG-075.
- Nenhuma alteração de solver, ranking, agrupamento, produto ou custo de rota.

## Testes de descoberta

A leitura de `buildDirectedDistanceMatrixAsync` mostrou dois defeitos caracterizados antes da correção:

- O callback de progresso era pulado nas células da diagonal: `processed` incluía a célula, mas o `continue` anterior ao callback impedia notificá-la. Para N=2, o total terminava em 3/4 apesar da matriz completa conter 4 entradas. O teste reproduziu o caso e a captura agora conta todas as células, inclusive N=1.
- A versão assíncrona não copiava `timeBreakdown`/`timeEvents` de `RoadRouteSegment` para `MatrixEntry`, ao contrário da versão síncrona. `evaluateRoute` lê esses campos da matriz, portanto a perna publicada no manifesto perdia a explicação temporal do motor `local-time`. O teste vermelho confirmou `undefined`; a correção preserva esses metadados sem alterar distância, duração ou escolha da rota.

## Aprendizados

O evento de matriz distingue o valor do provedor do valor normalizado que o runner usa. Comparar as duas rotas de construção da matriz revelou que assimetria de implementação invisível em testes apenas do provedor pode apagar evidência usada pelo manifesto. A instrumentação não mede eficiência: a escrita síncrona e a cópia de payloads precisam de protocolo próprio antes de comparar tempos.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. Executar um cenário conhecido pelo CLI com npm run lab:run -- --scenario .mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/scenario-normal-open.json --motor local --recipes imported-order-individual --run-id rf098-smoke --out-dir /tmp/rf098-smoke.
2. Durante a chamada, acompanhar tail -f /tmp/rf098-smoke/events.ndjson; confirmar eventos de início, preparação, linhas/progresso de matriz e tentativa antes do manifesto final.
3. Ao terminar, conferir que cada linha é JSON válido, seq cresce sem lacunas e o último evento informa sucesso; repetir com cancelamento ou erro fake nos testes para observar estado parcial.

Esta fatia não muda a tela; validação manual de UI não se aplica.

## Desfecho e Validacao Real

Smoke offline `rf098-smoke-normal`: 15 pontos, 225 pares dirigidos, 102 linhas NDJSON válidas, sequência contínua, 15 células por linha e último evento `run.terminal=complete`; uma tentativa completada e `summary.json.status=completed`. Evidência em `.mentor-saidas/routing-lab/TASK-RF-098/smoke-normal/`.

O teste de parcelas/eventos temporais foi registrado vermelho antes da correção; após a cópia no builder assíncrono, os testes focados de matriz e runner passaram (42/42). A bateria oficial passou em typecheck, lint, `npm run test` (2.008 testes em 172 arquivos) e build. Evidências dos gates: `docs-mentor/.evidencias/logs/TASK-RF-098-tipos-1791678549099.log`, `...lint-1791678572708.log`, `...testes-1791678611756.log` e `...build-1791678627256.log`. `node mentor.mjs verificar` aprovou 37 patches locais; a revisão da task examinou 12 arquivos e não registrou achados.

A validação manual foi dispensada com justificativa: esta fatia não muda distância, duração, sequência, score, elegibilidade, agrupamento ou seleção de rota; acrescenta telemetria e preserva parcelas temporais já calculadas no manifesto. A equivalência determinística com e sem captura, as falhas/cancelamento e os metadados foram cobertos por testes offline; o smoke CLI offline confirmou o diário completo. Nenhum serviço externo foi usado. Não usar esta rodada instrumentada como benchmark de eficiência.

### 3. Memória Operacional Estruturada
```json mentor:memoria
{
  "resultado": "O CLI grava events.ndjson desde a preparação, correlaciona chamadas HTTP do Valhalla, matriz dirigida original/normalizada e tentativas; preserva no manifesto parcelas temporais que o builder assíncrono descartava. Todos os gates passaram e o smoke sintético confirmou 225 pares em 15 linhas de matriz.",
  "aprendizados": [
    "Diagonal deve contar no progresso N², embora não invoque o provedor; ignorá-la produz um total incompleto para uma matriz já concluída.",
    "Builders síncrono e assíncrono precisam preservar o mesmo contrato de metadados temporais, pois o avaliador lê esses campos da matriz.",
    "O diário incremental permite distinguir falta de evidência de falha de receita por meio da sequência e do evento terminal.",
    "Medições feitas com gravação síncrona de eventos não servem como benchmark de eficiência sem campanha específica de overhead."
  ],
  "limites_conhecidos": [
    "A captura atual cobre CLI, Valhalla, matriz e limites de tentativa; ainda não instrumenta worker, IndexedDB/UI, serviço HTTP OR-Tools, Overpass nem decisões internas do solver.",
    "Interrupção abrupta ou falha de I/O pode deixar a última linha incompleta; sem run.terminal=complete a evidência é parcial.",
    "A matriz gera evidência O(n²), com coordenadas/payloads técnicos permitidos pela política local; nomes e CPFs não devem ser incluídos.",
    "Eventos registrados pelo CLI ainda não são consumidos pelo laboratório web nem analisados automaticamente para detectar eficiência ou defeitos."
  ]
}
```

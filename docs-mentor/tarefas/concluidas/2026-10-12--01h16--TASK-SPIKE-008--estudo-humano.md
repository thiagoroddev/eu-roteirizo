# TASK-SPIKE-008 · Validar medição comparável de memória e cache no routing-lab

<!-- mentor:plano:inicio -->
## Plano técnico — Portão 1

### Pergunta fechada

O routing-lab consegue medir, por amostra, o pico de memória do runner Node e do serviço Python OR-Tools sem atribuir ao processo errado o uso do outro? O ciclo atual conserva algum cache de aplicação entre repetições que permita chamar uma coorte de aquecida? A resposta fica limitada às duas fixtures já aprovadas e ao Linux disponível no SSD.

### Pedido e solução

Pedido original: “Prossiga para a próxima, seguindo o processo do mentor, woktree no ssd.” O pedido da iniciativa também exige conferir o registro e a aprovação antes da implementação, manter o checkout principal intacto, preservar as regras do domínio e classificar conclusões como defeito demonstrado, comportamento normal ou inconclusivo.

Não houve solução técnica sugerida pelo mantenedor. A proposta é um SPIKE descartável com probes nativos por processo, controles de memória alocada conhecida, inspeção do ciclo de vida de cache e campanha serial. O serviço Python e o runner Node serão observados separadamente.

### Alternativas profissionais

| Prática | Aderência ao caso | Custo |
|---|---|---|
| `process.resourceUsage().maxRSS` e `resource.getrusage(RUSAGE_SELF).ru_maxrss`, em processo novo por amostra | Mede o high-water do processo que executa o probe; separa Node de Python. O valor persiste durante a vida do processo, portanto não serve como pico isolado de cada requisição em um serviço longo. | APIs padrão, sem dependência; requer isolamento por amostra e normalização da unidade no Linux. |
| Linux `/proc/<pid>/status` (`VmHWM` e `VmRSS`) como contraprova | `VmHWM` permite conferir o pico do mesmo PID. `VmRSS` amostrado pode acompanhar um serviço, mas pode perder picos breves; `VmHWM` também acumula durante a vida do processo. | Sem dependência, porém específico de Linux; exige validar PID, unidade e presença do procfs. |

A combinação recomendada é usar os contadores nativos como fontes primárias por processo e conferir o processo Python com `VmHWM`. Não somar os valores dos processos para inferir memória simultânea total.

### Estado da arte e custo de oportunidade

A API oficial do Node descreve `process.resourceUsage()` como uso do processo corrente e expõe `maxRSS`: https://nodejs.org/api/process.html#processresourceusage. Python documenta `resource.getrusage()` e `ru_maxrss`: https://docs.python.org/3/library/resource.html. A documentação do kernel descreve procfs e os arquivos por processo: https://docs.kernel.org/filesystems/proc.html.

Não adicionarei biblioteca de telemetria ou ferramenta externa: o laboratório precisa distinguir os dois processos e já dispõe de APIs nativas. O custo novo é um harness descartável, testes de calibração e uma campanha curta; o timebox é de 2 a 4 horas. Isso evita integrar uma métrica antes de provar atribuição e lifecycle. Não há estimativa de ganho de qualidade, velocidade ou memória do produto.

### Réguas e protocolo

- **Piso de calibração:** processo sem buffer e processo novo com 64 MiB alocados e tocados página a página. Cada contador precisa responder ao controle positivo em pelo menos 48 MiB sobre o processo-base; abaixo disso, a fonte não é aceita.
- **Teto de referência:** os 64 MiB conhecidos, acrescidos do runtime e das bibliotecas carregadas. Esse teto calibra o instrumento, não limita o consumo do routing-lab ou do OR-Tools.
- **Padrão de conferência:** comparar `ru_maxrss` e `VmHWM` do mesmo PID Linux; diferença acima de 16 MiB ou campo ausente torna a amostra inconclusiva. Registrar unidade e processo, sem combinar os picos de Node e Python.
- **Campanha:** 30 amostras seriais por fixture, cada uma em processos isolados, para `benchmark-quality-8.json` e o controle RF-095. Só executar uma coorte de aplicação aquecida se o código demonstrar cache reutilizado entre requisições. Nesse caso, cada amostra começa em processo novo, recebe um aquecimento idêntico e mede o pico do processo depois desse aquecimento. Não limpar cache global do sistema. Guardar p50, p95, mínimo, máximo, n, falhas, fingerprints, versões e overhead do observador.

A inspeção já encontrou um serviço `HTTPServer` Python persistente, que invoca `solve_matrix_tsp` em cada POST, e provedores Node criados na execução do benchmark. A campanha confirmará se há cache reutilizado entre amostras; repetição, JIT e cache de página não serão chamados automaticamente de cache de rota.

### Arquivos e mudanças previstos

- `__utilidades-back-office__/routing-lab/spikes/memory-cache/probe.ts`: harness descartável, isolamento e metadados do processo Node/Linux.
- `__utilidades-back-office__/routing-lab/spikes/memory-cache/probe.py`: medição Python, leitura de procfs e controle de alocação.
- `__utilidades-back-office__/routing-lab/spikes/memory-cache/memory-cache.test.ts`: testes discriminatórios de alocação e fronteiras entre processos.
- `__utilidades-back-office__/routing-lab/spikes/memory-cache/README.md`: protocolo, lifecycle, limitações e replay.
- `.mentor-saidas/routing-lab/TASK-SPIKE-008/cases.json`: catálogo de fixtures e regimes permitidos.
- `.mentor-saidas/routing-lab/TASK-SPIKE-008/metrics.json`: dados brutos por amostra, PID, fonte e fingerprint.
- `.mentor-saidas/routing-lab/TASK-SPIKE-008/report.md`: resultado, classificação e limites da evidência.
- `docs-mentor/tarefas/abertas/TASK-SPIKE-008.json` e `.md`: plano estruturado e estudo humano integral.
- `docs-mentor/tarefas/abertas/TASK-BG-075.md`: reconciliar F com a resposta observada, sem reabrir fatias validadas.

### Pergunta do SPIKE e evidência esperada

Pergunta central: é possível atribuir picos de memória comparáveis ao runner Node e ao serviço Python OR-Tools por amostra, e o CLI conserva um cache de aplicação entre repetições que justifique um regime aquecido?

Não há critério de aceite com teste, conforme `.mentor/processos/teste.md` para SPIKE. A resposta será documentada em `.mentor-saidas/routing-lab/TASK-SPIKE-008/report.md`; o protocolo abaixo define como coletar evidência sem convertê-la em promessa de resultado.

A evidência experimental executará os probes de 64 MiB e a comparação `ru_maxrss`/`VmHWM`, registrará 30 amostras seriais por fixture em processos isolados e verificará fingerprints e falhas. Uma coorte aquecida só será criada se a inspeção do lifecycle demonstrar cache de aplicação reutilizado. O catálogo `cases.json` e os dados `metrics.json` preservarão fontes, PIDs, ambiente e regime.

O controle RF-095 será descrito como três endereços canônicos e cinco pacotes — comportamento normal. Rua+número permanece visível, e a campanha de memória não será usada para inferir defeito de rota ou qualidade.

### Reuso, decisões e habilidades

Reuso: `benchmarkSeries.ts`, `benchmarkOrtools.ts`, `ortoolsClient.ts`, `ortoolsServer.py`, `benchmark-quality-8.json`, controle `.mentor-saidas/routing-lab/TASK-RF-095/control/` e as APIs nativas de Node/Python/procfs. Novos artefatos ficam sob a pasta de SPIKE e no relatório da tarefa; não entram no produto.

ADR-002: preservar matriz dirigida, configuração e fingerprints; as fixtures sintéticas não validam ruas de campo. ADR-012: manter esta investigação coesa em M e registrar qualquer integração posterior como tarefa própria.

Habilidades de planejamento: `planejamento` e `consistencia-do-projeto`. Execução: `spike-e-investigacao`, `test-design` e `avaliacao-algoritmos-de-rota`. O SPIKE requer revisão humana da resposta final e de seus limites.

### Restrições reavaliadas

- Código e relatório permanecem dentro da fronteira de laboratório declarada; nada muda em `src/`, UI, worker ou solver de produção.
- Cada comparação mantém fixture, cenário, fórmula, orçamento e fingerprints compatíveis.
- A agregação de pacotes no mesmo endereço canônico de rua+número é comportamento normal; o controle de 3 endereços/5 pacotes não será tratado como perda.
- Endereço e número sem dado identificador pessoal permanecem visíveis. O relatório não adicionará nomes, CPF ou vínculo pessoal.
- Medição de memória não prova qualidade da rota, ótimo nem desempenho de campo; defeito funcional só será alegado com reprodução e oráculo independentes.

### Riscos e proporcionalidade

High-water marks de processos persistentes acumulam a vida do processo; por isso as amostras frias usam processos novos. Procfs é específico de Linux e polling pode perder picos; `VmRSS` é auxiliar, não substituto do high-water. Cache quente pode não existir no lifecycle atual; nesse caso será declarado não aplicável, sem fabricar um regime. Concorrência do host será registrada e não atribuída aos PIDs. Nenhuma dependência nova é necessária.

A tarefa é M e fica limitada a um protótipo descartável, duas fixtures existentes e uma resposta sobre mensuração/cache. F continua aberta para baselines humanos, validação de campo e eventual integração de memória.

### Portão 1

Plano aprovado pelo mantenedor em 12/10/2026 (“validado”), para executar este escopo no worktree próprio do SSD. A aprovação autoriza a execução descrita; fechamento e commit continuam dependentes do Portão 2.
<!-- mentor:plano:fim -->

## A resposta

O método consegue atribuir o pico de memória ao processo Node e ao serviço Python OR-Tools separadamente quando cada amostra começa em processos novos. No Linux atual, `process.resourceUsage().maxRSS` e `resource.getrusage(RUSAGE_SELF).ru_maxrss` responderam aos controles de 64 MiB; o cruzamento independente com `VmHWM` do mesmo PID diferiu 564 KiB no Node e 160 KiB no Python. Os processos não foram somados.

A campanha teve 30 amostras por fixture, 60/60 válidas, zero falhas e fingerprints estáveis de cenário, grafo e fórmula em cada coorte. OR-Tools concluiu tentativa viável em todas as amostras. No cenário sintético de oito entregas, Node p50/p95 foi 94.128/94.976 KiB e Python `VmHWM` 47.036/47.136 KiB. No controle RF-095, Node foi 95.588/96.104 KiB e Python 46.992/47.092 KiB. Mínimos, máximos, `n`, overhead e linhas por tentativa estão em `.mentor-saidas/routing-lab/TASK-SPIKE-008/report.md` e `metrics.json`.

A inspeção do ciclo e a campanha não encontraram cache de aplicação de rota/solução reutilizado entre requisições: o benchmark cria provedores a cada execução e o serviço Python executa o solver por POST. Uma coorte aquecida de cache de aplicação não se aplica. O cache de páginas do sistema, JIT e ruído do host continuam sem controle e não são apresentados como cache de rota.

## O que foi descartado

- `VmRSS` em polling não é fonte primária de pico: pode perder picos breves. Os contadores high-water são cumulativos durante a vida do processo, por isso cada amostra isolou ambos os processos.
- Somar picos de Node e Python não mede memória simultânea da árvore. O relatório mantém fontes e PIDs independentes.
- Uma repetição em processo novo não é uma coorte aquecida; sem cache de aplicação persistente, não há regime quente para comparar. Cache de página do sistema não foi limpo nem atribuído ao produto.
- Nenhuma biblioteca de telemetria foi necessária. Memória por processo não comprova qualidade da rota, ótimo, fidelidade geográfica ou eficiência em campo.
- O RF-095 de três endereços canônicos e cinco pacotes permanece comportamento normal. A fixture sintética de oito entregas permanece inconclusiva para qualidade ótima segundo F1; este SPIKE não reavalia qualidade e não demonstrou defeito.

## A tarefa que isto destrava

O método pode ser integrado a uma fatia formal de F para acrescentar memória de pico por processo às séries comparáveis, mantendo processo, PID, versão, configuração, overhead e fingerprints no artefato. Essa integração ainda não está registrada nem aprovada; não foi implementada aqui. Baseline humana histórica e validação em campo continuam pendentes e independentes. A decisão de uma coorte aquecida só deve voltar se o produto passar a conservar cache de aplicação entre execuções.

## Desfecho e Validação Real

O harness descartável ficou em `__utilidades-back-office__/routing-lab/spikes/memory-cache/`; as entradas e resultados estão em `.mentor-saidas/routing-lab/TASK-SPIKE-008/`. O comando `--render-report` regenera o resumo somente a partir dos `cases.json` e `metrics.json` concluídos, sem repetir a campanha. A agregação canônica de rua+número do controle não foi alterada, e endereço/número sem dado que identifique pessoa continuam visíveis.

A calibração passou com deltas de high-water de 70.652 KiB no Node e 65.536 KiB no Python; diferenças para `VmHWM` abaixo do limite de 16 MiB. As 60 amostras completaram com status OR-Tools viável. Não restou processo do serviço após a campanha. Tipos, lint, testes e build passaram na árvore final. Logs: `TASK-SPIKE-008-tipos-1791778000564.log`, `TASK-SPIKE-008-lint-1791778027911.log`, `TASK-SPIKE-008-testes-1791778127709.log` e `TASK-SPIKE-008-build-1791778151054.log`. A primeira repetição da suíte sem `ROUTING_LAB_PYTHON` selecionou `python3` sem OR-Tools e falhou; a repetição com o interpretador do ambiente aprovado passou, confirmando uma dependência de configuração do gate, não uma regressão do probe. A revisão leve inicial identificou o uso de `console.info/error`; a CLI foi ajustada para reutilizar `createCampaignLogger`, e a revisão final registrou zero achados. Validação humana aprovada pelo mantenedor em 12/10/2026; evidência registrada no dossiê da tarefa.

Armadilha de ambiente: uma primeira execução de TSX sob o sandbox bloqueou o socket IPC em `/tmp/tsx-1000/2.pipe` com `EPERM`. Os controles, gates e campanha foram então executados com a permissão de processo necessária no worktree do SSD; a campanha terminou normalmente. Isso não foi classificado como falha do instrumento nem alterou os dados da campanha.

```json mentor:memoria
{
  "resultado": "Instrumento por processo validado no Linux do SSD: 60 amostras completas, contadores calibrados e nenhum cache de rota/solucao de aplicacao reutilizado que justifique coorte aquecida.",
  "aprendizados": [
    "Node maxRSS e Python ru_maxrss podem ser medidos separadamente quando cada amostra usa processos novos; VmHWM do mesmo PID serve como contraprova independente.",
    "Uma amostra por processo evita atribuir ao caso atual o high-water acumulado de execucoes anteriores.",
    "Cache de pagina do sistema, JIT e cache de rota sao estados diferentes e precisam de rotulos distintos."
  ],
  "limites_conhecidos": [
    "A campanha e Linux/procfs especifica e nao mede memoria agregada simultanea da arvore de processos.",
    "Nao existe coorte quente de cache de aplicacao no lifecycle observado; a condicao do cache global do sistema permanece fora de controle.",
    "O resultado nao demonstra defeito de rota, otimo, baseline humana ou validade em campo; F continua aberta."
  ]
}
```

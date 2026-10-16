# SPIKE-008: medição de memória e cache

Este diretório contém probes descartáveis para avaliar uma pergunta metodológica da frente F. Não altera o runner de produção, o app, os algoritmos de rota nem o serviço OR-Tools.

## Uso

Execute os controles sem serviço ativo:

    node_modules/.bin/tsx __utilidades-back-office__/routing-lab/spikes/memory-cache/probe.ts --self-test --buffer-mib 64
    python3 __utilidades-back-office__/routing-lab/spikes/memory-cache/probe.py --self-test --buffer-mib 64

Execute uma campanha reproduzível no Linux com o Python que já contém OR-Tools:

    ROUTING_LAB_PYTHON=/caminho/do/python node_modules/.bin/tsx __utilidades-back-office__/routing-lab/spikes/memory-cache/probe.ts --campaign --runs 30

O smoke run pode usar --runs 1 --out-dir /tmp/routing-lab-memory-smoke; a campanha revisável usa 30 repetições por fixture e escreve em .mentor-saidas/routing-lab/TASK-SPIKE-008/. Para regenerar o resumo sem repetir as medições, use `node_modules/.bin/tsx __utilidades-back-office__/routing-lab/spikes/memory-cache/probe.ts --render-report`. O relatório traz mínimo, p50, p95, máximo, n e falhas; `metrics.json` mantém os dados por amostra. A CLI emite eventos Pino estruturados em stderr; stdout fica reservado ao JSON de controle e ao protocolo interno do worker.

## Protocolo

Cada amostra inicia um serviço Python local em porta temporária e um worker Node novo. O worker executa o benchmark agrupado com motor local, fórmula preset-modeled-time e orçamento de 1 segundo. O processo Node mede seu próprio process.resourceUsage().maxRSS; o harness lê VmHWM e VmRSS do PID Python antes e depois. O teste do probe Python também compara seu próprio resource.getrusage(RUSAGE_SELF).ru_maxrss com /proc/<pid>/status.

O controle de calibração aloca 64 MiB e toca uma página por vez. As fontes nativas e VmHWM precisam subir pelo menos 48 MiB e diferir no máximo 16 MiB no processo testado. Isso demonstra que o contador reage ao controle; não fornece um limite de memória do routing-lab.

O regime é de processo novo por amostra, com estado de aplicação vazio. O sistema operacional mantém seu cache de páginas e esse estado não é controlado. A repetição da CLI cria novos provedores em cada benchmark e o serviço Python executa o solver por requisição, sem cache de rota/solução observado no código. Portanto o protocolo não fabrica uma coorte aquecida. O aquecimento futuro precisará de outra tarefa se uma cache de aplicação persistente for introduzida.

As fixtures são benchmark-quality-8.json e o controle local RF-095 de três endereços canônicos e cinco pacotes. O controle 3/5 representa comportamento normal. Endereço e número permanecem visíveis se não identificarem uma pessoa; os artefatos guardam somente os campos técnicos necessários e não incluem nome ou CPF.

## Fontes e limites

- Node: https://nodejs.org/api/process.html#processresourceusage
- Python: https://docs.python.org/3/library/resource.html
- Kernel Linux: https://docs.kernel.org/filesystems/proc.html

O pico maxRSS/ru_maxrss é cumulativo durante a vida do processo, por isso cada amostra reinicia ambos os processos. A medição não soma processos, não limpa o cache global do host e não conclui qualidade, ótimo, fidelidade geográfica ou desempenho em campo.

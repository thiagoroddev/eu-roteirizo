# TASK-SPIKE-008 — Medição de memória e cache

## Resultado do instrumento

Calibração no host atual: passou nos controles Node e Python.
Cada amostra usa processos Node e Python separados. O pico de cada processo é reportado por seu PID; os valores não são somados. A coorte mede processos novos por amostra, não uma inicialização fria do cache de páginas do sistema.

## Ambiente

- **nodeVersion:** v26.10.0
- **pythonVersion:** Python 3.14.4
- **kernel:** 7.0.0-38-generic
- **platform:** linux
- **architecture:** x64
- **logicalCpus:** 12
- **cacheRegime:** fresh process per sample; OS page cache uncontrolled

## Calibração dos contadores

- Node: controle passou; delta do high-water 70652 KiB; diferença para VmHWM 564 KiB.
- Python: controle passou; delta de ru_maxrss 65536 KiB; diferença para VmHWM 160 KiB.

## Coortes

| Caso | Esperado | Amostras n/válidas/falhas | Fingerprints | Node min/p50/p95/max KiB | Python VmHWM min/p50/p95/max KiB |
|---|---:|---:|---|---:|---:|
| synthetic-quality-8 | 8 entregas / 8 pacotes | 30/30/0 | estáveis | 93412/94128/94976/95220 (n=30) | 46900/47036/47136/47140 (n=30) |
| rf095-control-3-addresses-5-packages | 3 entregas / 5 pacotes | 30/30/0 | estáveis | 93840/95588/96104/96180 (n=30) | 46880/46992/47092/47096 (n=30) |

Falhas em synthetic-quality-8: 0 de 30 amostras; as tentativas inconclusivas continuam em metrics.json.
Overhead de observação em synthetic-quality-8 (µs, min/p50/p95/max): Node 463/499/618/698 (n=30); leitura procfs Python 154/177/251/410 (n=30).

Falhas em rf095-control-3-addresses-5-packages: 0 de 30 amostras; as tentativas inconclusivas continuam em metrics.json.
Overhead de observação em rf095-control-3-addresses-5-packages (µs, min/p50/p95/max): Node 459/489/576/597 (n=30); leitura procfs Python 157/163/217/233 (n=30).

## Cache

Regime aplicado: processo novo por amostra, com estado de aplicação vazio. O benchmark cria provedores por execução; o serviço Python mantém HTTP, mas executa o solver por requisição e não mantém cache de rota/solução. Portanto não há coorte aquecida de cache de aplicação neste ciclo. JIT, cache de páginas do sistema e ruído do host não foram controlados e não são chamados de cache de rota.

## Classificação de domínio

- **synthetic-quality-8 — inconclusivo:** A fixture sintética de oito entregas continua inconclusiva para qualidade ótima conforme F1; esta campanha não reavalia sua rota.
- **rf095-control-3-addresses-5-packages — comportamento normal:** Três endereços canônicos com cinco pacotes são o controle de agregação normal; menor contagem de pontos não significa perda.

A campanha mede memória e não executa auditoria de qualidade da rota. Ela não demonstra defeito funcional nem ótimo. A agregação canônica do controle permanece normal; endereço e número sem dado que identifique pessoa continuam visíveis.

## Falhas e dados brutos

metrics.json preserva cada tentativa, PID, fonte, fingerprint, delta, resultado do solver, versão e overhead. cases.json declara fixtures, configuração e regime. O intervalo da campanha foi 2026-10-12T03:55:15.368Z a 2026-10-12T03:56:45.203Z.

## Limites

O high-water é acumulado durante a vida do processo; o isolamento limita cada processo a uma amostra. Procfs é específico de Linux. A medição não cobre consumo agregado da árvore, cache frio do sistema, referência humana, uso em campo, qualidade de rota ou desempenho operacional.

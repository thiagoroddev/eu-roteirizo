# Evidências científicas · TASK-BG-075

Esta é uma campanha de diagnóstico sobre código existente. Não é aprovação dos gates do projeto nem implementação do plano.

Base de código: `63fcf581e86a2bd88d1fd8ecda621ad8bbad5fb8`. Configurações completas de cada receita estão nos respectivos manifestos. Os 17 manifestos finais registram 253 tentativas. Há 791 verificações diagnósticas, 776 satisfeitas e 15 não satisfeitas. Uma destas é capacidade ausente de CLI; repetições entre motores/receitas não são defeitos independentes nem amostras de confiabilidade.

## Achados reproduzidos

| Camada | Evidência |
|---|---|
| Solver/receitas | Destino fixo desaparece na resposta OR-Tools; as duas receitas falham nos três motores. O runner as exclui corretamente. |
| Exportação | Cinco pacotes em três endereços viram três linhas no XLSX. |
| Snapshot/grafo | Restrição de conversão desaparece; busca no grafo passa de caminho legal com 341,42 m a caminho proibido com 200 m. |
| Map matching | Provedor não chega ao destino C, embora a busca no grafo alcance C pelo caminho legal A-B-D-C. |
| Integridade/ranking | Injeção de falha remove uma perna; validadores ainda aceitam a tentativa. Não é saída espontânea observada de uma receita. |
| Matriz/telemetria | Construção assíncrona perde timeBreakdown/timeEvents; distâncias e durações permanecem iguais à construção síncrona. |

O caso original de passagem pelas paradas 13/14 é compatível com o modelo: antecipação manteve a distância e alterou apenas um segundo, com sentido invertido entre matriz e traçado. Não foi provado ótimo global.

## Organização

- `campaign-summary.json`: consolidação e limitações.
- `results.json`, `integration-results.json`, `matrix-parity-probe.json`: resultados das três sondas.
- `checks.json`, `integration-checks.json`: entradas/esperados das verificações.
- `scenario-*.json`: cinco cenários criados pela fábrica canônica, com pacotes sintéticos.
- `probe-*.json`: manifestos de resultados; `cli-normal/summary.json` contém a paridade por runLabCli.
- `matrix-*.json`: matrizes dos motores locais. `integration-http.json`: pedidos/respostas Valhalla auto/pedestrian e versão/tiles.
- `restricted-graph*.json`: fixture e contraprovas que separam recarga, busca e matching.
- `missing-leg-injection.json`: tentativa original, mutação e decisões dos validadores.
- `events.json`, `integration-events.json`, `*.stdout.log`: eventos durante a execução; eventos de começo/fim de tentativa, sem instrumentação de toda a busca interna.
- `*.ts.txt`: capturas textuais dos scripts exatos da campanha; `artifact-sha256.json`: hashes SHA-256 dos arquivos, excluindo o próprio índice.

## Reproduzir

Pré-condições: checkout dessa revisão com dependências instaladas; Node registrado na sessão v26.10.0; serviços locais OR-Tools 9.15.6755 em 127.0.0.1:5050 e Valhalla 3.9.0 em 127.0.0.1:8002 (tileset 1791517562). Não iniciar/reconfigurar serviços automaticamente. Os scripts importam os módulos do checkout original por caminho absoluto e escrevem em `/tmp/lab-scientific-evidence`; preservar saídas antigas antes de repetir. Em outra máquina, ajustar apenas os caminhos numa cópia e registrar a adaptação.

Os fontes foram arquivados como `.ts.txt`, sem alterar bytes, para que o lint não os trate como módulos mantidos. Copie cada captura para `/tmp` com extensão `.ts` antes de executá-la. A partir da raiz do checkout:

```bash
cp .mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/lab-scientific-probe.ts.txt /tmp/lab-scientific-probe.ts
node_modules/.bin/esbuild /tmp/lab-scientific-probe.ts --bundle --platform=node --format=esm --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" --outfile=/tmp/lab-scientific-probe.mjs
node /tmp/lab-scientific-probe.mjs
cp .mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/lab-integration-probe.ts.txt /tmp/lab-integration-probe.ts
node_modules/.bin/esbuild /tmp/lab-integration-probe.ts --bundle --platform=node --format=esm --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" --outfile=/tmp/lab-integration-probe.mjs
node /tmp/lab-integration-probe.mjs
cp .mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/lab-matrix-probe.ts.txt /tmp/lab-matrix-probe.ts
node_modules/.bin/esbuild /tmp/lab-matrix-probe.ts --bundle --platform=node --format=esm --outfile=/tmp/lab-matrix-probe.mjs
node /tmp/lab-matrix-probe.mjs
```

Scripts terminam normalmente mesmo com defeitos encontrados: a classificação está nos checks, não no código de saída desses arneses diagnósticos. O comando de auditoria proposto terá contrato próprio de códigos de saída. `undefined` não é serializável em JSON; nos checks de matriz a ausência de actual junto de expected não vazio representa campo perdido, não resultado zero.

Os cenários OR-Tools usam GREEDY_DESCENT e limite 1 s para esta campanha. Nenhuma métrica de velocidade de execução foi certificada. Determinismo de timestamps/tempo de solver não é esperado; comparar configuração, validade, sequências quando únicas e custos com tolerâncias declaradas. Campo real/OSM e calibração de serviço precisam de evidência adicional. O plano integral, aprovado para a primeira fatia A, está em `docs-mentor/tarefas/abertas/TASK-BG-075.md`.

## Contraprova solicitada: pontos agrupados e identidade de pacotes

Agrupar rua + número em um único ponto é comportamento esperado. A verificação adicional usou o importador real `parseRawSpreadsheet`, além de abrir o XLSX.

| Etapa | Pontos/endereço | Pacotes |
|---|---:|---:|
| Cenário original | 3 | 5 |
| XLSX atual reimportado | 3 | 3 |
| XLSX de controle reimportado | 3 | 5 |

O controle preserva uma linha por pacote, repetindo rua, número, coordenada e Stop dos pacotes do mesmo endereço. O importador continua produzindo os mesmos 3 pontos, com todos os 5 pacotes. Na exportação atual desapareceram os rastreios sintéticos `TEST-0-1`, `TEST-0-2`; não há coluna alternativa que os conserve. O agrupamento não é o defeito.

`package-roundtrip-results.json` contém fonte, linhas, multiconjuntos de rastreios e checks; `package-roundtrip-probe.ts.txt` é o script da contraprova; `control-multi-package.xlsx` é o controle. Esta contraprova adicional tem 4 verificações (3 satisfeitas); não altera retroativamente as contagens da campanha anterior.

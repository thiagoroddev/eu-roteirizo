# Evidências · TASK-RF-094 · primeira fatia A

Resultados de auditoria offline, com execução real do comando npm e oráculos independentes. Não é campanha completa nem garantia de ausência de bugs.

- `replay_2026-10-09T12-02-08-287Z/summary.json`: sete replays, todos com o código esperado. Controles normal e três pontos/cinco pacotes: 0. Perna removida, exportação que perde pacotes e parcelas temporais perdidas: 1. Sem matriz e arquivo original sem matriz: 2.
- `replay_2026-10-09T12-02-08-287Z/inputs/reimport-*.json`: saídas do importador real sobre os dois XLSX da campanha TASK-BG-075. Nos dois casos há três pontos; o controle conserva cinco pacotes e o arquivo atual somente três. A origem das entradas e comandos está na captura textual do script.
- `mutations_2026-10-09T12-02-44.554Z/summary.json`: quatro mutantes direcionados, quatro detectados por AssertionError. Fontes restaurados byte a byte e conferidos por SHA-256. Não é score de mutação de todo o projeto.
- Capturas `*.txt` preservam os arneses usados, sem serem fontes mantidos do produto. `artifact-sha256.json` cobre os payloads, excluindo o próprio índice.

## Cobertura e limites

| Camada | Referência independente e evidência | Ainda não aferido |
|---|---|---|
| Universo e pacotes | Multiconjuntos; exportação versus importador real; controle agrupado | Calibração de dados reais e formatos sem identidade estável |
| Sequência e extremos | Arcos esperados; perna ausente/invertida/duplicada; destino fixo; retorno e extremos externos | Todas as combinações com ancoragem dinâmica |
| Custos | Parcelas, métricas e cada par; erros compensatórios | Recalcular atendimento/caminhada a partir da realidade |
| Matriz/telemetria | Matriz capturada versus pernas do mesmo motor/perfil | Captura automática de todas as matrizes de paradas |
| Qualidade | Enumeração até oito entregas, com limites explícitos | Ótimo operacional/agrupado; bounds grandes; benchmarks de eficiência |
| Grafo de referência | Dijkstra com direção e no/only turn e via-way em fixtures | Certificação do OSM real, matching do produto e acesso de campo |
| Interface e execução ao vivo | Replay do arquivo da interface; auditor offline | Gerador compartilhado, equivalência UI/Node completa, eventos live |

Tipos, lint, suíte completa (167 arquivos, 1879 testes) e build passaram pelos comandos declarados do Mentor. Os 24 testes novos passaram e são subconjunto da suíte. Logs de gates estão em `docs-mentor/.evidencias/logs/`; status de gate não deriva da quantidade de checks desta pasta. A narrativa aberta registra os caminhos exatos e a revisão leve.

Após sincronização da branch com `origin/main`, gates reaplicados: tipos, lint, testes e build passaram. Versão sincronizada e hashes dos logs estão em `execution.json`. A primeira tentativa de lint sobre a nova base apontou 10 diferenças de Prettier em linhas recém-integradas do teste do Mentor; a formatação foi corrigida sem mudança de lógica antes do lint verde.

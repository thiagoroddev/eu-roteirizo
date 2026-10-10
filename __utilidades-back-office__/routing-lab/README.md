# Laboratório de Roteirização (`routing-lab`)

O **Laboratório de Roteirização** é um ambiente isolado de bancada experimental e pesquisa algorítmica para o sistema *Eu Roteirizo*. Ele permite executar e comparar estratégias sobre matrizes viárias dirigidas (OpenStreetMap e sintética). Os provedores locais reutilizam o roteamento de `src/`; os novos oráculos offline não chamam sua busca ou seus validadores.

---

## 1. Princípios Arquiteturais

1. **Isolamento Completo**: Nenhuma linha do motor de produção em `src/` foi modificada para viabilizar o laboratório.
2. **Matriz Viária Dirigida Compartilhada**: A malha viária e a matriz de distâncias/tempos dirigida são pré-calculadas uma única vez por rodada, garantindo comparação isonômica entre todas as receitas.
3. **Avaliação por Fórmulas**: O avaliador recalcula métricas a partir da sequência. Esse recálculo sozinho não comprova integridade; o auditor independente confere os escopos declarados abaixo.
4. **Reproduzibilidade e Integridade Criptográfica**: Cada rodada gera um manifesto canônico com assinaturas SHA-256 estáveis do cenário, malha viária, endpoints e fórmulas.
5. **Trilha de Decisão**: As receitas instrumentadas registram candidatos e decisões para inspeção. A cobertura varia por receita; ter logs não equivale a comprovar correção.

---

## 2. Como Usar

### 2.1. Bancada Visual no Navegador
Para abrir a interface gráfica do laboratório com mapa interativo Leaflet, controles de extremos, catálogo de receitas e navegador passo a passo:

```bash
npm run dev:lab
```
Acesse a aba **Laboratório** no menu superior da aplicação.

### 2.2. Execução Automatizada via Linha de Comando (CLI)
Para rodar benchmarks determinísticos via Node.js:

```bash
# Executa cenário padrão com receitas e fórmula canônicas
npm run lab:run

# Executa cenário específico exportado
npm run lab:run -- --scenario caminho/para/cenario.json --formula preset-vehicle-distance
```
Os manifestos e relatórios de auditoria são gerados em `.mentor-saidas/routing-lab/<runId>/`.

### 2.3. Auditoria e Explicabilidade por IA (`lab:explain`)
Para que um agente de IA (ou desenvolvedor) compreenda detalhadamente cada decisão tomada por um algoritmo em uma rodada:

```bash
# Resumo dos passos da primeira tentativa concluída com trilha
npm run lab:explain -- --file .mentor-saidas/routing-lab/<runId>/summary.json

# Inspeciona um passo específico com todas as opções candidatas e deltas viários
npm run lab:explain -- --file experimento.json --recipe nearest-neighbor-road-v1 --step 1

# Exporta em JSON estruturado para análise programática por IA
npm run lab:explain -- --file experimento.json --json
```

---

### 2.4. Ambiente dos testes de integração OR-Tools

A CI usa Python **3.14.4** e OR-Tools **9.15.6755**. As dependências Python diretas e transitivas estão fixadas em `requirements-ortools.txt`. Para reproduzir esse ambiente em Linux:

```bash
python3.14 -m venv /tmp/roteirizo-ortools
/tmp/roteirizo-ortools/bin/python -m pip install -r __utilidades-back-office__/routing-lab/requirements-ortools.txt
/tmp/roteirizo-ortools/bin/python -m pip check
ROUTING_LAB_PYTHON=/tmp/roteirizo-ortools/bin/python npm run test:lab
```

`ROUTING_LAB_PYTHON` seleciona o executável Python nos testes diretos e HTTP. Sem essa variável, os testes usam `python3` do `PATH`. Python ausente, pacote ausente, timeout ou falha ao iniciar o servidor reprovam a integração com diagnóstico; não são testes aprovados nem dispensas silenciosas. Os testes HTTP iniciam seu próprio serviço na porta 5057 e aguardam seu encerramento.

## 3. Catálogo de Receitas e Algoritmos

| ID da Receita | Nome | Descrição |
|---|---|---|
| `imported-order-individual` | Ordem Original de Importação | Linha de base (baseline) preservando estritamente o romaneio humano importado |
| `nearest-neighbor-road-v1` | Vizinho Mais Próximo Viário | Construtor heurístico guloso guiado pela malha dirigida |
| `cheapest-insertion-road-v1` | Inserção Mais Econômica | Constrói a rota minimizando o desvio marginal (detour) no circuito |
| `two-opt-directed-v1` | 2-opt Dirigido | Refinador local que testa inversões de arcos com recálculo dirigido |
| `relocate-road-v1` | Realocação Direta (Relocate) | Refinador que move paradas isoladas sem inverter sentidos de mão única |
| `spike-individual-lab-v1` | Spike-003 Individual Lab | Adaptador da heurística histórica (Multi-Start NN + 2-opt) |

---

## 4. Estrutura de Diretórios

```
__utilidades-back-office__/routing-lab/
├── core/               # Tipos canônicos, runner, manifest, trace, budget, endpoints
├── algorithms/         # Implementações isoladas das receitas algorítmicas
├── formulas/           # Definição e avaliador de pontuação de rotas
├── providers/          # Provedores de malha viária (LocalRoadProvider, SyntheticRoadProvider)
├── references/         # Cópias e adaptadores históricos imutáveis (SPIKE-003)
├── browser/            # Interface gráfica, Web Worker, hooks e componentes React
├── node/               # Ferramentas CLI (run.ts, explain.ts, corpusAdapter.ts)
└── README.md           # Este documento de referência operacional
```

## 5. Auditor independente offline (`lab:audit`)

Após `npm ci`, a execução usa tsx local, com versão travada no lockfile. O auditor não acessa rede nem executa receitas. Lê o manifesto com `scenario`, ou o pacote `{manifest, scenario}` exportado na interface. Para manifesto sem cenário incorporado, forneça `--scenario`.

```bash
npm run lab:audit -- --file experimento.json --matrix matriz.json --out-dir .mentor-saidas/routing-lab/minha-auditoria
npm run lab:audit -- --file summary.json --scenario cenario.json --matrix matriz.json --exported-scenario cenario-reimportado.json
```

A matriz opcional é um array de `MatrixEntry`, com `fromId`, `toId`, `distanceMeters`, `durationSeconds`, `isConnected` e, quando disponíveis, evidência e parcelas temporais. Os pares devem pertencer às âncoras da tentativa: matriz de entregas individuais não serve como substituta de matriz das paradas agrupadas. Sem ela, os testes de integridade disponíveis são executados, mas custo por par e qualidade ficam inconclusivos. A captura automática destas matrizes ainda depende da próxima fatia do plano.

`--exported-scenario` recebe JSON do cenário **reimportado**, após usar o importador real do XLSX; o auditor não abre planilhas diretamente. Compara multiconjuntos de rastreios estáveis. Um endereço com vários pacotes deve continuar como um ponto no mapa: quantidade de pontos e quantidade de pacotes não precisam coincidir. IDs regenerados na importação também não precisam coincidir. Sem rastreios estáveis, não presume perda pela contagem de marcadores.

São produzidos `findings.json` e `report.md`, com classificação, escopos aferidos, limites e SHA-256 dos arquivos lidos. Não reutilize diretório de saída preenchido. Opção desconhecida, repetida, formato inválido e entrada acima de 64 MiB são rejeitados.

| Saída | Significado |
|---|---|
| 0 | Nenhuma violação nos escopos aferidos; pode haver gap de qualidade ou limite de medição |
| 1 | Violação de contrato detectada, mesmo que também falte evidência de outro escopo |
| 2 | Entrada inválida, evidência insuficiente ou tentativa sem resultado completo válido |

Os achados distinguem `contract-violation`, `quality`, `measurement-limit`, `environment` e `insufficient-evidence`. Uma tentativa cancelada/falha isolada exige investigação; colocá-la como elegível/vencedora viola o contrato. Uma heurística acima do mínimo exato não é automaticamente um defeito.

A auditoria confere cobertura de endereços/pacotes, partição agrupada, extremos, continuidade de pernas, parcelas e contagens, conservação de custo veicular e custo de cada par. Considera o arco final de retorno sem contar nova entrega. Usa tolerâncias de 0,001 s e 0,02 m. Parcelas do `/route` do Valhalla não são forçadas a igualar a duração arredondada de sua matriz. A matriz fornecida é evidência de entrada, não uma certificação da malha real.

Para até oito entregas individuais, a enumeração verifica o menor **tempo veicular da matriz** respeitando extremos. Não certifica o objetivo operacional completo, agrupamento ótimo, legalidade dos dados OSM, geocodificação, calibração de serviço, desempenho ou ausência de todos os bugs. Acima do limite, o resultado exato fica inconclusivo. A referência Dijkstra independente trata grafos dirigidos e restrições de conversão nas fixtures pequenas; não substitui validação de campo.

Controles e contraprovas ficam em `node/audit.test.ts` e `node/oracles.test.ts`. O agrupamento normal de três pontos/cinco pacotes é controle explícito. O plano `TASK-BG-075` separa as próximas entregas: fábrica compartilhada UI/Node, campanhas com captura completa e eventos em tempo real, correção dos defeitos comprovados, geração/redução de contraexemplos e medição de eficiência. Esta primeira entrega automatiza a auditoria de artefatos; não executa essa campanha inteira.

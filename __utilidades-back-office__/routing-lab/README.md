# Laboratório de Roteirização (`routing-lab`)

O **Laboratório de Roteirização** é um ambiente isolado de bancada experimental e pesquisa algorítmica para o sistema *Eu Roteirizo*. Ele permite executar, comparar, auditar e explicar diferentes estratégias e heurísticas de roteirização sobre matrizes viárias dirigidas (OpenStreetMap e sintética), sem acoplamento ao motor de produção em `src/`.

---

## 1. Princípios Arquiteturais

1. **Isolamento Completo**: Nenhuma linha do motor de produção em `src/` foi modificada para viabilizar o laboratório.
2. **Matriz Viária Dirigida Compartilhada**: A malha viária e a matriz de distâncias/tempos dirigida são pré-calculadas uma única vez por rodada, garantindo comparação isonômica entre todas as receitas.
3. **Avaliação Neutra por Fórmulas**: As métricas físicas (distância veicular, tempo em trânsito, caminhada a pé, giro em U) são auditadas de forma neutra por um avaliador desacoplado da saída interna dos algoritmos.
4. **Reproduzibilidade e Integridade Criptográfica**: Cada rodada gera um manifesto canônico com assinaturas SHA-256 estáveis do cenário, malha viária, endpoints e fórmulas.
5. **Explicabilidade Algorítmica e Trilha de Decisão**: A cada passo, os algoritmos registram as opções candidatas avaliadas, os deltas de custo viário e a justificativa da decisão (para consumo tanto visual quanto por agentes de IA).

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
# Resumo de todos os passos em tabela Markdown
npm run lab:explain -- --file .mentor-saidas/routing-lab/<runId>/manifest.json

# Inspeciona um passo específico com todas as opções candidatas e deltas viários
npm run lab:explain -- --file experimento.json --recipe nearest-neighbor-road-v1 --step 1

# Exporta em JSON estruturado para análise programática por IA
npm run lab:explain -- --file experimento.json --json
```

---

## 3. Catálogo de Receitas e Algoritmos

| ID da Receita | Nome | Descrição |
|---|---|---|
| `imported-order-individual` | Ordem Original de Importação | Linha de base (baseline) preservando estritamente o romaneio humano importado |
| `nearestNeighbor-road-v1` | Vizinho Mais Próximo Viário | Construtor heurístico guloso guiado pela malha dirigida |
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

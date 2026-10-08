# Roteiro de Validação e Benchmark: Google OR-Tools vs Heurísticas

Este guia orienta o operador técnico a executar, parametrizar e interpretar os relatórios de benchmark comparativo entre a metaheurística **Google OR-Tools** e as **heurísticas clássicas** (Nearest Neighbor, Cheapest Insertion, Relocate) implementadas no Laboratório de Roteirização (`routing-lab`).

---

## 1 · Pré-requisitos de Ambiente

Para executar as receitas OR-Tools, a ponte local Python deve estar ativa:

1. **Ativar o ambiente virtual e iniciar o servidor na porta 5050:**
   ```bash
   /run/media/th/SSD-Sandisk/ubuntu/repositorios/valhalla-teste/.venv/bin/python3 __utilidades-back-office__/routing-lab/providers/ortoolsServer.py --port 5050
   ```
2. **Verificar a conectividade HTTP:**
   ```bash
   curl -s http://127.0.0.1:5050/health
   # Resposta esperada: {"status": "ok", "service": "ortools-local-bridge", "ortoolsAvailable": true, "version": "..."}
   ```

> [!NOTE]
> Se o servidor estiver desligado, o benchmark executa em modo resiliente: os baselines locais continuam rodando e as tentativas OR-Tools são marcadas como `FALHA / SERVIÇO INDISPONÍVEL` sem travar a rodada.

---

## 2 · Execução do Benchmark via Linha de Comando (CLI)

O projeto disponibiliza o script `lab:benchmark-ortools` cadastrado em `package.json`.

### 2.1 Execução Padrão Rápida (Cenário Sintético 10 pontos, 2s por variante)
```bash
npm run lab:benchmark-ortools -- --synthetic 10 --time-limits 2 --metrics duration,distance
```

### 2.2 Execução com Romaneio Real Anonimizado (Ipanema)
```bash
npm run lab:benchmark-ortools -- --scenario __utilidades-back-office__/romaneios/06-07-26/dadas/2026-07-06-V6CY-IPANEMA.json --time-limits 5,10
```

### 2.3 Opções e Parâmetros Aceitos pelo CLI
| Parâmetro | Descrição | Exemplo de Uso |
|---|---|---|
| `--scenario <caminho>` | Caminho para arquivo JSON de cenário/romaneio | `--scenario caminho/cenario.json` |
| `--synthetic <N>` | Gera cenário sintético controlado com N entregas | `--synthetic 15` |
| `--time-limits <lista>` | Tempos limites em segundos para o solver OR-Tools (separados por vírgula) | `--time-limits 2,5,10` |
| `--metrics <lista>` | Métricas de custo otimizadas pelo solver (`duration`, `distance`) | `--metrics duration,distance` |
| `--motor <id>` | Motor de roteamento viário (`local`, `local-time`, `valhalla`) | `--motor local` |
| `--formula <id>` | Fórmula de avaliação física da bancada | `--formula preset-modeled-time` |
| `--url <url>` | URL base do serviço OR-Tools | `--url http://127.0.0.1:5050` |
| `--only-individual` | Executa apenas a modalidade individual | `--only-individual` |
| `--only-grouped` | Executa apenas a modalidade paradas agrupadas | `--only-grouped` |
| `--out-dir <dir>` | Diretório de saída dos relatórios (padrão: `.mentor-saidas/benchmark-ortools`) | `--out-dir .mentor-saidas/meu-bench` |

---

## 3 · Interpretação dos Relatórios Gerados

Ao término de cada rodada, o CLI grava dois artefatos:
- `.mentor-saidas/benchmark-ortools/resultado.json`: Manifesto completo com telemetria estruturada.
- `.mentor-saidas/benchmark-ortools/resumo.md`: Relatório formatado em Markdown com tabelas e destaques.

### 3.1 Isolamento de Tempos Computacionais
O benchmark separa estritamente três horizontes de tempo:
1. **Tempo de Montagem da Matriz Viária (`matrixBuildMs`):**
   - Custo computacional de roteamento no grafo OSM para gerar as distâncias e tempos par a par.
   - Comum e idêntico para todos os concorrentes da rodada.
2. **Tempo de Resolução do Solver (`solveDurationMs`):**
   - Tempo gasto estritamente dentro da biblioteca C++ do OR-Tools durante o `SolveWithParameters`.
   - Isolado de overhead de rede local HTTP, serialização JSON e validação do Node.js.
3. **Duração Total da Receita (`executionDurationMs`):**
   - Duração ponta a ponta observada pelo runner da bancada.

### 3.2 Discriminação de Status: Viabilidade vs Ótimo Global
- **Status `VIÁVEL (ROUTING_SUCCESS)`:** O solver encontrou uma sequência que visita todos os nós respeitando sentidos de direção e restrições. **Não prova ótimo global**. Solvers combinatoriais em problemas NP-difíceis encerram a busca local por metaheurística (`Guided Local Search`) quando o tempo limite expira.
- **Status `TIMEOUT (ROUTING_FAIL_TIMEOUT)`:** O tempo concedido expirou antes de encontrar qualquer solução inicial viável.
- **Status `HEURÍSTICA LOCAL`:** Algoritmo determinístico local (ex.: Vizinho Mais Próximo).

---

## 4 · Replicação Visual na Interface Web (`routing-lab`)

Para validar visualmente o comportamento e a alternância de métricas:
1. Inicie a interface do laboratório:
   ```bash
   npm run dev:lab
   ```
2. Abra o navegador em `http://localhost:5173`.
3. Selecione o cenário desejado (ex.: "Romaneio Exemplo: Copacabana e Ipanema").
4. No catálogo de receitas, ative simultaneamente:
   - *Vizinho Mais Próximo (Nearest Neighbor)*
   - *Inserção Mais Econômica (Cheapest Insertion)*
   - *Google OR-Tools (Individual)* e/ou *Google OR-Tools (Paradas Agrupadas)*
5. No modal de configuração da receita OR-Tools (ícone de engrenagem), alterne entre:
   - Métrica Objetivo: **Duração do Trecho** vs **Distância do Trecho**.
   - Tempo Limite: **5s** ou **10s**.
6. Clique em **Executar Rodada**.
7. Verifique na tabela da bancada e no dossiê de inspeção que a avaliação física (Score, Distância Veicular, Tempo Operacional) é calculada de forma neutra pelo mesmo motor para todas as receitas.

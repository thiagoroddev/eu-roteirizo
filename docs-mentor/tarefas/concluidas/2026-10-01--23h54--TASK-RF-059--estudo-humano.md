# TASK-RF-059 · Evoluir o laboratório para comparar receitas individuais e agrupadas sobre romaneios brutos e referências humanas completas ou parciais

> **Requisito:** RF-64  
> **Tipo:** Épico Coordenador (Agregador de Engenharia)  
> **Cerimônia:** Strict · **Esforço:** G (Humano) / XG (IA)  
> **Origem / Rascunhos:** `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/`

---

## 1. Problema e Objetivos Estruturais do Épico

O objetivo central deste épico foi conceber, desenhar e construir a bancada científica do **Laboratório de Roteirização Experimental** (`__utilidades-back-office__/routing-lab/`). O laboratório viabilizou:
1. Importação transparente de romaneios brutos reais (planilhas `.xlsx` com dezenas de entregas) e roteiros JSON exportados como referência humana para inspeção visual;
2. Modelagem rigorosa de paradas agrupadas por densidade urbana e raio de tolerância pedestre;
3. Comparação científica simultânea e concorrente de heurísticas clássicas e avançadas (Nearest Neighbor, 2-opt, Cheapest Insertion, Relocate e SPIKE adaptada);
4. Avaliação desacoplada por fórmulas matemáticas configuráveis e premissas físicas reais;
5. Suporte a dois motores de malha urbana: o motor local em grafo com A* e o motor C++ de alta performance Valhalla com dados OpenStreetMap do Rio de Janeiro;
6. Traçado fidedigno de percursos veiculares e caminhadas pedestres em calçadas;
7. Dossiê Analítico com síntese detalhada e explicabilidade de dados para auditoria por humanos e IAs.

---

## 2. Composição e Síntese das Fatias Concluídas

O épico foi planejado e executado através de 27 fatias diretas entregues em ciclos sucessivos, cobrindo todos os módulos da arquitetura:

### Frente A · Contratos de Domínio, Agrupamento e Referência Humana
* `TASK-RF-061`: Preservação do domínio de paradas e suporte a referências humanas.
* `TASK-RF-062`: Derivação de recortes comparáveis sem contaminação da referência.
* `TASK-RF-063`: Cálculo detalhado de atendimento, caminhada e custos de paradas agrupadas.
* `TASK-RF-065`: Agrupamento espacial inicial configurável com geração de âncoras.
* `TASK-BG-028`: Isolamento definitivo entre roteiro JSON de referência visual e dados brutos de entrada.

### Frente B · Fórmulas de Avaliação e Desacoplamento de Métricas
* `TASK-RF-060`: Rótulos em português e ajuda acessível para fórmulas e premissas.
* `TASK-RF-064`: Métricas extensíveis e termos ponderados por fórmula.
* `TASK-RF-071`: Interface interativa do editor de fórmulas e controles executáveis de agrupamento.

### Frente C · Algoritmos, Heurísticas e Seleção Dirigida
* `TASK-RF-074`: Adaptação de heurísticas com custos pedestres completos e compatibilidade veicular.
* `TASK-RF-066`: Aplicação de objetivo efetivo em heurísticas construtivas.
* `TASK-RF-067`: Refinamento de sequências dirigidas com busca local sobre paradas.

### Frente D · Infraestrutura, Execução Assíncrona e Paridade
* `TASK-BG-025`: Rastreabilidade de proveniência de caminhos e estimativas.
* `TASK-BG-026`: Separação de validade, cobertura e elegibilidade de tentativas.
* `TASK-BG-027`: Reconciliação dos relatórios analíticos com snapshots de execução.
* `TASK-RF-068`: Persistência versionada de pacotes, cenários e resultados no IndexedDB/LocalStorage.
* `TASK-RF-069`: Paridade determinística de execução entre Web Worker e CLI Node.js.
* `TASK-RF-070`: Orçamento temporal, telemetria de progresso e cancelamento cooperativo.

### Frente E · Cartografia, Visualização e Geometrias Urbanas
* `TASK-RF-075`: Catálogo de receitas e filtragem visual por modalidade.
* `TASK-RF-072`: Inspeção espacial de circuitos a pé e navegação de paradas no mapa Leaflet.
* `TASK-RF-076`: Categorização visual de receitas na tabela comparativa e dossiê reconciliado.
* `TASK-RF-077`: Telemetria de paradas agrupadas e navegação rica nos popups do mapa.
* `TASK-RF-078`: Traçado viário de caminhada em circuitos a pé sobre a malha urbana.
* `TASK-RF-079`: Traçado de circuitos pedestres com continuidade lateral simulando calçadas.
* `TASK-RF-073`: Auditoria comparativa e ranking físico contra referências humanas.

### Frente F · Integração de Motor C++ de Mercado (Valhalla)
* `TASK-SPIKE-004`: Prova de conceito e viabilidade do Valhalla C++ rodando localmente no PC.
* `TASK-RF-084`: Integração do Valhalla como provedor de rotas e matrizes de tempo/distância O(1).
* `TASK-RF-083`: Parametrização avançada de semáforos, curvas e travessias com unificação do modal de ajustes e chunking resiliente de geometrias.

---

## 3. Gestão de Escopo e Tarefas Posteriores

Conforme alinhamento estratégico, o escopo fundador de construção do laboratório está integralmente satisfeito. Tarefas de refinamentos adicionais, novas ideias e anotações de estudo foram desacopladas do épico:
- `TASK-RF-080` (Registrar observações, hipóteses e resultados de estudos): desacoplada como tarefa autônoma na fila de reserva para implementação futura independente.
- `TASK-BG-034`, `TASK-RF-081` e `TASK-RF-082`: cadastradas como melhorias evolutivas na fila de reserva.

---

## Desfecho e Conclusão do Épico

### 1. Comportamento e Entrega Consolidada
O Laboratório de Roteirização Experimental (`routing-lab`) está 100% construído, operacional e validado. Ele entrega à equipe de engenharia uma bancada de experimentação matemática e empírica de nível industrial:
- Processa romaneios reais de alta densidade urbana com dezenas de entregas em poucos segundos;
- Alterna perfeitamente entre o motor heurístico em grafo A* e a malha viária real do Valhalla C++;
- Executa rodadas concorrentes no navegador via Web Worker sem travamento de UI;
- Gera relatórios analíticos completos em Markdown formatados para auditoria rápida por operadores e modelos de linguagem;
- Garante total isolamento do código de produção do app em `src/`, servindo como laboratório seguro em `__utilidades-back-office__/`.

### 2. Armadilhas Técnicas e Aprendizados do Épico
1. **Contaminação de Referência vs Avaliação Pura:** A separação precoce entre o roteiro de referência visual (JSON) e a entrada bruta (romaneio) foi fundamental para impedir que algoritmos copiassem viés humano.
2. **Desacoplamento entre Otimização e Avaliação:** Estabeleceu-se uma distinção clara entre os custos físicos usados durante a busca heurística (distância, tempo viário e pedestre) e a função de avaliação com pesos atribuídos pela equipe de negócios.
3. **Escalabilidade em Grafos Urbanos:** A integração do Valhalla com matrizes pré-computadas resolveu gargalos de CPU no navegador, permitindo simulações instantâneas de 50+ paradas com traçados viários fiéis às regras de trânsito.
4. **Resiliência de Requisições:** A aplicação de chunking transparente de waypoints no cliente protegeu o sistema contra tetos de requisições de motores externos.

### 3. Conclusão dos Gates e Estado Final
- Todas as 27 fatias foram concluídas com 100% dos testes e gates aprovados.
- A suíte de testes do projeto conta com 143 suítes e 1479 testes automatizados passando sem falhas.
- O épico `TASK-RF-059` é encerrado formalmente com êxito pleno em todas as suas metas arquiteturais.

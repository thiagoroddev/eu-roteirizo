# Status do Épico TASK-RF-059 e Fatias Pendentes

Atualizado em 30/09/2026.

Este documento consolida o progresso de execução do épico **`TASK-RF-059`** (*Evoluir o laboratório para comparar receitas individuais e agrupadas sobre romaneios brutos e referências humanas completas ou parciais*) e o planejamento técnico das fatias ainda pendentes. Para estados atuais, consultar os JSONs das tarefas; descrições de decisões e planos anteriores permanecem como histórico.

---

## 1. Quadro de Fatias Concluídas

Todas as fatias abaixo foram implementadas, validadas com 100% de aprovação nos gates (`tipos`, `lint`, `testes`, `build`), com seus planos técnicos preservados e comitados na branch `main`:

| Fatia | Tarefa | Título / Escopo | Status |
|:---:|:---:|---|:---:|
| **A** | `TASK-RF-060` | Rótulos de fórmula em português e ajuda acessível das receitas | Concluída |
| **B1a** | `TASK-BG-025` | Registrar proveniência dos caminhos e estimativas | Concluída |
| **B1b** | `TASK-BG-026` | Separar validade, cobertura e elegibilidade das tentativas | Concluída |
| **B2** | `TASK-BG-027` | Reconciliar relatórios com o snapshot executado | Concluída |
| **C1** | `TASK-RF-061` | Preservar domínio de paradas e referência humana completa ou parcial | Concluída |
| **H1** | `TASK-RF-062` | Derivar recortes comparáveis sem alterar a referência humana | Concluída |
| **C2** | `TASK-RF-063` | Avaliar caminhada, atendimento e custos das paradas agrupadas | Concluída |
| **F0** | `TASK-RF-064` | Definir métricas extensíveis e fórmulas com ativação por termo | Concluída |
| **C3** | `TASK-RF-074` | Adaptar algoritmos em receitas com custos pedestres e compatibilidade | Concluída |
| **D1** | `TASK-RF-065` | Compor agrupamento inicial configurável com as receitas | Concluída |
| **D2a** | `TASK-RF-066` | Aplicar objetivo efetivo nos construtores sobre paradas | Concluída |
| **D2b** | `TASK-RF-067` | Refinar sequências dirigidas de paradas pelo objetivo comum | Concluída |
| **E1** | `TASK-RF-068` | Persistir pacotes, configurações e resultados versionados do laboratório | Concluída |
| **E2a** | `TASK-RF-069` | Executar receitas configuráveis com paridade entre Worker e CLI | Concluída |
| **E2b** | `TASK-RF-070` | Controlar orçamento, progresso e cancelamento durante preparação e busca | Concluída |
| **F** | `TASK-RF-071` | Integrar editor de fórmulas e controles executáveis de agrupamento | Concluída |
| **F1** | `TASK-RF-075` | Exibir compatibilidade efetiva das receitas e preservar seleção por modo | Concluída |
| **G1** | `TASK-RF-072` | Inspecionar grupos e exportar dossiê reconciliado | Concluída |
| **G2** | `TASK-RF-076` | Navegação de mapa pelo StepNavigator, botão detalhes e layout de cards | Concluída |
| **G3** | `TASK-RF-077` | Telemetria analítica de paradas, desambiguação de endereços e tempos | Concluída |
| **G4** | `TASK-RF-078` | Traçado viário da caminhada nos circuitos pedestres e detalhamento de vias a pé | Concluída |

---

## 2. Fatias Posteriores e Pendências

### Fatia H2 (`TASK-RF-073`): Estudo de Referências Humanas e Vencedores por Modalidade
- **Concluída; commit e push autorizados:** `h2-implementation-plan.md`, copiado integralmente para a narrativa da tarefa. RF-073 entrega comparação por tempo total completo, ranking experimental separado e vencedores/empates coerentes por modalidade/coorte; TASK-RF-080 preserva observações, hipóteses e persistência de estudos na reserva. Gates finais: tipos, lint, 1.458 testes e build aprovados; smoke no navegador realizado pela IA. A tarefa foi fechada pelo CLI; entrega local e publicação autorizadas pelo mantenedor. Validação humana dispensada no protótipo, sem confundir o smoke da IA com teste humano.
- **Objetivo**: Tratar a referência humana importada por JSON sem que seja classificada ou concorra indevidamente como uma receita computada (pois ela não executa algoritmo nem gera operações de busca).
- **Escopo**:
  - Distinguir claramente o papel da "Linha de Base / Referência Humana" na tabela de resultados e nos rankings.
  - Eliminar anomalia visual de "dois vencedores" simultâneos ou duplicados nas fórmulas individuais e agrupadas.
  - Exibir diferenças apenas quando métricas e protocolo forem comparáveis; referência parcial não sustenta ganho percentual para o universo completo. Melhor desta rodada não promove receita automaticamente.
  - Respeitar o pedido mais recente: a referência é visual e não define recortes ou objetivos de cálculo. A prova integral de isolamento das importações pertence à BG-028.

---

### Nova Fatia I1: Penalização de Cruzamentos e Semáforos (Veicular e Pedestre)
- **Estado em 30/09/26:** TASK-RF-083 (requisito RF-70) criada na reserva como fatia do épico. Plano proposto para o Portão 1 em `i1-penalizacao-semaforos.md`, com a restrição do mantenedor: a punição precisa entrar no custo usado pelos algoritmos. A descrição abaixo preserva a proposta original.
- **Problema Observado**:
  - Tanto o tempo veicular quanto o tempo de caminhada a pé usam velocidade média configurada, sem modelar explicitamente o impacto de interrupções em esquinas e semáforos. Os valores de velocidade são configuráveis; os exemplos numéricos de versões anteriores não representam necessariamente os padrões atuais.
  - No mundo real:
    - **Veículos**: Param em sinais vermelhos e cruzamentos movimentados (nós com múltiplas vias convergentes), acumulando de 15 a 45 segundos por semáforo.
    - **Pedestres**: Precisam esperar brechas no fluxo de tráfego ou sinais de pedestre para atravessar vias transversais nas esquinas, acumulando de 10 a 20 segundos por travessia.
- **Proposta Técnica**:
  - **Identificação de Cruzamentos**: No grafo OSM (`RoadGraph`), nós com grau $\ge 3$ são classificados como interseções viárias.
  - **Parâmetros Configuráveis**:
    - `vehicleIntersectionPenaltySeconds`: tempo médio de espera semafórica/cruzamento veicular (ex.: 15s).
    - `pedestrianCrossingPenaltySeconds`: tempo médio de travessia a pé em esquinas (ex.: 10s).
  - **Cálculo da Duração**:
    - Veículo: $T_{\text{veículo}} = \left(\frac{\text{distância}}{V_{\text{veículo}}}\right) + (N_{\text{cruzamentos}} \times T_{\text{semáforo}})$.
    - Pedestre: $T_{\text{a pé}} = \left(\frac{\text{distância}}{V_{\text{pedestre}}}\right) + (N_{\text{cruzamentos}} \times T_{\text{travessia}})$.
  - **Integração**:
    - `LocalWalkingProvider` aplica a penalização ao circuito de caminhada a pé.
    - `localVehicleProvider` / avaliação veicular incorpora os atrasos de cruzamento na perna veicular.
    - O card `LegInspector` detalha a contagem de cruzamentos atravessados no trecho.

---

### Nova Fatia I2: Traçado de Caminhada sobre a Calçada com Separação Par / Ímpar
- **Estado em 29/09/26:** TASK-RF-079 concluída e validada pelo mantenedor. A descrição abaixo preserva a proposta original; consultar o JSON da tarefa para o desfecho.
- **Problema Observado**:
  - As linhas tracejadas da caminhada a pé acompanham o eixo central da rua (`centerline` do OSM), pois o OSM não possui geometrias independentes para cada calçada na maioria das cidades.
  - Visualmente e operacionalmente, o entregador caminha pela calçada do lado correspondente (par ou ímpar) e só cruza a pista de rodagem quando muda de lado ou na esquina.
- **Proposta Técnica**:
  - **Deslocamento Lateral Paralelo (Parallel Line Offset)**:
    - Para cada segmento viário da caminhada, calcular o vetor normal perpendicular à via.
    - Deslocar a polilinha em $\approx 3.5\text{m}$ lateralmente para a calçada esquerda ou direita.
  - **Detecção do Lado da Rua**:
    - Usar o produto vetorial 2D entre o vetor da via $\vec{AB}$ e o vetor da coordenada do endereço $\vec{AP}$:
      - Produto vetorial $> 0 \implies$ Calçada esquerda (ímpar).
      - Produto vetorial $< 0 \implies$ Calçada direita (par).
  - **Lógica de Conexão e Travessia**:
    - Endereços no mesmo lado da via: traçado corre continuamente sobre a mesma calçada.
    - Endereços em lados opostos: traçado segue pela calçada de origem até o ponto de travessia (na esquina ou perpendicularmente) e conecta à calçada oposta.
    - Projeção e renderização no `LaboratoryMap.tsx` via Leaflet Polylines deslocadas.

### Nova Fatia I3 (`TASK-BG-028`): Separar roteiro JSON de referência, romaneio bruto e receitas no laboratório
- **Dependência:** conclusão da H2 (`TASK-RF-073`), que estabelece a referência humana na comparação. A sequência evita mudanças concorrentes na mesma fronteira de importação e avaliação.
- **Problema que motivou a fatia:** o roteiro configurado exportado pelo app e o romaneio bruto apareciam como receitas. O roteiro JSON só virava referência visual após seleção manual; sua proximidade dos resultados suscitou a investigação de contaminação do cálculo. A importação bruta exibia números de sequência e omitia a categoria indefinida.
- **Comportamento entregue:** JSON configurado abre automaticamente como referência humana no mapa, com grupos e estatísticas no dossiê e nos cards sem selecioná-lo como receita; romaneio bruto fornece o universo de entregas, sem virar referência ou item de receita. No mapa bruto, os pontos aparecem sem numeração, nas categorias Comercial, Residencial e Indefinido, reutilizando `src/utils/inferLocationType.ts`.
- **Invariante central:** as receitas recebem somente o universo e parâmetros do cenário executável. Mostrar, ocultar ou alterar ordem, agrupamentos e métricas da referência JSON não pode mudar entradas, resultados ou métricas das receitas. A referência serve à comparação visual humana.
- **Estado em 30/09/26:** TASK-BG-028 concluída como coordenadora pelo `task finalizar` (ramo criado na TASK-CHORE-037), sobre as quatro filhas concluídas. O achado do cache da malha OSM compartilhado com o produto virou a dívida DT-013.

Planejamento original da BG-028 registrado em `i3-bg028-implementation-plan.md`, com cópia integral na narrativa aberta. O diagnóstico confirmou caminhos de influência da ordem, dos grupos e do início humano nos cálculos. A proposta inicial separou isolamento operacional e apresentação; a execução posterior acrescentou avaliação física da referência e integração, com decisões e evidências registradas na narrativa da coordenadora e nos JSONs das quatro filhas.

Plano de paridade da BG-028 aprovado e executado nas filhas TASK-BG-029, TASK-BG-030, TASK-BG-032 e TASK-BG-033, todas concluídas. O plano original foi ampliado mediante decisões aprovadas para avaliar a referência no mesmo motor e integrar a navegação. A narrativa aberta da coordenadora registra as substituições de critérios e a validação manual. A complementar TASK-BG-031, que exporta os tempos globais ativos do app normal no JSON, foi concluída e validada em 29/09/26.

**Próxima janela (30/09/26):** decidir D1 a D5 do plano da I1/TASK-RF-083 e, com o Portão 1 aprovado, iniciar a execução (divisão provável em I1a e I1b). Planejar a TASK-RF-080 com o escopo ampliado. Fora do épico, na reserva: TASK-BG-034, TASK-RF-081 e TASK-RF-082 (ver `registro.md`). O épico TASK-RF-059 fecha pelo `task finalizar` quando a RF-080 e a RF-083 estiverem encerradas.

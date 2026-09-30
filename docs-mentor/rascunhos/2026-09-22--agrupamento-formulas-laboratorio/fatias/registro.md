# Registro formal das fatias

Requisito RF-64; épico TASK-RF-059. IDs gerados pelo CLI do Mentor. Este registro preserva o planejamento e suas revisões; consultar os JSONs das tarefas para o estado atual, sem recriar registros.

Revisão aprovada pelo mantenedor: `../09-caminhada-obrigatoria-e-adaptacao.md`. C3/TASK-RF-074 e F1/TASK-RF-075 foram criadas pelo CLI na reserva; dependências C3 → D1/TASK-RF-065 e F1 → G/TASK-RF-072 registradas. Candidatura ao app exige todas as parcelas temporais do perfil e bons resultados consistentes; menor tempo total é o critério principal. A está concluída; este complemento não reabre sua implementação nem autoriza commit/publicação.

No fechamento de A, criado RF-65 para sua entrega específica de UI/ajuda, mantendo a origem RF-64 e o vínculo ao épico. O CLI promove automaticamente o requisito vinculado ao finalizar uma RF; não vincular uma entrega parcial ao requisito abrangente como se concluísse todo o épico. Antes de fechar as demais fatias, conferir requisito da entrega específica; RF-64 permanece pendente até o conjunto funcional estar entregue. Revisão de entidades: `../08-receitas-formulas-e-avaliacao.md`.

| Fatia | Tarefa | Título | Plano |
|---|---|---|---|
| A | TASK-RF-060 | Rótulos de fórmula em português e ajuda acessível das receitas | `a-rotulos-ajuda.md` |
| B1a | TASK-BG-025 | Registrar proveniência dos caminhos e estimativas | `b1a-proveniencia.md` |
| B1b | TASK-BG-026 | Separar validade cobertura e elegibilidade das tentativas | `b1b-validade.md` |
| B2 | TASK-BG-027 | Reconciliar relatórios com o snapshot executado | `b2-relatorios.md` |
| C1 | TASK-RF-061 | Preservar domínio de paradas e referência humana completa ou parcial | `c1-dominio-importacao.md` |
| H1 | TASK-RF-062 | Derivar recortes comparáveis sem alterar a referência humana | `h1-recortes.md` |
| C2 | TASK-RF-063 | Avaliar caminhada atendimento e custos das paradas agrupadas | `c2-caminhada.md` |
| F0 | TASK-RF-064 | Definir métricas extensíveis e fórmulas com ativação por termo | `f0-formulas.md` |
| C3 | TASK-RF-074 | Adaptar algoritmos em receitas com custos pedestres completos e compatibilidade validada | `c3-adaptacao.md` |
| D1 | TASK-RF-065 | Compor agrupamento inicial configurável com as receitas | `d1-agrupador.md` |
| D2a | TASK-RF-066 | Aplicar objetivo efetivo nos construtores sobre paradas | `d2a-construtores.md` |
| D2b | TASK-RF-067 | Refinar sequências dirigidas de paradas pelo objetivo comum | `d2b-refinadores.md` |
| E1 | TASK-RF-068 | Persistir pacotes configurações e resultados versionados do laboratório | `e1-persistencia.md` |
| E2a | TASK-RF-069 | Executar receitas configuráveis com paridade entre Worker e CLI | `e2a-execucao.md` |
| E2b | TASK-RF-070 | Controlar orçamento progresso e cancelamento durante preparação e busca | `e2b-cancelamento.md` |
| F | TASK-RF-071 | Integrar editor de fórmulas e controles executáveis de agrupamento | `f-interface.md` |
| F1 | TASK-RF-075 | Exibir compatibilidade efetiva das receitas e preservar selecao por modalidade | `f1-catalogo-compatibilidade.md` |
| G1 | TASK-RF-072 | Inspecionar grupos e exportar dossiê reconciliado (Concluída) | `g-inspecao.md` |
| G2 | TASK-RF-076 | Navegação de mapa pelo StepNavigator, botão detalhes e layout de cards (Concluída) | `g-inspecao.md` |
| G3 | TASK-RF-077 | Telemetria analítica de paradas, desambiguação de endereços e tempos (Concluída) | `g-inspecao.md` |
| G4 | TASK-RF-078 | Traçado viário da caminhada nos circuitos pedestres e vias a pé (Concluída) | `g-inspecao.md` |
| H2 | TASK-RF-073 | Estudar referências humanas e comparar vencedores por modalidade (Concluída; fechamento e publicação autorizados) | `h2-implementation-plan.md` |
| H2b | TASK-RF-080 | Registrar observações hipóteses e resultados de estudos do laboratório (Reserva; escopo ampliado em 30/09/26 com o raciocínio de cada decisão humana) | `h2b-estudos-persistidos.md` |
| I1-S | TASK-SPIKE-004 | Testar a viabilidade do Valhalla no PC como provedor de rotas e matriz do laboratório (Concluída em 30/09/26; prova no Ubuntu adiada) | `i1-spike-valhalla.md` |
| I1a | TASK-RF-084 | Integrar o Valhalla local como motor de rotas do laboratório (Reserva; RF-71; plano proposto para o Portão 1) | `i1a-valhalla-provedor.md` |
| I1b | TASK-RF-083 | Penalizar semáforos e travessias no custo de trajeto veicular e pedestre dos algoritmos (Reserva; reescopada em 30/09/26 como calibração sobre o Valhalla; depende da RF-084) | `i1-penalizacao-semaforos.md` |
| I2 | TASK-RF-079 | Traçado sobre calçada com continuidade lateral e travessias explícitas (Concluída; validada pelo mantenedor) | `status-epico-e-proximas-fatias.md` |
| I3 | TASK-BG-028 | Separar roteiro JSON de referência, romaneio bruto e receitas no laboratório (coordenadora concluída em 30/09/26; BG-029, BG-030, BG-032 e BG-033 concluídas; BG-031 complementar concluída) | `i3-bg028-implementation-plan.md` |

Fora do épico, por decisão do mantenedor em 30/09/26 (ferramentas do laboratório; podem ser feitas antes do fechamento do épico, sem condicioná-lo):

| Item | Tarefa | Título | Plano |
|---|---|---|---|
| J1 | TASK-BG-034 | Substituir cenários sintéticos por limite de entregas do romaneio carregado (Reserva) | `j1-limite-de-entregas.md` |
| J2 | TASK-RF-081 | Identificar a troca de fórmula e desenhar o raio das paradas no mapa (Reserva; RF-68) | `j2-formula-e-raios.md` |
| J3 | TASK-RF-082 | Criar romaneios de teste no laboratório exportados como romaneio bruto (Reserva; RF-69) | `j3-romaneio-de-teste.md` |

Consulte o documento completo [Status do Épico e Próximas Fatias](status-epico-e-proximas-fatias.md) para o histórico consolidado e a especificação detalhada das fatias pendentes. Planos vinculados pelo CLI. A narrativa de cada fatia deve preservar seu detalhamento integral quando iniciada. Commit, fechamento e publicação continuam sujeitos aos portões próprios.

Divisão H2 aprovada pelo mantenedor: `h2-estudo.md` preserva o desenho original. `h2-implementation-plan.md` orienta a comparação operacional/experimental em RF-073; TASK-RF-080 preserva anotações persistidas em H2b. O pedido mais recente mantém a referência apenas visual; recorte automático guiado por ela não integra o plano revisado. A separação das importações e a prova de isolamento integral foram entregues pelas filhas da BG-028.

Para o fechamento parcial de H2, o CLI criou RF-67, requisito específico da comparação por tempo completo/modalidade, mantendo origem RF-64 e composição TASK-RF-059. RF-64 já estava marcado como implementado no catálogo antes desta execução; esse estado histórico não significa que todas as fatias do épico estejam entregues. RF-67 foi implementado pelo fechamento da RF-073 no CLI, após autorização do mantenedor.

Portão 1 da BG-028 aprovado pelo mantenedor. Filhas geradas pelo CLI: TASK-BG-029 isola importação e cálculos; TASK-BG-030 reproduz a apresentação do app normal e depende da primeira. O fluxo conserva os portões próprios de cada entrega.

BG-029, BG-030, BG-032 e BG-033 concluídas, com gates e critérios registrados em seus JSONs. BG-033 teve validação manual do mantenedor para partida automática do JSON e visualização do bruto. A complementar BG-031 também foi concluída e validada em 29/09/26: exporta no JSON os tempos globais ativos do app normal. A reconciliação do plano inicial, inclusive decisões posteriores que o substituem, está na narrativa aberta da coordenadora BG-028.

**Estado para retomada (30/09/26, noite):** TASK-RF-059 continua aberta na reserva, com três fatias abertas: TASK-RF-080 (H2b, raciocínio por decisão; falta plano), TASK-RF-084 (I1a, provedor Valhalla; plano proposto em `i1a-valhalla-provedor.md`, aguardando D1 a D4 do Portão 1) e TASK-RF-083 (I1b, calibração de velocidade e espera de semáforo sobre a matriz do Valhalla, depende da RF-084; `i1-penalizacao-semaforos.md` precisa ser reescrito com esse escopo quando priorizada). A TASK-SPIKE-004 concluiu em 30/09/26: Valhalla local reproduzível em `__utilidades-back-office__/valhalla/`, rápido e estável, mas sem espera de semáforo na duração do carro e com velocidades otimistas; decisão do mantenedor: testar no laboratório sem compilar antes de qualquer fork. J1, J2 e J3 ficam fora do épico. Os JSONs das tarefas prevalecem sobre descrições históricas deste registro.

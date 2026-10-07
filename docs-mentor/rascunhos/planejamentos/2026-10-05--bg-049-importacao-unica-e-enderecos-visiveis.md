# TASK-BG-049 · Planejamento de importação única e endereços visíveis

Status: planejamento em ondas, com F1 detalhada para avaliação do Portão 1 e F2–F4 delimitadas para refinamento posterior. A escolha do pino expandido do Original foi decidida pelo mantenedor em 05/10/26: pino da ocorrência com aviso de divergência. A proposta anterior foi preservada integralmente ao final como histórico e não é escopo executável. Cadastro de tarefa e planejamento não autorizam implementação, fechamento, commit ou publicação.

## Recorte vigente da BG-049

Problema: os três modos usam regras diferentes para reconhecer um endereço, escolher sua localização e calcular atendimento. Corrigir essa divergência exige conservar os pacotes e converter as referências dos roteiros antigos. O pedido amplo de evitar sobreposição visual permanece registrado, mas terá planejamento próprio.

| Bloco | Encaminhamento |
|---|---|
| A · Identidade, pinagem, atendimento, integração dos três modos e migração | Manter como objetivo da BG-049, com a menor adaptação dos contratos existentes que satisfaça os critérios abaixo |
| B · Marcadores sem sobreposição | Registrado na reserva como TASK-BG-051: separação visual, interação e tratamento de densidade; requer divisão e plano próprios antes da execução |
| C · Armazenamento v2 paralelo e controle de revisão entre abas | Adiar a infraestrutura proposta; manter backup recuperável, validação da conversão e proteção contra gravação de migração incompleta |
| D · JSON v2, medição com 500 endereços e alterações no checksum de experimentos | Adiar essas ampliações. Compatibilidade de importar/exportar o formato existente e integridade dos resultados antigos continuam critérios da mudança |

Retirar o agrupamento de endereços a menos de 5 m. Cada endereço localizado é uma unidade de caminhada, mesmo que outro endereço tenha a mesma coordenada. Proximidade não funde identidade nem estado; distância zero entre dois endereços não elimina nenhum atendimento. A projeção anterior de 48 endereços/83 pacotes continua referência exploratória a conferir, nunca contagem a impor ao parser.

## Original e igualdade entre os modos

Preservar a decisão registrada: o Original apresenta as paradas da planilha, com seus números, ordem e pacotes. Não substituir as paradas 10 e 11 por um marcador global do endereço 550, nem fundir os marcadores dessas paradas por compartilharem endereço. A exigência anterior de um marcador individual sempre aberto por endereço nos três modos está retirada deste recorte.

A identidade canônica permite reconhecer que o 550 é o mesmo endereço nas duas paradas. A apresentação mantém as duas ocorrências e informa o escopo dos pacotes: seis na parada 10, dois na parada 11, oito no endereço. Contagem global de endereços distintos e ocorrências por parada são grandezas diferentes; não somar ocorrências como se fossem novos endereços.

O marcador representativo da parada Original conserva o agrupamento e as coordenadas de origem daquela parada. Mesma importação não obriga apresentações idênticas nem trajetos iguais para ordens diferentes. **Decisão do mantenedor (05/10/26) para F4:** ao expandir uma parada do Original, o endereço aparece no **pino da própria ocorrência** (a coordenada da linha naquela parada), com aviso de divergência quando esse pino difere do pino canônico usado no roteiro e no laboratório. No caso 550, a parada 11 mostra o endereço no seu pino de origem, a 95 m do pino canônico (o da parada 10), com o aviso e o escopo “2 pacotes nesta parada / 8 no endereço”. A recomendação anterior (pino canônico com linha até a origem) foi recusada: o Original conserva a leitura bruta da planilha. O aviso precisa dizer que a localização difere da usada no roteiro/lab e qual a distância; texto via `UI_LABELS`, sem depender só de cor. Qualquer leitura preserva os pacotes e as duas paradas.

## Conteúdo necessário do bloco A

1. **Identidade compartilhada:** logradouro normalizado e número, no escopo do romaneio/rota. Tratar variantes 547/580, sufixo 611a, número no nome da rua, número repetido, complemento e ausência de número. Preservar textos originais e fallback conservador. Não usar comparação parcial de ruas como identidade, nem alterar por consequência a comparação viária do motor.
2. **Pino do endereço:** contar apenas os pacotes daquele endereço em cada coordenada válida; desempatar por presença comercial, residencial e ordem original. Conservar as coordenadas de origem e mostrar divergência relevante. Endereço sem pino válido permanece como pendência visível, com seus pacotes.
3. **Atendimento:** residencial/sem tipo forma uma unidade por endereço; comercial forma uma unidade por endereço e complemento. Aplicar base + adicionais por unidade. A chave inclui o endereço, inclusive quando duas casas ou lojas compartilham coordenada. O exemplo 444/437 permanece com três unidades e quatro pacotes, total de 390 s com base 120 s e adicional 30 s.
4. **Integração:** compartilhar normalização e cálculo entre app e laboratório; projetar o Original sobre suas paradas. Preferir adaptar `DeliveryPoint` para um endereço localizado e manter `pointIds`/`ignoredPointIds` quando suficiente. Retirar a entidade adicional de ponto compartilhado e o modelo de visitas `{pointId, addressIds}` da proposta.
5. **Conservação:** preservar cada ocorrência de pacote, inclusive rastreios repetidos, e informar linhas sem localização. Lista/aviso de pendências é parte de A; o mecanismo visual de separação de marcadores é B.
6. **Migração:** converter IDs antigos por seus pacotes/linhas, com mapeamento um-para-muitos quando um ponto antigo contém endereços diferentes. Preservar âncoras, sentido, configuração e identidade das paradas sobreviventes. Propor primeira atribuição planejada como vencedora para endereço repetido; planejado prevalece sobre ignorado com aviso. Essas regras operam no roteiro, sem reescrever as paradas da planilha Original. Registrar junções e remoções de paradas vazias; ID desconhecido vira pendência, nunca descarte silencioso.
7. **Reabertura:** validar a migração antes de `HYDRATE`, autosalvamento, Sumário e exportação. Tornar a conversão idempotente e invalidar os resumos calculados com identidade antiga. Falha mantém o original recuperável e não grava roteiro vazio.

## Backup e compatibilidade: mínimo que não pode ser cortado

Proposta concreta: manter `eu-roteirizo-roteiros`, store `roteiros` e `DB_VERSION = 1`. O código usa chave composta `[manifestId, routeName]`; mudar apenas `route.id` não gera outro registro. Reservar uma chave de backup `[manifestId, ["identity-backup-v1", originalRouteName]]`, com discriminador `kind: "identity-backup"`, nome original e cópia do registro antigo, linhas de origem e pontos/pacotes legados quando disponíveis. A parte de chave em array distingue backup de qualquer nome de rota em string, evitando colisões de um simples sufixo `@backup-v1`. Os tipos internos de persistência devem representar essa união, sem mudar os tipos de nome de rota do produto.

Em uma transação de escrita, conferir existência do backup, gravá-lo apenas se ausente e gravar a conversão já validada sem resumo antigo. A reexecução não substitui a primeira cópia. Oferecer leitura/restauração explícita dessa cópia e testar seu conteúdo; não prometer converter ao modelo antigo as edições realizadas depois da migração. Na restauração do registro legado, remover o resumo e identificar que a leitura pelo app atual precisará validar/converter novamente; disponibilizar a cópia original para recuperação independente.

`listRoteiroKeys` e `listRoteiroSummaries` devem excluir backups. `deleteRoteiro` deve remover ativo e backup; `deleteManifestRoteiros` deve alcançar ambos. A faixa atual de exclusão limitada por nomes string não alcança automaticamente a nova chave em array: usar enumeração/cursor das chaves do romaneio com filtro correto. `clearRoteiros` já limpa o store inteiro. Não gravar cópia invisível depois de uma exclusão explícita.

Duas abas podem concorrer mesmo com um único usuário. A chave alternativa elimina a necessidade de upgrade de banco e de migração assistida por upgrade bloqueado. Ela não elimina a escrita por uma aba antiga no registro ativo. O controle de revisão continua adiado, com risco registrado e cópia original preservada; recomendar recarregar abas antigas após atualizar, sem apresentar esse conselho como proteção automática ou condição técnica da conversão.

Manter o envelope JSON v1: seu contrato transporta `route`, `points` e `rows`, e os IDs são strings. A presença de `rows` permite reconstruir o universo, mas ainda é necessário remapear os `pointIds` antigos; copiar a rota sem conversão não basta. Exportar linhas completas e identificar a versão da identidade no roteiro como campo opcional compatível. Para v1 antigo sem `rows`, recuperar as ocorrências de `packages/rawData` quando possível; quantidade sem pacotes individualizados permanece limitação explícita. Testar round-trip de planejados/ignorados, entrada antiga e formato sem linhas. Não adotar JSON v2 nesta proposta; se o ensaio revelar incompatibilidade estrutural real, replanejar antes de alterar o contrato.

Não recalcular nem alterar resultados históricos de experimentos silenciosamente. A mudança não exige refazer seu checksum por iniciativa própria; a validação de integridade já existente permanece, e resultados calculados com outra regra não podem ser apresentados como recalculados pela regra nova.

## Delimitação antes da execução

O núcleo já se concentra em `src/utils/routing/points.ts`, `src/utils/markers/stopGrouping.ts`, `src/utils/routing/estimates.ts`, `src/services/routeStorage.ts`, `src/services/routeExport.ts`, contratos em `src/types/`, consumidores da hidratação/resumos e `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`. O plano de execução deve rastrear esses consumidores e nomear os testes efetivamente afetados. A tabela de cerca de 55 arquivos da proposta histórica não é autorização para alterar todos eles.

O bloco A é tratado como XG e dividido nas ondas abaixo. Uso de `DeliveryPoint` em um arquivo não significa alteração obrigatória daquele arquivo: manter seus contratos reduz o alcance, que precisa ser conferido antes de cada onda. A contagem inclui testes novos/modificados, não só produção. Se uma onda alcançar 12 arquivos, dividi-la novamente antes de executar; não ignorar testes para reclassificar esforço.

Alternativas de escopo consideradas: patches separados de identidade em cada importador têm menor custo imediato, mas preservam o risco de divergência; núcleo compartilhado com adaptadores existentes concentra as regras e é a opção recomendada; domínio novo com pontos compartilhados, visitas e armazenamento paralelo amplia a mudança sem evidência de necessidade neste caso. A seleção de bibliotecas para parser/layout pertence ao plano detalhado de cada recorte, não autoriza nova dependência nesta revisão.

Proporcionalidade: pediram considerar a divisão do rascunho; esta revisão mantém A, separa B e adia C/D, conservando somente as garantias necessárias para não perder dados ou quebrar os fluxos atuais. A exigência ampla de nenhum marcador sobreposto só estará atendida após B. Acesso individual por lista e pendências visíveis continuam necessários em A.

A BG-049 consta como tarefa independente na reserva, com `fatia_de: null`; o registro JSON da BG-036 já está concluído. Portanto esta divisão não reabre o épico nem condiciona retroativamente seu fechamento. Novos IDs, vínculos e commits dependem do fluxo de criação/aprovação correspondente.

## Aceite e validação do recorte

- Mesma identidade e regra de atendimento nos três modos; Original conserva suas paradas e o escopo dos pacotes.
- Variantes 547/580 unificadas; sufixos e ruas distintas preservados; pino vencedor escolhido pelos pacotes do próprio endereço.
- Todas as ocorrências conservadas e pendências de localização visíveis; sem deduplicação por rastreio ou proximidade.
- Migração um-para-muitos, endereços repetidos, planejado/ignorado e IDs desconhecidos cobertos; cópia antiga restaurável; conversão idempotente.
- Reabrir direto no Sumário, salvar e exportar/reimportar não perde referências nem reaproveita totais obsoletos.
- Conferir app/lab com mesma rota, configuração e grafo; distinguir divergência de trajeto de divergência da regra de atendimento.
- Tipos, lint, testes e build executados pelo Mentor na implementação, conferindo a cobertura efetiva do laboratório. Nesta revisão documental, esses gates estão **NÃO EXECUTADOS**.

A validação humana deve ser exigida pelo risco concreto de migrar roteiros e alterar os cálculos. Os registros TASK-BG-049 e TASK-BG-051 passam a `validacao: pendente`; isso exige confirmação futura, sem declarar aprovação ou validação realizada.

Roteiro manual a detalhar para A: importar o romaneio nos três modos; conferir 547/580, 550 e 444/437; abrir Minha rota e referência OR-Tools com relatório de mudanças; salvar/reabrir pelo Sumário; exportar/reimportar; restaurar a cópia anterior; conferir endereço sem localização e falha de gravação. O teste visual de leque/colisão e densidade fica em B. Nada dessa implementação está pronto para validar nesta revisão.

Varredura obrigatória nesta revisão: os defeitos de identidade, perda silenciosa de linhas e atendimento já estão registrados na tarefa; esta proposta mantém sua correção em A. Backups/relatórios devem conservar dados pessoais localmente, sem incluí-los em logs ou commits. Não foi feita nova auditoria de dependências nem medição de desempenho. O conflito potencial entre abas fica explicitado acima. A compatibilidade de exportação e a cobertura do laboratório permanecem critérios verificáveis, sem alegação de gate aprovado.

## Ondas F1–F4 e contratos de transição

Esta seção substitui a entrega única do bloco A. Os rótulos F1/F2a/F2b/F3/F4 são nomes de planejamento, não IDs de tarefa inventados. A criação/vinculação das fatias deve ocorrer antes de iniciar seus worktrees. TASK-BG-049 coordena o objetivo; TASK-BG-036 permanece encerrada.

| Onda | Resultado e arquivos candidatos | Dependência / limite |
|---|---|---|
| F1 · Núcleo puro inativo | Novos `src/utils/addressImport.ts`, `src/utils/addressDelivery.ts` e seus dois testes em `src/__tests__/utils/`; contratos e funções de normalização/atendimento | 4 arquivos de código/teste; esforço IA M, complexidade alta pelo parser e conservação. Nenhum consumidor atual passa a usar a regra |
| F2a · Preparar migração e recuperação | Novo `src/utils/routing/migrateAddressRoute.ts`; `src/types/routing.ts`; `src/services/routeStorage.ts`; novo teste da migração e `src/__tests__/services/routeStorage.test.ts` | Depende de F1; 5 arquivos de código/teste, esforço IA G. APIs novas testáveis, consumidores ainda inativos; sem alterar DB_VERSION |
| F2b · Ativar no roteiro do app | `src/pages/MapPage.tsx`, `src/pages/SummaryPage.tsx`, `src/services/routeExport.ts`, `src/utils/routing/estimates.ts`, `src/constants/uiLabels.ts`; testes MapPage.integration, SummaryPage, routeExport, estimates e builder | Depende de F2a; 10 arquivos candidatos, esforço IA G. Ativação e uso da migração chegam juntos; nenhuma rota antiga é hidratada diretamente sobre IDs novos |
| F3 · Laboratório e referência | `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`, `browser/referencePresentation.ts` e respectivos testes; `core/referenceEvaluation.test.ts` e `core/evaluateGrouped.test.ts` | Depende de F1 e do contrato de F2a; qualificação de v1 exportado depende de F2b. 6 arquivos candidatos, esforço IA G. Só ampliar código de avaliação se testes demonstrarem necessidade |
| F4a · Original e escopos | `src/utils/markers/stopGrouping.ts`, `markerModels.ts`, `panelModels.ts`, `src/components/RouteMap.tsx` e os quatro testes correspondentes | Depende de F1. Pino expandido = pino da ocorrência com aviso de divergência (decisão de 05/10/26). 8 arquivos candidatos, esforço IA G. Mantém StopGroup e os marcadores das paradas |
| F4b · Pendências e fechamento da paridade | Novo `src/components/map/ImportDiagnostics.tsx`; `src/pages/MapPage.tsx`, `src/pages/SummaryPage.tsx`, `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`, `src/constants/uiLabels.ts`; novo teste do componente, testes MapPage.integration, SummaryPage e LaboratoryPage | Depende de F2b/F3/F4a; 9 arquivos candidatos, esforço IA G. Lista compartilhada de pendências, contagens e conferência final; sem layout anticolisão |

F2 e F4 recebem subondas porque migração/ativação e mapa/lista, somados aos testes, podem ultrapassar o limite. Não há distribuição paralela autorizada: arquivos compartilhados entre ondas são alterados em sequência. Os candidatos distantes serão reconferidos antes de seus Portões 1; novos arquivos materiais ou alcance XG exigem divisão/replanejamento. Cada onda executa tipos/lint/testes/build pelo Mentor e só recebe commit após autorização do ato, com um commit por mudança lógica e evidência dos gates. Verde é critério futuro, não resultado desta sessão.

**Contrato da F1:** `normalizeAddressImport(rows, legacyPoints?)` retorna endereços com todos os pacotes, projeção `DeliveryPoint[]` apenas dos localizados, pendências de localização e aliases `oldPointId -> addressIds[]`. Mantém ocorrência/índice de origem; texto e coordenadas originais não são alterados. IDs canônicos dependem da identidade, não do vencedor do pino. `addressDeliveryUnitKey` inclui identidade e complemento comercial; `addressDeliverySeconds` usa a unidade e a configuração existentes. Os nomes são propostas para F1, sem criar arquivos nesta sessão.

**Compatibilidade em cada transição:** não trocar globalmente a implementação de `buildDeliveryPoints` em F1/F2: `scenarioImport.ts` também a chama, então isso ativaria o lab antes de F3. F2b opta pelo núcleo no app; o caminho legado fica até F3/F4 serem adaptadas. O domínio `DeliveryPoint` mantém latitude/longitude, endereço, quantidade e pacotes; `RouteStop` mantém `pointIds`. Acrescentar apenas `addressIdentityVersion` opcional no roteiro, sem exigir campo de coordenada inexistente nem ponto compartilhado. Consumidores existentes de geometria recebem a mesma estrutura. O atendimento novo é chamado para pontos canônicos, mantendo a compatibilidade necessária durante a transição.

**Estados intermediários:** F1/F2a são preparação sem efeito de produto. Após F2b, app novo e lab/Original antigos podem divergir temporariamente; isso é uma transição conhecida, não entrega de importação unificada. Não anunciar paridade antes de F3/F4. F2b deve informar a quantidade de pacotes/endereço sem localização e permitir abrir suas linhas na apresentação existente, sem falso “100%”. F4b entrega o detalhe compartilhado de pendências. Resultados de experimentos anteriores continuam identificados como anteriores; nada é reescrito silenciosamente.

## F1: plano individual para avaliação do Portão 1

Problema canônico: resolução determinística de identidade e conservação de ocorrências. Pedido: dividir A antes de executar e preparar um núcleo compartilhado inativo. Proporcionalidade: para esse pedido, propõem-se dois módulos puros e dois testes; eles estabelecem o contrato reutilizável sem migração, armazenamento, interação de mapa ou mudança de consumidores.

| Arquivo | Mudança exata proposta |
|---|---|
| Novo `src/utils/addressImport.ts` | Tipos locais do resultado; parser de logradouro/número/complemento; fallback conservador; agrupamento de ocorrências por endereço; seleção do pino por pacotes do próprio endereço; conservação e diagnósticos; aliases dos IDs legados |
| Novo `src/utils/addressDelivery.ts` | Chave de unidade vinculada ao endereço e função pura de atendimento com base/adicional por unidade; sem acesso a DOM, storage, fetch ou módulos de marcadores |
| Novo `src/__tests__/utils/addressImport.test.ts` | Fixtures sintéticas das variantes, pinos, conservação, fallbacks e aliases multivalorados; casos positivos e negativos com nomes na matriz abaixo |
| Novo `src/__tests__/utils/addressDelivery.test.ts` | Fixtures residenciais/comerciais/mistas e locais coincidentes, com unidades e segundos esperados calculados independentemente da implementação |

Reuso: `RowData`, `COLUMN_NAMES`, `DeliveryPoint`/`DeliveryPackage`/`RoutingConfig`, `parseCoordinate`, `isWithinRioBounds`, classificação de tipos em `inferLocationType` e vocabulário de complementos em `complement`. O parser precisa fornecer seu complemento normalizado ao cálculo; não usar silenciosamente o recorte por segunda vírgula em entradas sem vírgula. Não modificar `isSameStreetName`, o comparador viário ou os importadores existentes em F1. Os dois módulos novos ficam em `src/utils/` porque são domínio puro compartilhado com o laboratório.

Alternativas: copiar a regra em cada importador mantém três pontos de divergência; alterar o agrupador global existente ativa consumidores e rotas legadas prematuramente; núcleo opt-in com adaptadores preserva os contratos e permite preparar migração antes de ativar. Recomenda-se a terceira. Ferramentas existentes (`Map`, normalização Unicode, validadores de coordenada e Vitest) cobrem os mecanismos, mas não decidem as regras particulares de rua/número, pinagem e atendimento. Não introduzir fuzzy matching, geocoder, biblioteca de clustering ou nova dependência em F1.

Decisões aplicáveis: ADR-001 (código/comentários em inglês, futuras mensagens via labels); ADR-008 (Original por parada); ADR-009 (preservar `StopGroup` e `RouteStop` separados, sem modelo único de parada). A fonte canônica do endereço é compartilhada, as apresentações continuam próprias. A troca de identidade e sua migração precisam de ADR específica antes da ativação de F2b; não reinterpretar ADR-009 como autorização dessa troca. As ADRs foram consultadas em `docs/arquitetura/ADR/`. O diretório `docs-mentor/padroes-de-stack/` contém só Tailwind; conferir as dispensas e referências de stack do contexto antes de executar, e tratar qualquer padrão realmente exigido e ausente como pré-requisito documental, sem inserir arquivos extras ocultos em F1.

Habilidades de execução: `test-design` para F1 e demais ondas; `data-modeling` para F2a; `ui-design` para F2b/F4/B. Carregar processos correspondentes quando executar. Planejamento da iniciativa: XG/alta complexidade por acoplamento e conservação. F1: humano P / IA M, alta complexidade por profundidade de raciocínio e validação discriminatória; perfil geral de alta capacidade/avançado, effort alto como recomendação, sem mudar modelo da sessão. F2a/F2b: complexidade alta por persistência e integração; F3: alta por referências; F4: alta por decisão de apresentação. B continua XG até divisão própria.

Impacto/reversibilidade de F1: somente funções novas e testes; nenhum dado salvo ou fluxo ativo muda. Riscos: parser ambíguo deve produzir fallback explícito, não fusão; coincidência espacial não comprova endereço; quantidade esperada no exemplo real não pode orientar artificialmente a identidade. F1 não corrige os defeitos do produto até os consumidores serem adaptados. Sem dados reais em fixtures/commits, sem PII em console.

## Matriz de critérios e testes propostos

Cada nome abaixo é um teste a escrever ou estender, **não um teste já executado**. Arquivos novos são propostas. Na narrativa de cada fatia, vincular o critério ao teste/comando e registrar a execução vermelha antes da implementação pelo Mentor. Os gates completos usam os comandos declarados no contexto; seleção de arquivo/nome é apoio ao desenvolvimento, não substitui o gate da suíte.

| Onda / critério | Teste nomeado e arquivo |
|---|---|
| F1 · Variantes 547/580, número duplicado, sufixo e nome de rua numérico | `addressImport.test.ts` > `normalizes building variants without consuming street numbers or unit numbers` |
| F1 · Não fundir ruas distintas, nomes vazios ou possível typo | Mesmo arquivo > `keeps distinct and unidentified addresses separate without fuzzy matching` |
| F1 · Complemento é extraído pelo parser comum | Mesmo arquivo > `extracts a single complement with and without commas` |
| F1 · Pinagem por quantidade/comercial/residencial/ordem do próprio endereço | Mesmo arquivo > `chooses the pin using only its address packages and stable tie breakers` |
| F1 · S/n, localização ausente/fora da área e rastreio repetido | Mesmo arquivo > `preserves every occurrence and reports unlocated or unconfirmed addresses` |
| F1 · Endereços diferentes na mesma coordenada continuam separados | Mesmo arquivo > `keeps coincident addresses distinct and expands legacy aliases` |
| F1 · Atendimento residencial, indefinido, comercial e misto | `addressDelivery.test.ts` > `charges base per address unit and extras within the same unit` |
| F1 · Caso 444/437: três unidades, quatro pacotes e 390 s | Mesmo arquivo > `charges 390 seconds for distinct addresses sharing source coordinates` |
| F2a · Conversão e conflitos de estado | `src/__tests__/utils/routing/migrateAddressRoute.test.ts` > `preserves coverage anchors and sense while resolving repeated planned and ignored addresses` |
| F2a · Idempotência e ID desconhecido | Mesmo arquivo > `is idempotent and reports unresolved references instead of discarding them` |
| F2a · Backup imutável, DB_VERSION inalterada e falha transacional | `src/__tests__/services/routeStorage.test.ts` > `creates one immutable recovery copy and aborts conversion on write failure` |
| F2a · Restauração e listagem/exclusão de backups | Mesmo arquivo > `restores legacy data and excludes or deletes backup records with their owner` |
| F2b · Migração antes de hidratação/autosalvamento e falha sem exclusão | `src/__tests__/pages/MapPage.integration.test.tsx` > `hydrates canonical references only after validated migration and never saves an empty failure state` |
| F2b · Sumário direto e resumo antigo | `src/__tests__/pages/SummaryPage.test.tsx` > `migrates before displaying totals and rejects legacy summaries` |
| F2b · Aplicação de atendimento comum | `src/__tests__/utils/routing/estimates.test.ts` > `uses canonical address units without merging coincident addresses` |
| F2b · Ignorar/restaurar dois endereços coincidentes | `src/__tests__/utils/routing/builder.test.ts` > `keeps independent state for canonical addresses at the same coordinates` |
| F2b · JSON v1 novo/antigo/sem rows | `src/__tests__/services/routeExport.test.ts` > `round trips canonical v1 routes and migrates legacy aliases from rows or packages` |
| F2b · Pendência impede falso sucesso global | `src/__tests__/pages/MapPage.integration.test.tsx` > `reports unlocated packages without claiming complete import coverage` |
| F3 · Mesmo universo de endereços em fontes equivalentes | `browser/scenarioImport.test.ts` > `imports the same canonical addresses from equivalent rows and exported routes` |
| F3 · Referência completa com aviso de junção | Mesmo arquivo > `keeps full reference coverage after canonical merging and reports emptied stops` |
| F3 · Validade e apresentação | `browser/referencePresentation.test.ts` > `distinguishes migration warnings from missing coverage`; `core/referenceEvaluation.test.ts` > `evaluates canonical coverage without counting conversion warnings as invalidity` |
| F3 · Atendimento compartilhado com app | `core/evaluateGrouped.test.ts` > `matches canonical app delivery seconds for the shared service profile` |
| F4a · Original conserva 10/11 e escopos 6/2/8 | `src/__tests__/utils/markers/stopGrouping.test.ts` > `preserves original stops and separates occurrence packages from address totals`; `panelModels.test.ts` > `labels occurrence and canonical address package scopes explicitly` |
| F4a · Pino expandido segue a decisão humana | `src/__tests__/utils/markers/markerModels.test.ts` > `projects expanded occurrence at its own source pin and flags divergence from the canonical pin`; `src/__tests__/components/RouteMap.test.tsx` > `shows the occurrence pin with a divergence warning without merging original stop markers` |
| F4b · Lista completa de pendências e estados | Novo `src/__tests__/components/map/ImportDiagnostics.test.tsx` > `lists every unlocated occurrence with accessible reasons in empty loading error and success states` |
| F4b · Três modos conservam as mesmas ocorrências | Testes MapPage.integration, SummaryPage e `browser/LaboratoryPage.test.tsx` > `shows matching canonical counts and all pending occurrences across import views` |

Em F3, `browser/` e `core/` na matriz são relativos a `__utilidades-back-office__/routing-lab/`. Os testes de caminhada existentes em `src/__tests__/utils/routing/routePath.test.ts` e testes do lab fornecem regressão a executar; ampliar arquivos só após identificar uma falha concreta. Paridade numérica controlada usa as mesmas âncoras, ordem, grafo e configuração; em resultado real, conferir distância por trecho com tolerância de 1 m e atendimento exatamente igual, sem transformar ordens diferentes em teste de igualdade.

Gates futuros de cada fatia: `task gate <ID-gerado> tipos|lint|testes|build` ou `task gates <ID-gerado>`, com `tipos = npm run typecheck`, `lint = npm run lint`, `testes = npm run test`, `build = npm run build`. O `tsconfig.app.json` inclui `src` e `__utilidades-back-office__`; Vitest configurado em `vite.config.ts` não declara exclusão do lab. Mesmo assim, conferir a lista efetivamente executada. Para F3/F4b, executar também os scripts existentes `npm run test:lab` e `npm run build:lab` e guardar suas saídas como evidências específicas; o build comum não substitui o empacotamento do modo laboratory. Nenhum desses gates foi rodado no planejamento.

## Registro da parte visual

TASK-BG-051 foi criada via CLI na reserva, com origem RF-64 e esforço IA XG, preservando o pedido de acesso individual sem sobreposição. Não há dependência artificial de conclusão de toda a BG-049: seu desenho pode usar fixtures; integrar IDs/estados canônicos depende do contrato da F1 e da adaptação do modo correspondente. Seu plano deverá inventariar reuso, dividir layout/interação/integração conforme o alcance e nomear testes geométricos e manuais. Esta criação não inicia sua implementação nem afirma que B cabe em uma fatia.

O cadastro ainda não foi commitado: o AGENTS.md exige commit imediato do registro para evitar colisões entre IAs e também exige autorização por ato. A solicitação de criação autoriza o cadastro; não contém autorização explícita de commit. Não distribuir worktrees/fatias a outras sessões antes de obter essa autorização e versionar o registro. As vistas/contagens foram geradas pelo CLI, sem IDs ou datas digitados.

## Proposta anterior preservada para consulta

<details>
<summary>Planejamento amplo substituído pelo recorte acima — não executar como plano vigente</summary>

Status da proposta anterior: proposta para aprovação do Portão 1. Este documento refaz o planejamento; não autoriza implementação, fechamento, commit ou publicação. A tarefa existente e seu worktree permanecem sem alterações desta sessão.

## Pedido e problema

Pedido original: “refaça o planejamento. com a solução ideal visto o problema. Os 3 deve importar igual, sem causar problemas por causa da solução. O usuario não pode ser confundido levado ao engano, nenhum endereço pode ficar escondido, nem sobreposto no mapa.”

Problema canônico: resolução de identidade de endereços, conservação de dados em migração, agrupamento espacial determinístico e separação de marcadores sobrepostos (spiderfying). Hoje o roteiro, o Original e o laboratório derivam entidades diferentes dos mesmos dados. Coordenada, endereço, unidade de atendimento e parada são usados como se fossem a mesma coisa. Isso altera contagens, atendimento, cobertura e caminhada.

Solução sugerida anterior: rua e número como identidade; proximidade de 5 m para corrigir erros e juntar coordenadas; migração de cada ID antigo para um ponto novo; leque de aproximadamente 30 px.

Discordância e recomendação: coordenadas próximas não provam erro de digitação nem identidade. Um endereço deve conservar seus pacotes e seu estado mesmo quando compartilha um ponto. Um ID antigo pode corresponder a vários endereços e a vários pontos novos. Não se deve ajustar a regra para obter uma contagem previamente desejada. A importação deve produzir um único modelo, que os três modos apresentam segundo suas funções.

## Evidência examinada e limites

Base de código examinada: worktree do épico BG-036, HEAD 0509049, com TASK-BG-049 aberta. Foram examinados importadores, modelos, agrupadores, cálculo de atendimento, caminhada, reducer, leitura/autosalvamento e resumos persistidos.

Fontes reais na pasta principal: `__utilidades-back-office__/romaneios/06-07-26/06-07-2026.xlsx`, `2026-07-06-V6CY-IPANEMA.json` e `ORTOOLS-V6CY-Ipanema-83.json`. Não movimentar, publicar ou incluir esses arquivos em commit por consequência desta tarefa.

Observado:
- XLSX: 83 linhas. Ambos os JSON contêm 83 linhas e 56 pontos antigos.
- “Minha rota”: 23 paradas, 56 referências a IDs antigos distintos.
- OR-Tools: 26 paradas, 56 referências a IDs antigos distintos.
- 444: dois pacotes residenciais em um pino e um pacote comercial em outro. 437: um pacote comercial na coordenada desse segundo pino.
- Considerando os pacotes da própria 444, vence o pino residencial. Ele está a 10,925 m do pino da 437: não satisfaz o limite de menos de 5 m.
- O parser precisa tratar também “611a” e “S/n”, presentes na fonte.
- Projeção exploratória com identidade de prédio, seleção de pino por endereço e tipo resolvido pelo código atual encontrou 48 endereços e nenhum par de pinos vencedores a menos de 5 m: expectativa de 48 pontos.

Esta projeção orienta os testes; não é gate nem certificação do parser definitivo. A implementação deve produzir uma tabela auditável de cada endereço, fontes, pino escolhido e ponto associado. Qualquer diferença precisa ser explicada por essa tabela, nunca por alteração para satisfazer um número.

## Alternativas profissionais consideradas

| Prática | Pegaria o caso? | Custo e decisão |
|---|---|---|
| Manter cada importador e aplicar a mesma chave em todos | Corrige algumas variantes; ainda permite divergência de pinagem, estados, referências e contas | Menor patch inicial, manutenção recorrente alta. Rejeitada |
| Modelo canônico de importação com adaptadores de entrada e projeções de apresentação | Conserva as linhas e distingue pacote, endereço, atendimento, ponto e parada. Os três consumidores recebem as mesmas entidades | Maior mudança inicial; elimina a duplicação da regra. Recomendada |
| Clustering genérico, fuzzy matching de nomes ou geocodificação externa | Pode auxiliar sugestões, mas proximidade/texto semelhante não comprovam endereço único e podem introduzir chamadas externas e novas localizações | Custo operacional e risco sem necessidade demonstrada. Fora do escopo |
| Leaflet.markercluster com spiderfying | Oferece separação visual, mas sua apresentação habitual inclui clusters e expansão por interação | Dependência e adaptação adicionais para exibir cada endereço permanentemente. Não adotada nesta proposta |
| Layout compartilhado de marcadores em pixels sobre o Leaflet existente | Permite separar a apresentação das coordenadas reais, medir colisões e manter seleção própria por endereço | Implementação focal com testes geométricos e verificação visual. Recomendada, sem dependência nova |

Fontes primárias: [API Leaflet 1.9.4](https://leafletjs.com/reference.html), [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster). A aplicação já possui Leaflet e modelos de marcadores. A proposta usa suas conversões de coordenadas e eventos; a regra específica de identidade e migração permanece no domínio.

## Modelo único e invariantes

A fonte da verdade são as linhas/pacotes originais e os estados explícitos do roteiro. O modelo normalizado é derivado por uma função pura, versionada e compartilhada, antes de qualquer consumidor agrupar ou calcular.

| Entidade | Responsabilidade |
|---|---|
| Pacote | Uma ocorrência de entrada, com campos originais, índice de origem, endereço e parada de origem |
| Endereço | Prédio reconhecido, seus pacotes, tipos e unidades de atendimento; mantém identidade e estado próprios |
| Unidade de atendimento | Um atendimento residencial/indefinido ou uma loja/complemento comercial dentro de um endereço |
| Ponto de caminhada | Alvo operacional com um ou mais endereços; tem representante explícito e agrupamento espacial limitado |
| Parada original | Grupo e número do arquivo, com referências aos pacotes/endereço que aparecem nele |
| Visita do roteiro | Ponto e conjunto explícito dos endereços atendidos naquela visita |
| Diagnóstico | Informação, aviso ou erro, com referência à origem e consequência conhecida |

Invariantes verificáveis:
1. Toda ocorrência de pacote pertence a exatamente um endereço ou a uma pendência explicitamente visível; nenhuma linha desaparece.
2. Cada endereço localizado pertence a exatamente um ponto de caminhada.
3. Estado planejado/ignorado/pendente pertence ao endereço, não ao ponto.
4. Um ponto visitado aparece uma vez na rota operacional; todos os endereços ativos desse ponto viajam juntos. Ignorados permanecem identificáveis no mesmo local.
5. Atendimento é contado por endereço/unidade; caminhada é contada por ponto visitado.
6. Cada endereço localizado possui um marcador e uma entrada de lista próprios. Seleção é por addressId.
7. Coordenada de origem, pino escolhido do endereço, coordenada operacional do ponto e posição visual são campos diferentes.
8. Avisos de conversão não tornam uma referência completa “parcial”. Erros de cobertura e localização são estados próprios e não são disfarçados de sucesso.
9. Importar o mesmo conteúdo pelos caminhos equivalentes produz a mesma assinatura canônica e os mesmos resultados, independentemente da página aberta.

IDs de endereços e pontos não dependem do pino vencedor. Usar derivação determinística da identidade canônica e dos membros, com namespace de versão; manter aliases dos IDs antigos. ID de pacote identifica a ocorrência, inclusive quando rastreios se repetem. Não deduplicar pacotes apenas porque possuem o mesmo rastreio.

## Identidade e interpretação do endereço

- Escopo da identidade: a rota/romaneio importado; não fundir endereços de outros romaneios armazenados.
- Logradouro e número reconhecidos definem o prédio. Normalizar acentos, caixa, espaços e prefixo de via apenas no início. Preservar o texto original para apresentação.
- Não reutilizar isSameStreetName como identidade: ele aceita nomes vazios e inclusão parcial. Não remover palavras do meio do nome nem todos os espaços de modo que nomes distintos virem a mesma chave.
- Reconhecer número depois do logradouro, com ou sem vírgula. Número que pertence ao nome da rua não é número do prédio. “Rua 7 de Setembro, 100” tem número 100.
- Normalizar números duplicados de forma estrutural, sem consumir o número de sala/loja. “547, 547, sala 702” identifica 547 e complemento sala 702.
- Sufixo faz parte do número: “611a” e “611A” são equivalentes; “611” é outro número.
- Extrair o complemento com o mesmo parser usado pela identidade, classificação e atendimento. “547 lj L, Lj L” tem complemento lj L, sem repetir o mesmo segmento; não fazer aproximação semântica entre complementos diferentes.
- Complementos de comparação ignoram caixa e espaços redundantes. “Sala 224” e “Sala 224 - centro ortopédico” continuam unidades comerciais diferentes.
- Sem número reconhecido: fallback conservador por logradouro/texto aproveitável e coordenada, marcado como identidade não confirmada. Textos diferentes no mesmo local não são apagados por uma chave somente geográfica.
- Sem texto suficiente para identidade: conservar a ocorrência como endereço não identificado. Exibir pendência; não afirmar que diferentes linhas sem endereço são um prédio comprovadamente único.
- Mesmo número em ruas diferentes a menos de 5 m: manter endereços separados e emitir aviso de possível divergência de texto. A antiga “correção de digitação” automática sai da proposta.
- Número antes da rua, km ou gramática ambígua: não inventar interpretação; conservar e informar o fallback.

Mudança de produto proposta para aprovação: proximidade deixa de corrigir automaticamente o nome do endereço. Isso evita que duas ruas legítimas com o mesmo número percam uma entrega.

## Escolha do pino e ponto de caminhada

Pino do endereço:
1. Agrupar candidatos pela coordenada numérica original válida, sem arredondamento usado como identidade.
2. Contar somente pacotes daquele endereço em cada candidato.
3. Ordenar por quantidade de pacotes, presença de comercial, presença de residencial e menor índice original.
4. Usar a classificação resolvida por pacote a partir do parser comum; não usar o tipo dominante do ponto para reclassificar todos os pacotes.
5. Escolher um candidato existente; conservar os demais e registrar distância/motivo. Não criar média de coordenadas.
6. Se não há candidato válido, manter o endereço em “Sem localização”. Não inventar pino nem perder pacotes. Coordenada fora da área suportada tem diagnóstico distinto de coordenada inválida.

Ponto de caminhada:
- Construir apenas depois que todos os endereços têm seus pinos vencedores.
- Ordenar endereços pela quantidade total de seus pacotes, comercial, residencial, índice original e ID para estabilidade.
- O primeiro endereço ainda não atribuído vira representante fixo do ponto.
- Associar os endereços ainda livres que ficam estritamente a menos de 5 m desse representante.
- Nunca expandir o grupo pela distância a um membro e nunca trocar o representante depois de formar o ponto.
- Se um endereço cabe em mais de um grupo, a ordem determinística acima resolve a atribuição.
- Cada endereço conserva seu próprio pino no mapa. O representante é um alvo aproximado compartilhado para caminhada; não é prova de que prédios diferentes são o mesmo prédio.
- Emitir aviso nos pontos compartilhados: “Endereços diferentes com localizações próximas na planilha. Confira a localização antes de seguir.”
- Detectar também colisões das coordenadas de origem entre endereços diferentes, mesmo quando os pinos vencedores ficam separados. Assim, a divergência original de 444/437 continua disponível para conferência.

O caso A–B–C com 4 m entre vizinhos precisa testar dois representantes: com A vencedor, C não entra; com B vencedor, A e C podem entrar, pois ambos ficam a menos de 5 m do representante.

## Os três modos importam a mesma coisa

O fluxo único é: detectar/validar formato → conservar entradas → normalizar endereços, unidades e pontos → migrar referências → verificar invariantes → apresentar relatório → disponibilizar modelo aos três modos.

Romaneio bruto, JSON com rows, JSON antigo apenas com points/packages e JSON novo usam adaptadores para esse mesmo fluxo. Quando rows existem, são a fonte completa e points são usados como aliases/referências; não somar os dois como pacotes duplicados.

O Original mantém os números, a ordem e a associação de pacotes às paradas da planilha. Não mantém um agrupamento de endereços ou uma escolha de pino próprios.

Exemplo 550:
- É um endereço e tem um pino global vencedor, o de seis pacotes.
- No mapa Original aparece um único marcador de endereço, identificado com as paradas 10 e 11.
- A lista da parada 10 mostra os seis pacotes dessa ocorrência; a da 11 mostra os dois dessa ocorrência. O painel explicita “nesta parada” e “total do endereço”.
- Selecionar uma parada realça seus endereços sem remover os demais.
- O cabeçalho global conta o endereço uma vez. Ocorrências por parada não são somadas como novos endereços.

Mudança de produto proposta para aprovação: “Original” passa a significar organização original das paradas sobre a importação normalizada, e não reprodução de cada pino bruto. Explicitar no modo: “Paradas da planilha · localizações agrupadas na importação”. As coordenadas brutas continuam no diagnóstico, nunca são apresentadas como conferidas no GPS.

Igualdade entre modos significa mesmo universo, identidade, pinos, unidades de atendimento e motor de cálculo. Rotas com paradas/ordens diferentes podem ter caminhada e tempo total diferentes. O aplicativo nunca promete igualdade de trajeto entre a rota original e outra rota planejada.

## Atendimento e caminhada

- A chave de unidade sempre inclui addressId. Duas casas no mesmo ponto não compartilham atendimento; duas lojas de endereços diferentes com “Sala 1” também não.
- Residencial e indefinido: uma unidade por endereço.
- Comercial: uma unidade por endereço e complemento; vazio é uma unidade comercial sem complemento.
- Endereço misto: unidades residenciais e comerciais coexistem. Não transformar o prédio inteiro em comercial porque uma loja está presente.
- Unidade com N pacotes: base + (N − 1) × adicional.
- Ignorados continuam no universo importado, mas não entram nas contas do roteiro ativo.
- 444/437: três unidades e quatro pacotes. Com base 120 s e adicional 30 s, atendimento conjunto 390 s, estejam ou não no mesmo ponto.
- Cada visita passa uma vez pelo representante operacional; acesso à rua, ida/volta e lado da calçada são resolvidos uma vez por ponto. Preservar a fonte do endereço representante para a projeção, sem misturar a coordenada vencedora com o texto de outro endereço.
- Compartilhar as regras de projeção e de decomposição da caminhada existentes na BG-050/BG-043. O leque jamais entra nesses dados.
- Laboratório usa um elemento operacional por ponto, contendo seus endereços. O contrato atual NormalizedDelivery poderá manter uma compatibilidade interna transitória, mas seu conteúdo operacional será explicitamente um ponto. Contagens de endereço e unidades deixam de ser derivadas do comprimento desse array.
- Singleton, agrupamento sequencial e hierárquico, extremos fixos, comparações por subconjunto e refinadores operam sobre pontos indivisíveis. Subconjunto de endereço seleciona seus pontos e mantém a lista explícita de endereços ativos.
- Limite de pacotes não pode dividir um ponto nem apagar um endereço. Um ponto isolado acima do limite é mostrado com exceção explícita de capacidade, conforme a política atual de limite aplicado às junções; não alegar cumprimento do limite nesse caso.
- Comparação de caminhada exige mesma rota migrada, âncoras, ordem, snapshot do grafo, provedor e configuração. A igualdade obrigatória entre app e laboratório vale para o perfil compartilhado. Um resultado Valhalla e outro A* continuam identificados como motores distintos.

## Migração conservadora e persistência

Formato novo: roteiro v2 com versão de identidade, assinatura dos dados, visitas {pointId, addressIds}, ignoredAddressIds e revision. Cada endereço pertence a uma visita, aos ignorados ou aos pendentes; os conjuntos são disjuntos e sua união conserva o universo.

Aliases são multivalorados: oldPointId → addressIds → newPointIds. Um antigo pino de 444/437 precisa poder expandir em dois pontos após a seleção dos pinos vencedores.

Ordem da migração:
1. Ler e validar sem modificar o original.
2. Reconstruir membros pelos pacotes, linhas e aliases; registrar perdas de informação de formatos incompletos.
3. Ordenar paradas por order, com posição no arquivo como desempate. Preservar âncoras manuais, sentido e IDs das paradas que sobrevivem.
4. A primeira atribuição planejada de um endereço vence repetições em paradas posteriores.
5. Para endereço que aparece planejado e ignorado no legado, manter planejado e emitir aviso explícito. Endereços apenas ignorados continuam ignorados.
6. Endereços ativos do mesmo ponto em paradas diferentes passam para a primeira visita desse ponto. Registrar quais paradas foram alteradas.
7. Remover visitas repetidas e paradas sem visitas, renumerando a ordem operacional; conservar número/origem anterior no relatório.
8. Verificar conservação de ocorrências de pacote, todos os endereços, aliases, estados e referências.
9. Só disponibilizar roteiro editável após migração validada, antes do HYDRATE e do Sumário.
10. Migrar novamente o resultado deve produzir exatamente o mesmo conteúdo, sem mover visitas, duplicar avisos ou alterar createdAt.

Persistência:
- Manter o registro v1 intacto como recuperação durante a transição; escrever v2 em armazenamento separado na mesma base IndexedDB, após upgrade estrutural compatível.
- Upgrade apenas cria estrutura. Conversão semântica ocorre com os dados do romaneio disponíveis.
- Ao confirmar a gravação, usar transação e revision para detectar escrita concorrente. Uma aba desatualizada não pode sobrescrever edição posterior.
- Conexões antigas tratam versionchange/upgrade bloqueado com mensagem e pedido de recarregamento/fechamento da aba antiga; não reiniciar a base.
- Autosalvamento aguarda leitura, migração e validação. Falha não grava estado vazio nem dispara deleteRoteiro.
- Apresentar “Roteiro atualizado: …” com mudanças efetivas. Gravação automática de conversão válida faz parte do escopo a aprovar; não esconder alterações de organização.
- Dados que não podem ser reconstruídos ficam em pendência de revisão, com o original recuperável. Não descartar unknown IDs para conseguir cobertura completa.
- Invalidar resumo antigo e reutilizar apenas resumo compatível com versão de identidade, assinatura dos membros/configuração e fonte de cálculo.
- Exclusão de romaneio/roteiro e limpeza de dados alcançam v1, v2, cópias de recuperação e diagnósticos associados. Preservação para migração não significa manter uma cópia invisível depois que o usuário manda excluir. Cobrir deleteManifestRoteiros, clearRoteiros e limpeza equivalente do laboratório.

JSON:
- Ler roteiro v1 e v2; exportar v2.
- Exportar todos os endereços, pontos, estados, linhas e aliases necessários à reabertura independente.
- JSON sem rows recupera endereço e pacote a partir de packages/rawData. Se há só packageCount sem pacotes individualizados, conservar a quantidade como legado não individualizado e informar a limitação; não fabricar rastreios/certeza de cobertura.
- Laboratório reabre sessões/cenários anteriores por adaptação para nova revisão. Pacotes de experimento novos têm versão compatível com o novo domínio; formatos antigos permanecem legíveis.
- Validar checksum do experimento antes de converter. Não reescrever resultados históricos como se tivessem sido calculados com a regra nova. Versão antiga fica identificada e nova comparação exige recálculo.
- Avisos de junção/migração permanecem avisos. “Completa”, “parcial”, “inválida” e “com localização pendente” derivam de fatos separados, não de diagnostics.length.

## Mapa, painel e interação sem ocultação

Árvore proposta, reutilizando os componentes existentes:
- Página → cabeçalho de contagens e estado da importação.
- Mapa → camada de pontos reais/linhas → camada compartilhada de marcadores individuais → seleção por endereço.
- Painel → lista completa de endereços → detalhe de endereço com seus pacotes/unidades → resumo por parada.
- Relatório de importação → junções, localizações divergentes, referências convertidas e pendências.

Regras de visibilidade:
1. Cada endereço localizado tem um marcador desde a abertura nos três modos, inclusive quando a parada está recolhida. Ícone de parada não substitui marcadores de endereço.
2. Planejado, não planejado e ignorado diferem por estado visual e texto; nenhum desaparece automaticamente.
3. Um endereço pertencente a duas paradas originais tem um marcador e vínculos visíveis com ambas; não se duplicam marcadores para fabricar contagem.
4. Selecionar endereço mostra somente seus pacotes. No Original, escopo “nesta parada” é explicitamente indicado.
5. Ações de ignorar/restaurar são por endereço. Ações de organização da rota explicam quando incluem todos os endereços ativos do ponto.
6. Deslocamento visual tem linha fina até o pino real e indicação “Posição do marcador ajustada para facilitar a leitura”. Navegar/GPS, estimativas, raio e gravação usam coordenadas reais.
7. Detectar colisão de retângulos reais dos marcadores, rótulos e áreas clicáveis, não apenas igualdade de latitude/longitude nem distância fixa entre centros.
8. Alvo clicável mínimo de 44 px e margem de 8 px. O espaçamento aumenta com ícone selecionado, rótulo ou badge; os antigos 30 px não são uma garantia de toque.
9. Reposicionar somente marcadores em colisão, em ordem estável por ID. Conferir o resultado global: o leque de um grupo não pode cobrir outro marcador.
10. Recalcular em zoom, mudança de tamanho, seleção/tamanho do ícone e abertura do painel. Durante animação de zoom, atualizar com transformações compatíveis ou estabilizar a camada, sem alvos empilhados.
11. Incluir âncora de veículo, partida e controles/painel como obstáculos. Essas camadas não podem tapar endereços.
12. Rótulos em foco e tooltip não ocultam outros alvos; detalhes extensos ficam no painel.
13. Densidade extrema: uma tela finita não comporta alvos ilimitados. Em vez de esconder endereços num “N”, usar grade individual rolável na superfície do mapa, identificada como “Endereços nesta área”, com quantidade explícita e vínculos até os pinos. Todos os endereços continuam com seu alvo individual e comando Localizar. Nunca anunciar que todos cabem simultaneamente quando há rolagem.
14. Endereço sem coordenada aparece em lista de pendências junto ao mapa, com quantidade no cabeçalho e motivo. Não colocar marcador numa posição inventada.
15. Lista completa de endereços é sempre acessível e permite localizar o marcador correspondente. Filtragem explícita, quando usada, mostra “X de Y endereços” e opção restaurar visão completa.

Tokens e estados:
- Reusar tema, contraste e textos centralizados; aviso não depende só de cor.
- Vazio: explicar ausência de importação ou filtro sem resultados.
- Carregando: progresso de leitura/migração e resumo; edição/autosalvamento aguardam validação.
- Erro: explicar o que não foi convertido, preservar o original e permitir nova tentativa/recuperação.
- Sucesso: contagens separadas, marcadores individuais, avisos acessíveis.
- Armazenamento indisponível: informar que o roteiro está disponível na sessão mas não foi salvo, sem falso sucesso.
- Teclado, Enter/Espaço, foco visível e rótulos de endereço/estado; seleção por lista equivale à seleção por mapa.

Cabeçalho: “Endereços”, “Pontos de caminhada”, “Pacotes”, “Paradas” e, quando necessário, “Sem localização”/“A conferir”. Unidades de atendimento aparecem no detalhamento do tempo. Progresso por endereços ativos; ignorados são informados à parte.

## Arquivos e execução proposta

Os caminhos abaixo se referem ao worktree da tarefa. Arquivos novos são propostas; nomes e conteúdos serão registrados integralmente no plano da TASK-BG-049 após aprovação.

| Arquivos | Mudança |
|---|---|
| Novo `src/types/deliveryImport.ts` | Contratos de pacote, endereço, unidade, ponto, aliases e diagnósticos |
| Novo `src/utils/deliveryImport/normalize.ts` | Parser compartilhado, normalização conservadora, pinagem e modelo canônico puro |
| Novo `src/utils/deliveryImport/migrateRoute.ts` | Conversão v1/v2, aliases multivalorados, estados, deduplicação e conservação |
| `src/utils/complement.ts` e `src/utils/inferLocationType.ts` | Delegar interpretação ao parser comum sem criar dependência circular |
| `src/utils/routing/streets.ts` e `src/utils/routing/vehicleStop.ts` | Distinguir comparação viária de identidade; projetar o representante coerente |
| `src/types/routing.ts` e `src/types/routeExport.ts` | Visitas/endereço, schema novo e contagens explícitas |
| `src/utils/routing/points.ts` | Adaptar pontos a partir do modelo único; retirar agrupamento independente por coordenada |
| `src/utils/routing/builder.ts` e `src/utils/routing/selectors.ts` | Estados por endereço, operações indivisíveis por ponto e seletores de contagem |
| `src/utils/routing/estimates.ts` e `src/utils/routing/routePath.ts` | Atendimento por unidade; acesso/circuito por ponto com detalhamento compartilhado |
| `src/utils/markers/stopGrouping.ts` | Original como associação de fontes/paradas sobre endereços canônicos |
| `src/utils/markers/markerModels.ts`, `roteiroModels.ts` e `panelModels.ts` | Um marcador/seleção por endereço; escopos de pacote e vínculos de parada |
| Novo `src/utils/markers/spreadOverlapping.ts` | Layout em pixels, obstáculos, colisões e fallback denso |
| `src/components/RouteMap.tsx` | Camada visual compartilhada, linhas aos pinos reais e eventos de recalculação |
| `src/components/map/panel/RoteiroPointSection.tsx`, `RoteiroStopSection.tsx`, `RoteiroOverviewSection.tsx`, `StopItem.tsx` e `StopItemList.tsx` | Detalhe/ações por endereço, contagens e agrupamento explícito |
| Novo `src/components/map/ImportDiagnostics.tsx` | Resumo e detalhes de avisos/pendências recuperáveis, reutilizável no laboratório |
| `src/pages/MapPage.tsx`, `SummaryPage.tsx` e `src/components/summary/PlannedRouteInfo.tsx` | Usar importação/rota migradas, seleção addressId e resumo compatível |
| `src/hooks/useRouteUploader.ts`, `src/services/routeExport.ts` e `routeStorage.ts` | Fronteiras de leitura/escrita, relatório uma vez e persistência segura |
| `src/services/manifestStorage.ts` | Conservar as entradas; fornecer contexto da migração sem alterar as linhas de origem |
| `src/constants/uiLabels.ts` | Vocabulário único, novos estados e avisos |
| `routing-lab/core/types.ts`, `scenario.ts` e `grouping.ts` | Um elemento operacional por ponto, endereços internos e invariantes |
| `routing-lab/grouping/constraints.ts`, `sequential.ts` e `hierarchical.ts` | Capacidade e agrupamento por ponto indivisível |
| `routing-lab/core/evaluate.ts`, `evaluateGrouped.ts` e `walkBreakdown.ts` | Contagens/unidades e caminhada por ponto, sem acesso duplicado |
| `routing-lab/core/endpoints.ts`, `comparisonScope.ts` e `referenceEvaluation.ts` | Extremos, subconjuntos e validade segundo modelo novo |
| `routing-lab/browser/scenarioImport.ts` e `referencePresentation.ts` | Adaptadores para importação/migração compartilhadas; retirar identidade própria |
| `routing-lab/browser/importExport.ts`, `storage.ts` e `hooks/useLabStorage.ts` | Leitura de versões antigas, nova revisão e preservação de histórico |
| `routing-lab/browser/components/LaboratoryMap.tsx` e `ScenarioMapEditor.tsx` | Mesma camada de endereço/layout; edição atual conserva referências e invalida derivados |
| `routing-lab/browser/LaboratoryPage.tsx`, `labels.ts` e `components/ComparisonTable.tsx` | Contagens separadas, referências convertidas e estado verdadeiro |
| `routing-lab/core/manifest.ts` e `exportReport.ts` | Versão/assinatura da identidade e métricas compatíveis |
| `src/__tests__/**` e testes adjacentes de `routing-lab/**` nas áreas acima | Casos de aceite, migração, conservação, geometria, integração e regressão |
| Novo script local em `__utilidades-back-office__/routing-lab/node/verifyImportParity.ts` | Comparar XLSX/JSON, referências, unidades e caminhada; saída sem dados pessoais |
| `docs-mentor/tarefas/abertas/TASK-BG-049.json` e narrativa correspondente | Plano integral aprovado, critérios/evidência/achados e desfecho posterior |
| ADR gerada pelo Mentor em `docs-mentor/adrs/` ou diretório de ADR indicado pelo CLI | Registrar domínio canônico, migração e apresentação |

`routing-lab/` na tabela abrevia `__utilidades-back-office__/routing-lab/`. Conferir nomes efetivos antes da alteração; descobertas de novo alcance material exigem atualização do plano.

Etapas na mesma entrega, sem publicar compatibilidade pela metade:
1. Contratos, parser, normalização, invariantes e fixtures.
2. Migração/persistência e cálculos compartilhados.
3. Três consumidores, estados, marcadores/layout e adaptação do laboratório.
4. Validação real, regressões, ensaio manual e registro de desfecho.
Nenhuma etapa parcial é apresentada como solução pronta.

## Critérios de aceite e prova

| Critério | Prova proposta |
|---|---|
| Mesmas entidades para XLSX, JSON com rows e JSON v1 sem rows quando a origem é recuperável | Teste de assinatura canônica, pacote/endereço/ponto/unidade e round-trip v2 |
| Conservação de todas as 83 ocorrências e de todos os endereços | Asserções de conjunto/multiplicidade antes/depois e tabela de proveniência |
| Variantes 547/580; 611a; rua com número no nome; duplicação do número; S/n e casos ambíguos | Testes do parser com número, logradouro, complemento e grau de identificação esperados |
| Pinagem por pacotes do próprio endereço e quatro desempates | Fixtures independentes, inclusive conflito com pacotes de outro endereço na mesma coordenada |
| Endereços diferentes não são fundidos por rua semelhante/número/proximidade | Casos de esquina e possível typo com aviso e dois addressIds |
| Ponto por representante fixo, limite estrito de 5 m e estabilidade | Cadeia A/B/C com cada representante, 5 m exatos e reimportação |
| Expectativa real 48 endereços/48 pontos/83 pacotes | Script de auditoria com parser definitivo; explicar qualquer divergência com proveniência |
| 550 tem pino de seis pacotes nos três modos; Original preserva fontes 10/11 | Integração de modelo, marcador único e painéis com 6/2/8 explicitados |
| 444/437 separados pela pinagem descrita, ambos visíveis e com divergência de origem informada | Testes de pinagem, geometria e painel; três unidades/390 s no perfil 120/30 |
| Um ponto genuinamente compartilhado tem dois marcadores, dois estados e acesso contado uma vez | Fixture sintética residencial/comercial, ignorar um endereço e rota/lab equivalentes |
| Todas as receitas e extremos conservam ponto indivisível | Singleton, hierárquico/sequencial, capacidade, extremos e refinadores |
| OldPointId pode expandir em vários pontos sem perder pacotes/endereço | Fixture real 444/437 e aliases multivalorados |
| Migração idempotente; planned × ignored; unknown ID; vazio; falha; concorrência | Testes puros e IndexedDB, incluindo bloqueio de upgrade e revision desatualizada |
| Minha rota mantém 23 paradas se confirmado pela migração auditada; OR-Tools conserva cobertura | Identidade de âncoras/ordem, tabela de mudanças e cobertura das duas referências; não fixar 26 paradas após deduplicação |
| Referências completas com aviso continuam completas; referências incompletas continuam assim | Integração de coverage/validity e diagnósticos classificados |
| App e lab têm atendimento exatamente igual e caminhada compatível | Mesma rota/configuração/snapshot/provedor; tolerância 1 m por ponto/trecho operacional e conferência dos totais |
| Marcadores não se sobrepõem e não escondem outro endereço/controle | Retângulos de toque disjuntos após layout, seleção, resize/zoom e obstáculos; fallback denso exercitado |
| Lista e mapa selecionam somente os pacotes do endereço | Integração de clique/teclado e escopo no Original |
| Endereço sem localização continua conservado e visível como pendência | Entrada inválida, coordenada ausente e área não suportada, sem falso roteiro completo |
| Resumo antigo não aparece como atual | Reabertura direto no Sumário e lista de rotas após migração |
| Avisos uma vez por importação, sem PII no console | Teste da fronteira de importação e inspeção das chaves do relatório |

Testes seguem o método TDD declarado: vermelhos antes da implementação das regras. Gates do produto pela TASK-BG-049: tipos, lint, testes e build com os comandos declarados no contexto, usando task gate/task gates. Cobertura do modo laboratory deve ser conferida no comando existente; se build padrão não compila/empacota a entrada do laboratório, declarar e registrar sua verificação específica, sem chamar o build do app de prova do lab.

Fixtures versionadas são sintéticas/anonimizadas. O script real recebe caminhos locais por argumento e não publica o XLSX, JSON, rastreios, nomes ou linhas. Relatório persistente de importação conserva proveniência local; console usa identificadores opacos, índice de origem, tipo, distância e motivos, sem dumping de rawData.

## Roteiro de validação manual proposto

A implementação ainda não está pronta para testar. Depois dos gates, validar:
1. Importar o XLSX no app e no laboratório, e abrir o Original: conferir mesmas contagens globais e todos os endereços individualmente selecionáveis.
2. Conferir 547/580 e 550: pinagem, número original das paradas, pacotes por ocorrência e total do endereço.
3. Conferir 444/437: dois endereços localizados, avisos de origem e atendimento de 390 s no perfil indicado.
4. Usar cenário sintético de dois endereços realmente no mesmo ponto: abrir os dois, ignorar/restaurar só um e verificar caminhada única e atendimento separado.
5. Abrir Minha rota diretamente no Sumário antes de abrir o mapa; verificar 23 paradas, cobertura, totais e aviso de conversão. Reabrir depois de salvar.
6. Importar a referência OR-Tools; conferir cobertura completa e mudanças de paradas registradas.
7. Comparar a mesma rota no perfil de caminhada comum do app/lab com o mesmo grafo; verificar distância por ponto/trecho, tempo de atendimento e totais.
8. No celular, variar zoom, girar a tela, abrir painel e selecionar ícones; tocar cada endereço próximo e usar teclado no desktop. Testar densidade extrema e grade rolável.
9. Testar endereço sem localização e falha de armazenamento: nada desaparece, não há sucesso de salvamento falso e o original permanece recuperável.
10. Abrir duas abas, alterar o roteiro em uma e tentar gravar revisão anterior na outra: nenhuma edição é sobrescrita silenciosamente.

Pela combinação de mudança de UI, cálculo e migração de dados pessoais, há risco concreto: pedir validação humana escrita antes do fechamento e registrar o comportamento observado. Não registrar validação nem desfecho como realizados durante o planejamento.

## Impacto, reversibilidade, risco e proporcionalidade

Cerimônia Strict; esforço de IA estimado XG e humano G para conferência. É maior que o plano anterior porque alterar identidade sem adaptar estados, aliases, agrupadores e desenho deixaria os mesmos defeitos em outras telas.

Proporcionalidade: pediram importação igual nos três modos, sem endereço oculto e sem informação enganosa; proponho modelo único, migração conservadora, cálculos por entidade correta e apresentação individual com colisões resolvidas. Cada parte evita uma perda, uma divergência ou uma ocultação concreta. Não entram novo motor, backend, geocoder, dependência de mapa, redesign geral ou os logs detalhados de rodada da BG-039.

Reversibilidade: preservar v1, entradas originais e resultados históricos; publicar v2 com leitor legado. Reverter o executável antigo não implica que ele possa ler v2. A recuperação deve ler a cópia v1/backup; não prometer rollback de rota editada em v2 sem conversão inversa implementada.

Riscos que permanecem:
- Texto ou coordenada errados na planilha não são corrigidos pelo GPS automaticamente. A solução conserva e evidencia divergências.
- Mesmo nome/número a grande distância pode refletir erro de fonte; a identidade adotada agrupa dentro da rota conforme decisão anterior e informa dispersão. Não ampliar isso para romaneios diferentes.
- Formato antigo que não guardou endereço/pacotes individualizados não permite recuperar informação inexistente. Informar a limitação e conservar o dado legado.
- Rotas/motores diferentes não têm garantia de caminhada igual. A comparação controlada usa entradas iguais.
- Uma tela finita requer navegação/rolagem em alta densidade. Nunca substituir endereços por um agregado sem acesso individual.

Varredura da lista obrigatória:
- Segurança/PII: acrescentar relatório de junções pode expor dados se despejar linhas; contrato proíbe esse dumping. Conservar escapeHtml nos textos que chegam a HTML/SVG do Leaflet e validar coordenadas/versões na fronteira. Não houve auditoria nova de dependências; alertas históricos do contexto não são tratados como estado atual verificado.
- Performance: normalização uma vez por importação; indexar chaves e vizinhança espacial. Layout por grupo/componente de colisão com limite de trabalho e fallback denso, sem laço de rede nem pesquisa global quadrática a cada evento. Medir cenário com 500 endereços e dispositivo alvo, sem inventar limiar aprovado.
- Requisito contradito: contagem fixa 47, fusão de possível typo, identidade própria do Original, ignoredPointIds e migração univalorada foram substituídos explicitamente.
- Gates: execução futura deve comprovar que o laboratório e as áreas mudadas foram cobertos; nenhum gate foi executado neste planejamento.

Decisões a aprovar no Portão 1: domínio canônico; proximidade não apaga endereço; seleção de pino conta só pacotes do próprio endereço; Original conserva organização e usa identidade/pinagem únicas; estados por endereço; aliases multivalorados; schema v2 com recuperação; marcadores individuais e fallback denso; critério de paridade controlado por rota/grafo/configuração. Após aprovação, transferir este texto integralmente para a narrativa da TASK-BG-049, gerar ADR pelo CLI e só então iniciar implementação no worktree autorizado.

</details>

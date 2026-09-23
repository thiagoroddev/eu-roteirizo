# TASK-RF-060 · Rótulos de fórmula em português e ajuda acessível das receitas

Autorização inicial: o mantenedor aprovou o planejamento e pediu iniciar a primeira fatia nesta conversa. No retorno final, solicitou renomear o controle e autorizou expressamente “pode fechar esta tarefa” e “Feche esta tarefa e planeje isso para ajustar nas fatias seguintes”. Portão 2 autorizado após a correção nominal; publicação não autorizada.

## Plano técnico integral aprovado
# A — Rótulos de fórmula e ajuda das receitas

Tipo RF; Standard; esforço humano P / IA G. Dependências: nenhuma. Origem: pedido de rótulos portugueses e botão `?`; CA01–02. Ler `../03-formulas-e-interface.md` e contratos comuns.

## Resultado e fronteira

Cada uma das sete receitas tem ajuda acessível e fiel ao comportamento atual. Todos os nove termos permitidos mostram rótulo e unidade em português. A ajuda de uma variante personalizada informa receita base e parâmetros. Não implementar agrupamento nem afirmar que algoritmos atuais usam a fórmula na busca.

## Arquivos

- `browser/labels.ts`: catálogo de rótulos de métrica/unidade, ações e textos acessíveis.
- [novo] `browser/recipeHelp.ts`: conteúdo estruturado por família/versão, com fallback informativo para receita desconhecida.
- `browser/components/RecipeCatalog.tsx`: estado de ajuda separado de edição/seleção.
- [novo] `browser/components/RecipeHelpDialog.tsx`: Dialog já disponível no projeto; título, descrição, fases, capacidades, parâmetros e limitações.
- `browser/components/FormulaEditorModal.tsx`: usar rótulos, mostrar erros existentes e desabilitar Aplicar quando inválido.
- [novos] testes correspondentes de RecipeCatalog, RecipeHelpDialog e FormulaEditorModal na pasta components.

## Sequência de implementação

1. Prender por teste o comportamento de abrir ajuda sem alterar seleção nem disparar execução.
2. Criar conteúdo das sete famílias conforme tabela do plano geral. Preferir metadados/capacidades do objeto real; não deduzir algoritmo pelo texto do nome.
3. Botão fora do label do checkbox, com nome acessível e foco visível. Ajuda disponível durante execução, embora edição esteja bloqueada.
4. Implementar Escape, captura/retorno do foco e rolagem para conteúdo longo usando a primitiva existente.
5. Traduzir rótulos também no label do peso e mensagens locais. Chave técnica permanece em detalhes. Não alterar IDs persistidos para traduzir.
6. Apresentar erros do validador atual sem criar regra dimensional nesta fatia; F0 é dona dessa evolução.

## Aceites e testes discriminantes

- `RecipeCatalog.test.tsx > abrir ajuda mantém seleção e edição intactas`: clicar em `?` de receita desmarcada não a seleciona.
- `RecipeHelpDialog.test.tsx > fecha por Escape e retorna foco ao botão`: inclui variante personalizada e texto longo.
- `FormulaEditorModal.test.tsx > traduz todos os termos e unidades sem trocar suas chaves`: percorrer os presets, incluindo termos abaixo da rolagem.
- `FormulaEditorModal.test.tsx > não aplica fórmula inválida`: peso negativo/não finito deve mostrar erro e não chamar onSave.

## Validação manual e encerramento

Abrir as sete ajudas em desktop e largura de celular, navegar pelo teclado e conferir que a descrição histórica não promete agrupamento ou objetivo arbitrário. Editar um peso inválido e recuperar a entrada. Registrar o observado; gates comuns e build:lab.

Risco: texto ficar desatualizado após D1/D2; essas fatias atualizam descritores e F integra ajuda efetiva. Reversão só de UI/textos, sem migração. Dependências novas: nenhuma. Proporcionalidade: componentes novos correspondem à ajuda reutilizada em todo catálogo; não redesenhar a página.

## Contratos comuns aplicáveis

## Gates e entrega aplicáveis a todas as fatias

Ler comandos do contexto; no checkout consultado: tipos `npm run typecheck`, lint `npm run lint`, testes `npm run test`, build `npm run build`. Registrar via `task gate`/`task gates`. Testes focados e `npm run build:lab` complementam os gates, não substituem os declarados.

Testes abaixo e nos planos ainda são propostos. Vermelho deve discriminar comportamento, não falhar só por import inexistente. UI usa validação em desktop/celular e teclado; cálculo usa fixture conferível e caso real quando pertinente; persistência usa salvar/reabrir no banco isolado. Fatias de núcleo sem UI podem ser demonstradas por fixture/harness com resultados legíveis ao humano; não registrar execução unitária como confirmação humana.

Antes de fechar, preencher Desfecho com fatos observados, limites, ambiente/cache/concorrência, gates e contribuição ao épico. Não inventar êxito nem exigir que agrupamento ganhe em todo cenário.

## Mapa funcional e decisões locais

| Controle | Estado e resultado |
|---|---|
| Ajuda por receita | Fechada/aberta; disponível durante execução; abre sem selecionar nem editar; Escape devolve foco |
| Fórmula | Válida/inválida; rótulos traduzidos; inválida não salva; preset recupera valores |
| Capacidade desconhecida | Explicação genérica honesta; não deduzir comportamento pelo nome |
| Dados vazios | Catálogo conserva aviso de nenhuma seleção; ajuda sem parâmetros informa ausência |

Sem carregamento artificial: conteúdo de ajuda é local. Reusar Dialog existente, tokens e rolagem em telas estreitas. Identificar famílias canônicas por ID e variantes por executor compartilhado quando a base é verificável; não inferir algoritmo por nome nem adicionar modelo persistido de receitas nesta fatia. Os limites atuais do Worker e dos parâmetros personalizados serão descritos sem prometer aplicação.

Adequação identificada nos gates: atualizar a expectativa de texto em `browser/LaboratoryPage.test.tsx`, preservando o teste integrado de abrir/fechar o editor. É consequência direta da tradução aprovada, sem novo comportamento.

## Achados e encaminhamentos

### Ajuste solicitado na validação do editor

O mantenedor aprovou as explicações das receitas e solicitou ajuda para fórmulas e cada variável, distinção entre peso e parâmetro físico e melhor uso da altura. Implementação autorizada neste retorno. Plano integral deste ajuste: (1) em `browser/labels.ts`, acrescentar explicações dos nove termos e dos presets, baseadas no avaliador atual; (2) em `FormulaEditorModal.tsx`, colocar botão de ajuda expansível acessível na fórmula e em cada termo, identificar peso como multiplicador, mover metadados legados para detalhes técnicos e usar altura da janela, com uma área de rolagem e ações fixas; (3) em `FormulaEditorModal.test.tsx`, testar ajuda contextual, distinção entre atendimento/espera, multiplicador e preservação dos valores ao consultar ajuda; (4) atualizar rascunhos de C2/F0/D2a/F e vínculos das tarefas para tempo como objetivo padrão, distância pedestre opcional, obrigatoriedade da distância veicular no preset de metros e extensibilidade por registro em código. Não alterar cálculos, padrões executados nem adicionar ativação de termos nesta fatia. Aceite visual: desktop/celular sem lista de termos confinada a 192 px; botão de ajuda acionável por teclado; salvar continua protegido pela validação existente. Sem dependência nova. Proporcionalidade: ampliar textos e apresentação do editor existente atende ao feedback, mantendo as mudanças de domínio nas fatias designadas.

Doctor: auditoria periódica pendente, quatro dívidas existentes e ressalvas históricas de qualidade; sem bloqueio à fatia. Referências antigas de AGENTS do back-office apontam para padrões inexistentes; esta pasta já contém UI do laboratório. Aplicados núcleo atual, privacidade (fixtures sintéticas) e skills de UI/testes, sem mudança no pacote. Objetivo efetivo e personalização no Worker pertencem a D2/E2, não serão corrigidos silenciosamente aqui.

## Desfecho e Validação Real

Aceite final do mantenedor: explicações das receitas aprovadas, ajuda de fórmulas conferida com feedback que pediu apenas nomenclatura mais precisa e planejamento das entidades futuras. Pedido expresso de fechamento aceito como confirmação da entrega após renomear; não atribuir ao humano a execução de todos os casos automatizados. Controle renomeado para “Ajustar pesos da avaliação”, título “Pesos da avaliação da rodada” e ação “Aplicar pesos”; aviso identifica o escopo compartilhado por rodada. Nenhum cálculo ou entidade futura foi implementado. A autorização de fechamento inclui commit pelo Portão 2 do núcleo; não inclui push.

Renomeação verificada pelos testes existentes (sem novo teste redundante de texto). Gates após renomear: tipos, lint, 1.229 testes e build aprovados, além de build:lab. Os registros anteriores abaixo preservam o histórico de validação pendente até este aceite. Rascunho 08 define propriedade/isolamento das fórmulas e comparação comum e foi incorporado às nove fatias impactadas, com vínculos atualizados; não é implementação nesta tarefa.

Consolidação final com insumos estáveis: evidências em `docs-mentor/.evidencias/logs/TASK-RF-060-tipos-1790155535231.log`, `TASK-RF-060-lint-1790155554826.log`, `TASK-RF-060-testes-1790155674391.log` e `TASK-RF-060-build-1790155694493.log`, todas na mesma pasta. As quatro execuções foram aprovadas; verificador documental e diff sem erros. Conclusão autorizada desta fatia de UI; as fatias de entidades/algoritmos permanecem planejadas e não executadas.

Rastreabilidade ajustada: RF-65 descreve a entrega de UI concluída por A; origem e épico continuam ligados ao RF-64, que permanece pendente. Isso evita que a promoção automática do requisito no CLI anuncie agrupamento/fórmulas futuras como já implementados. Reúso técnico: Radix Dialog existente (MIT, pacote local 1.1.23), HTML nativo e ícones existentes; nenhuma dependência nova. A solução elimina modal artesanal e não exige nova biblioteca; não houve medição de economia em semanas.

### Retorno do mantenedor e ajuste de ajuda das fórmulas

O mantenedor confirmou que as explicações das receitas estão adequadas e pediu correções no editor. Acrescentada ajuda expansível para cada fórmula/preset e para os nove termos, com botão de interrogação, estado acessível e exemplos numéricos. Peso agora aparece como multiplicador; a unidade legada foi movida para detalhes técnicos para não sugerir que peso 1 configura um segundo por entrega. Explicações conferidas contra `core/evaluate.ts`, `core/runner.ts`, `formulas/evaluate.ts`, presets e provedores: busca atual por distância, avaliação posterior, velocidade local padrão de 25 km/h, caminhada padrão de 1,2 m/s, atendimento de 60 s por entrega, overhead de 30 s por parada, espera separada zerada e caminhada na rede ainda zerada no avaliador individual. Texto distingue estimativa/ausência de modelo de medição real e score ponderado de duração física.

Inspeção da IA no navegador: editor ocupa toda a altura; título e ações ficam fixos; há uma área principal de rolagem, sem a antiga lista de 192 px. Em desktop e em 390 × 844, a ajuda de atendimento ficou legível, sem corte horizontal; Enter recolheu a ajuda e atualizou aria-expanded. Ajuda geral mostrou as diferenças entre distância, tempo e custo equivalente. Tamanho temporário restaurado e ajuda deixada aberta na prévia. Nenhuma fórmula ou rodada do usuário foi salva/reescrita durante esta inspeção. A validação humana deste ajuste continua pendente.

Novos testes nasceram antes da implementação: três falhas por ausência dos botões de ajuda registradas em `docs-mentor/.evidencias/logs/TASK-RF-060-testes-1790152442257.log`. Após implementação, os testes focados do editor e LaboratoryPage passaram (17 testes). Gates finais aprovados: tipos, lint, 115 arquivos/1.229 testes e build; build específico do laboratório também aprovado. Evidências desta revisão em `docs-mentor/.evidencias/logs/TASK-RF-060-tipos-1790152617475.log`, `TASK-RF-060-lint-1790152644835.log`, `TASK-RF-060-testes-1790152774442.log` e `TASK-RF-060-build-1790152794722.log`, na mesma pasta. Verificador documental aprovado; permanecem os avisos já registrados de tamanho dos chunks e localstorage-file. Nenhum fechamento, commit ou publicação realizado.

Planejamento futuro atualizado e revinculado pelo CLI em C2, F0, D2a e F, com complemento em `07-parcelas-e-extensibilidade.md`: padrão de tempo para novas configurações; distância veicular obrigatória no preset de metros e caminhada opcional; alternância preservando pesos; catálogo de novas fórmulas/modelos em código; conversões dimensionais explícitas, restrições rígidas separadas e atendimento por unidade/pacotes. Essas mudanças de cálculo não foram antecipadas nesta fatia.

### Evidências da primeira implementação

Implementados rótulos dos nove termos, unidades e mensagens em português, preservando as chaves técnicas; ajuda contextual das sete receitas e variantes de executor conhecido; bloqueio de aplicação para pesos inválidos. Nenhuma dependência adicionada. A direção do épico se mantém: esta fatia melhora compreensão e validação da interface, sem antecipar agrupamento, protocolo ou busca por fórmula.

Inspeção da IA no navegador local: ajuda 2-opt legível no desktop, Escape fecha e devolve foco ao botão; seleção permaneceu em três receitas. Em 390 × 844, as sete ajudas abriram com exemplo e limitações e fecharam por Escape. Editor mostrou rótulos/unidades, peso -2 exibiu erro traduzido e desabilitou Aplicar; carregar o preset SPIKE-003 recuperou uma fórmula válida. Títulos longos e termos rolam dentro dos diálogos. A leitura visual revelou campo de peso branco no tema escuro; corrigido com os tokens de fundo/texto e reconferido. A largura temporária foi restaurada; a prévia ficou aberta para o mantenedor.

Testes: vermelho inicial registrado pelo Mentor antes da implementação (10 falhas discriminantes de comportamento); após implementação, os três arquivos novos passaram com 10 testes, incluindo pesos vazios/não finitos, identidade dos termos, ajuda durante execução e retorno de foco. A primeira bateria completa encontrou uma expectativa antiga de texto em LaboratoryPage; atualizada para a tradução aprovada. A bateria final passou: tipos, lint, 115 arquivos/1.226 testes e build, com evidências e fingerprint registrados pelo CLI no JSON. O build específico do laboratório também passou. Verificador documental e diff sem erros. Permanecem avisos de chunks acima de 500 kB no build e de argumento localstorage-file sem caminho na suíte; nenhum impediu os gates.

Evidências finais: `docs-mentor/.evidencias/logs/TASK-RF-060-tipos-1790118884290.log`, `docs-mentor/.evidencias/logs/TASK-RF-060-lint-1790118903122.log`, `docs-mentor/.evidencias/logs/TASK-RF-060-testes-1790119029783.log` e `docs-mentor/.evidencias/logs/TASK-RF-060-build-1790119049984.log`. Build complementar: `npm run build:lab`, saída 0, artefato de laboratório e Worker gerados.

Ambiente: a primeira navegação expirou, mas a aba existente foi recuperada com sucesso. O sandbox impedia o fingerprint de Git do Mentor; a bateria foi executada com acesso aprovado, sem commit. A correção visual ocorreu durante o primeiro lint, cujo cache foi invalidado corretamente; os gates finais foram reconferidos com os arquivos estáveis. Dados sintéticos na inspeção, sem importar romaneios pessoais. A ajuda documenta as limitações existentes da busca por distância, da referência histórica e da execução de variantes personalizadas; sua correção pertence às fatias posteriores. Na lista de reporte obrigatório, não foram identificados novos achados de segurança, exposição de dados ou gates vazios; os limites funcionais e o aviso de tamanho do build estão registrados acima.

Validação manual humana pendente. A tarefa permanece aberta e sem commit. Roteiro para o mantenedor em `http://127.0.0.1:5174/laboratorio`:

1. Abrir as ajudas das receitas, conferir se os exemplos são claros e se abrir/fechar não modifica a seleção. Usar Tab e Escape; conferir desktop e largura de celular.
2. Abrir Editar Fórmula, percorrer os três presets e conferir rótulos/unidades, inclusive os termos após a rolagem. Expandir Chave técnica se desejar conferir a identidade original.
3. Digitar peso negativo e apagar o campo: Aplicar deve permanecer desabilitado e o erro deve ser legível. Informar peso válido ou carregar preset deve recuperar a aplicação.
4. Informar o resultado e eventuais ajustes de linguagem ou navegação. A inspeção automatizada da IA não substitui essa confirmação humana.
5. No editor ampliado, abrir a ajuda da fórmula e de atendimento/caminhada/espera. Conferir se os exemplos esclarecem peso versus tempo físico e se o rodapé continua acessível durante a rolagem; fechar ajuda com o mesmo botão usando teclado.

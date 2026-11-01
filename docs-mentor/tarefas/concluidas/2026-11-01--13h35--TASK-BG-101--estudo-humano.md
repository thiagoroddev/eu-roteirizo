# TASK-BG-101 · Continuidade do tracado nos cruzamentos

> Estado atual: plano de entrada magnetica aprovado e implementado; gates finais e provas focais/Chromium aprovados. Nova validacao humana da sequencia calçada→cruzamento→rua valida pendente. Tarefa aberta, sem commit ou push do produto.

Plano integral apresentado no epico e aprovado pelo mantenedor com “validado” em resposta a pergunta que enumerou plano, cadastro/commit inicial e fechamento/envio da TASK-BG-100. Execucao autorizada; fechamento desta nova tarefa nao autorizado.

<!-- mentor:plano:inicio -->
## Próxima onda detalhada — continuidade nos cruzamentos

Solicitação atual: após validar a TASK-BG-100 (zoom e arraste direito), o mantenedor pediu seguir para a próxima. Próxima proposta: fatia 4, continuidade do traçado nos cruzamentos. A TASK-BG-100 está validada no worktree e ainda não foi fechada/integrada; este plano não autoriza seu fechamento nem a execução da nova fatia. Cadastro da próxima tarefa e commit de reserva do ID aguardam aprovação. Não atribuir ID manualmente.

### Problema, descoberta e alternativas

Nome canônico: rastreamento de posição e intenção de movimento sobre grafo dirigido (graph-constrained cursor), com transições e retração. Melhorar continuidade permitida; preservar validade viária antes de medir fluidez.

Inspeção de `gestureRail.ts`: a retração é avaliada antes da seleção da próxima aresta, com projeção no segmento anterior e tolerância lateral, sem exigir explicitamente que a posição esteja mais próxima dele que da aresta ativa. Também há caminhos diferentes para aproximação lateral e para fim de aresta, limites geométricos fixos e teto de saltos por atualização. Isso fornece hipóteses para reproduzir recuo indevido ou avanço perdido; não demonstra qual explica o relato humano. O overlay atualizado na TASK-BG-100 já mantém o ref do trilho no auto-pan; avaliar a versão integrada antes de atribuir novamente o defeito a refs antigas.

Alternativas profissionais: (1) ajustar indiscriminadamente tolerâncias amplia área de captura e pode aceitar rua paralela ou conversão indevida; rejeitado sem reprodução. (2) usar um roteador global entre posições do ponteiro escolheria ruas por cálculo, contrariando o controle explícito do desenho e acrescentando complexidade; rejeitado. (3) reproduzir uma transição válida bloqueada, corrigir a arbitragem local de progressão/retração e comparar no mesmo grafo; recomendado. Reutilizar motor e índices existentes, sem biblioteca ou infraestrutura nova. Não alterar A*, ranking ou solvers.

### Arquivos previstos e execução

1. `src/__tests__/utils/routing/gestureRail.test.ts`: primeiro construir uma regressão determinística para cruzamento em cruz e em T; comparar percurso pretendido com resultado, posições amostradas densamente e esparsamente, curva, nós curtos consecutivos, tentativa de retorno e via paralela próxima. Usar grafos sintéticos pequenos no arquivo existente. Registrar o vermelho funcional antes da correção; não confundir falha de harness com defeito do motor.
2. `src/utils/routing/gestureRail.ts`: corrigir somente o mecanismo que a reprodução provar (seleção de saída, avanço ou retração); preservar direção das arestas, restrições, origem parcial e teto de trabalho por evento. Não escolher valores de tolerância antecipadamente. Se a reprodução não apontar causa, registrar o diagnóstico e reapresentar a decisão em vez de alterar heurísticas por tentativa.
3. `src/__tests__/utils/routing/gestureCapture.test.ts`: verificar captura única durante progressão/retração/retomada em esquina, sem mudar contrato de agrupamento ou numeração. Reaproveitar casos existentes antes de acrescentar casos equivalentes.
4. `src/components/map/GestureRouteOverlay.tsx`: somente a integração de eventos que a investigação demonstrar necessária; manter zoom, pinça, direito, cancelamento e checkpoint da TASK-BG-100. Não abrir escopo para redesign, persistência ou remoção do botão Aplicar do trilho.
5. `src/__tests__/components/map/GestureRouteOverlay.test.tsx`: se houver alteração de integração, testar continuidade de um único arraste através da esquina e auto-pan, sem reiniciar ponteiro, preservando os casos de navegação existentes.

`gestureCapture.ts` é dependência a inspecionar, não alteração aprovada antecipadamente. Necessidade de novo contrato, mudança em persistência, arquivo adicional ou nova decisão de produto exige apresentar a diferença antes de ampliar.

### Critérios e prova

- Seguir reto e virar para ambos os lados permitidos atravessa o cruzamento em um gesto contínuo; sequência de arestas corresponde à rua pretendida.
- Movimentos esparsos e nós curtos consecutivos não prendem o cursor nem produzem salto para rua paralela; toda transição existe e é permitida no grafo.
- Retrair exige intenção de voltar ao caminho anterior; uma curva válida não desfaz inadvertidamente a esquina. Retração real continua funcional.
- Contramão, conversão proibida e acesso fechado continuam bloqueados, com os estados de feedback existentes. Casos negativos devem falhar se a restrição for removida.
- Retrair/retomar não duplica captura. Zoom, pinça e direito não avançam o trilho ou alteram percurso confirmado.

Comparar implementação anterior e candidata com as mesmas fixtures, parâmetros e posições. O oráculo é o caminho explícito esperado no grafo pequeno e a validade de suas transições, sem copiar o score do motor. Aferir duração de processamento por atualização nas mesmas condições, informando tamanho das fixtures, quantidade de eventos e limite da amostra; não anunciar 60fps nem ganho de desempenho sem medição discriminatória. Prova de integração em navegador local sem tiles externos quando a camada de eventos mudar; emulação não certifica aparelho físico. Gates pelo Mentor e revisão leve antes da entrega. Roteiro humano deverá incluir comando exato com --prefix para o worktree efetivamente criado.

### Reuso, decisões, cobertura e proporcionalidade

Reuso: `stepRailCursor`, `evaluateIntersectionCandidates`, `selectBestCandidate`, `createRailGraphIndex`, `captureGroupsAlongRail`, grafos e testes existentes, overlay e prova de entrada da TASK-BG-100. Sem componente, módulo, dependência ou serviço novo. ADR-012: uma correção coesa, até cinco arquivos mantidos; ADR-013: fixtures e navegador locais sem rede externa. Padrões TypeScript, React, Leaflet e Vitest do projeto. Skills: planejamento e consistencia-do-projeto para o plano; roteirizacao-geoespacial e avaliacao-algoritmos-de-rota para domínio/comparação; test-design para reprodução e ui-design se tocar integração. Cobertura disponível suficiente, sem skill nova ou delegação.

Proporcionalidade: pediram prosseguir na fluidez do traçado; proponho uma correção localizada orientada por reprodução, com no máximo cinco arquivos existentes e sem redesenhar o motor, pois as hipóteses estão na arbitragem de transições e entrada. Esta anotação usa o épico existente; tarefa nova só após aprovação. Não incluir retirada de sequência, limpeza residual, histórico ou aplicação automática do trilho: a parte ainda pendente da fatia 2 continua em onda própria.

Avaliação do planejamento M/Alta: incerteza alta (causa ainda não reproduzida), raciocínio alto (progressão/retração e restrições), acoplamento moderado (motor e entrada), validação alta. Execução prevista M/Alta, mesmas dimensões, perfil avançado e effort alto recomendados; sem troca automática de modelo. Risco principal: tornar o cursor aparentemente mais fluido aceitando movimento inválido. Mitigação: casos positivos e negativos no mesmo grafo e comparação anterior/candidata.

Varredura obrigatória desta inspeção: o relato de travamento ainda requer reprodução, sem afirmar causa; nenhuma nova exposição pessoal, vulnerabilidade, performance degradada ou gate vazio demonstrado. Inventário conhecido de dependências permanece registrado nas tarefas anteriores, sem atualização nesta fatia. Gates desta próxima fatia NÃO EXECUTADOS.

### Sequência proposta para aprovação

Com autorização explícita, cadastrar a próxima tarefa e commitar seu registro junto desta atualização do plano, mantendo a main limpa para integração. Fechar a TASK-BG-100 pelo fluxo único do Mentor, integrar e enviar; então criar o worktree da próxima tarefa a partir da main integrada e executar este plano aprovado no Portão 1. Isso evita começar outra alteração no overlay sobre uma base que ainda não contém a navegação validada. Sem essa autorização, conservar a TASK-BG-100 e seus arquivos intactos e deixar este plano pronto para revisão.

<!-- mentor:plano:fim -->

## Desfecho e Validação Real

Entrega implementada em `codex/bg-101`, aberta para teste do mantenedor. Nao houve validacao humana desta correcao nem autorizacao de fechamento/commit/envio da TASK-BG-101. A tarefa anterior TASK-BG-100 foi concluida, integrada e enviada em 5a970aa antes de iniciar este worktree.

### Reproducao e comportamento observado

Grafo sintetico: A→B leste, B→C norte, segmentos de aproximadamente 111 m; partida no meio de A→B. Ponteiro aproximadamente 6,7 m a oeste da rua de saida, com amostras crescentes ao norte. Antes, a primeira amostra entrou em B→C; a segunda retornou a A→B, a terceira avancou e a quarta retraiu; em seguida apareceu BLOCKED_CURB. A captura do grupo desaparecia com esse recuo. Esse resultado reproduz uma causa concreta do relato, sem afirmar que todos os cruzamentos reais possuem a mesma geometria.

A condicao de retracao agora exige que a projecao no segmento anterior esteja mais proxima do ponteiro do que a projecao na aresta ativa. Ambas as projecoes ja existiam no calculo; nenhuma tolerancia, score, restricao, indice, API ou estado foi adicionado. Empate preserva a aresta ativa. Assim o movimento continua na saida permitida; voltar efetivamente ao segmento anterior ainda retrai.

Tres arquivos alterados: motor e dois testes. Overlay e captura de producao nao precisaram mudar, pois a reproducao isolou a causa no motor. Navegacao, zoom, checkpoint e persistencia da TASK-BG-100 continuam os mesmos, com suas regressoes incluidas na suite global. Sem nova prova de browser nesta fatia, conforme o plano que a condicionava a alteracao de integracao.

### Testes e armadilhas

Regressoes nascem antes do produto; gate vermelho registrado pelo Mentor. A primeira rodada focal tinha 9 falhas: quatro curvas, amostragem densa, captura e tres assercoes excessivas de feedback negativo. Os casos negativos inicialmente exigiam o mesmo aviso em todas as amostras; o motor existente tambem permite RETRACTING dentro da propria rua de aproximacao apos limitar um movimento proibido ao cruzamento. O contrato correto verificado e: primeira tentativa emite bloqueio e nenhuma amostra pode entrar/commitar a aresta proibida. Ajustou-se essa expectativa, sem alterar a logica viaria para forcar verde. As seis falhas de continuidade/captura restantes sao cobertas pela correcao de proximidade. Resultado focal final: 33 testes aprovados nos dois arquivos.

Cobertos: cruzamento T e cruz, curvas nas duas direcoes, amostragem densa e esparsa, via paralela desconectada mais proxima do ponteiro sem salto, nos curtos consecutivos dentro do teto de saltos, origem parcial e distancia inicial preservadas, retracao intencional, contramao, conversao proibida, acesso fechado e captura unica antes/depois de descaptura/recaptura.

### Medicao proporcional

Comando `node_modules/.bin/tsx --tsconfig tsconfig.app.json /tmp/bg101-measure.ts <raiz-da-versao>` executado na main anterior e no worktree candidato. Mesmos 3 nos, 2 arestas, 6 posicoes por gesto, 200 gestos de aquecimento e 10000 gestos medidos (60000 eventos). Saidas locais `/tmp/bg101-before.json` e `/tmp/bg101-after.json`:

```json
{
  "antes": {
    "nodes": 3,
    "edges": 2,
    "runs": 10000,
    "events": 60000,
    "medianMs": 0.0010000000000047748,
    "p95Ms": 0.002216999999973268,
    "blocked": 20000,
    "retracted": 20000
  },
  "depois": {
    "nodes": 3,
    "edges": 2,
    "runs": 10000,
    "events": 60000,
    "medianMs": 0.0007250000000169621,
    "p95Ms": 0.0012739999999951124,
    "blocked": 0,
    "retracted": 0
  }
}
```

A referencia teve 20000 eventos de retracao indevida e 20000 bloqueios; a candidata teve zero nesse gesto de avanco permitido. Duracoes sao uma microamostra Node com grafo minimo, sujeita a ruido/JIT/carga; nao representam FPS, celular, malha real ou ganho geral de desempenho. A mudanca acrescenta apenas uma comparacao entre distancias ja calculadas.

### Gates e revisao

- testes: APROVADO; `npm run test`; `docs-mentor/.evidencias/logs/TASK-BG-101-testes-1793497175992.log`.
- tipos: APROVADO; `npm run typecheck`; `docs-mentor/.evidencias/logs/TASK-BG-101-tipos-1793497093595.log`.
- lint: APROVADO; `npm run lint`; `docs-mentor/.evidencias/logs/TASK-BG-101-lint-1793497122850.log`.
- build: APROVADO; `npm run build`; `docs-mentor/.evidencias/logs/TASK-BG-101-build-1793497195309.log`.

Revisao leve registrada: tres arquivos, zero achados; nao e revisao independente. `git diff --check` limpo. Varredura obrigatoria: requisito contradito corrigido; mesmo inventario conhecido de 34 vulnerabilidades mantido fora do escopo, sem dependencias alteradas. Sem nova exposicao pessoal, gargalo demonstrado ou gate vazio nesta inspecao. Nenhuma tarefa adicional criada.

### Roteiro consultivo de teste

```bash
npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-101 run dev -- --host 0.0.0.0 --port 5180
```

No Meu roteiro por gestos, definir partida e tracar continuamente por um cruzamento, seguindo reto e virando nas direcoes permitidas sem soltar. Repetir com o ponteiro ligeiramente fora do eixo da rua e com movimento mais rapido. Conferir se os grupos capturados continuam numerados enquanto se avanca; voltar pela propria linha e avancar novamente sem duplicar grupo. Tentar uma direcao proibida e conferir bloqueio. Repetir roda/pinca/direito, verificando que navegam sem avancar trajeto confirmado. Validacao de malha real e aparelho fisico ainda depende do mantenedor; nao foi atribuida a ele nesta sessao.

```json mentor:memoria
{
  "resultado": "Entrada magnetica por corredor viario curto implementada apos aprovacao. Recuperacao calçada→cruzamento→rua valida funciona no mesmo gesto nas provas focais/Chromium. Gates finais aprovados, 140 testes focais e 81 cenarios browser. Aguarda nova validacao humana, sem fechamento/commit/push.",
  "aprendizados": [
    "A aparente trava nao era latch do status: a selecao de uma unica aresta podia repetir uma calcada alinhada e ignorar a rua apos conector curto.",
    "Separar primeiro microsegmento e intencao da rua final permite projetar/corrigir sobre arestas permitidas sem exigir recuo ou acerto do conector.",
    "Recuperacao precisa ser testada depois de provocar bloqueio no mesmo gesto, com candidatas invalidas concorrentes.",
    "Visao local precisa verificar cada transicao, evitar ciclos e nao extrapolar beco curto como se houvesse rua adiante."
  ],
  "limites_conhecidos": [
    "Grafo/eventos exatos dos prints nao instrumentados; novo teste humano pendente. Persistencia do caso real exige trace correspondente antes de outra correcao generica.",
    "Expansao limitada a zona da esquina e orcamento de saltos existentes; sem busca global, schema ou novo estado publico.",
    "Aplicacao da aresta ativa parcial e comportamento preexistente fora do escopo, registrado para fatia de aplicacao/checkpoints."
  ]
}
```

Suite global final: Test Files  199 passed (199); Tests  2389 passed (2389). Validacao humana e fechamento da TASK-BG-101 continuam pendentes.

### Evidência visual enviada pelo mantenedor após a entrega

Anexo local `2026-10-31 22-43-49.mp4`, duração 82 s, 1280×720; amostrado no Chromium local por seek e screenshots, sem envio a serviço externo. O ambiente não tinha ffprobe/ffmpeg; usou-se o Chrome e Puppeteer existentes, com quadros temporários em /tmp. O vídeo mostra o app em localhost:5180, mas não identifica o commit executado.

Observações visuais: há avanço contínuo e várias mudanças de direção ao longo da gravação. Aproximadamente aos 27–29 s aparece “Fora da via / calçada” na região da Avenida Vieira Souto; na sequência, por volta dos 35 s, aparecem avisos de fora da via e acesso fechado a veículos. No trecho final, por volta de 75–81 s, reaparece “Fora da via / calçada” próximo a uma esquina na região da Rua Redentor. Os instantes foram conferidos em quadros amostrados; não equivalem a eventos instrumentados do cursor.

A gravação isolada não demonstra se o ponteiro pediu movimento fora da via, se uma restrição da malha é válida ou se houve bloqueio indevido. Não contém os nós/arestas e entradas geográficas para atribuir causa. Foi solicitada indicação do comportamento que o mantenedor deseja destacar: travamento remanescente, avisos incorretos ou confirmação de funcionamento. Não interpretar o simples envio do anexo como aprovação ou reprovação formal; validação humana segue pendente. Nenhuma mudança de código ou de plano decorrente desta análise visual.

### Retorno humano: problema persiste

O mantenedor esclareceu que o video destaca que o tracado ainda prende nas esquinas. A validacao desta entrega nao foi aprovada; a tarefa permanece aberta. O primeiro patch resolve uma oscilacao sintetica, mas foi insuficiente para o comportamento observado pelo usuario.

Diagnostico adicional, sem mudar produto: no mesmo grafo A→B→C, uma unica amostra na rua de saida (lat 0.0006, lng 0.00094) retorna BLOCKED_CURB; ao mudar somente lng para 0.001, retorna ADVANCING. A aproximacao lateral exige distToNode ≤55 m, enquanto a projecao no fim exato da aresta entra em outro ramo. Os testes de amostragem esparsa anteriores comecavam com um ponto a 11 m da esquina e por isso nao cobriam essa entrada direta. Esta e uma lacuna reproduzida; nao foi demonstrado que explica todos os pontos do video.

### Complemento tecnico dentro do plano aprovado

Amostragem esparsa precisa incluir um unico evento que ja alcanca a rua de saida, nao apenas uma sequencia esparsa apos reconhecer a esquina. Adicionar regressao antes de corrigir o ramo lateral: considerar apenas candidatos ligados ao proximo no, com progresso positivo e projecao dentro da guia existente, mais proxima que a aresta ativa. Essa evidencia geometrica permite reconhecer que o ponteiro alcancou a saida mesmo quando a distancia ao no ultrapassa 55 m. Nao ampliar a guia, nao buscar globalmente ruas e nao aceitar saidas proibidas. O limite redundante de 65 m do mesmo ramo deve ser retirado/substituido junto com a condicao para nao manter codigo sem efeito. Mesmos arquivos e contratos do plano; sem nova dependencia ou comportamento de persistencia. A alteracao cobre uma lacuna demonstrada, sem declarar resolvidos todos os pontos do video.

## Replanejamento proposto após duas correções locais insuficientes

### Evidência adicional e estado real

A segunda correção foi orientada pelo vermelho do Mentor e comprovada no Chromium real: mesmo overlay/Leaflet, um pointermove da partida para uma posição já na saída, sem amostra intermediária na esquina. Antes havia BLOCKED_CURB e caminho vazio, inclusive na saída permitida. Depois, o caso permitido avança e os casos de conversão proibida, contramão, acesso fechado e saída desconectada continuam bloqueados com caminho vazio. Os 39 testes focais passam. Harness temporário removido da árvore e servidor temporário 5181 encerrado; o servidor do operador 5180 não foi alterado. Arquivos exploratórios e logs permanecem apenas em /tmp.

Uma matriz adicional foi executada antes de pedir outro teste humano: comprimentos de aproximação 10/20/50/100/200 m × desvios laterais de 1/3/6 m, com ponteiro 10 m adiante na saída. Três das quinze combinações ainda ficam em A→B: (10 m,3 m), (10 m,6 m), (20 m,6 m). O estado é ADVANCING, mas a aresta continua sendo a rua anterior. A condição proporcional proj.t ≥0.85 impede reconhecer a saída nos trechos curtos, mesmo quando o ponteiro está mais próximo dela. Script `/tmp/bg101-corner-matrix.ts`, saída `/tmp/bg101-matrix-after.json`. Esse dado refuta a suficiência do candidato; não é entrega validada.

As tentativas locais corrigiram retração e amostragem esparsa isoladamente, mas não o conjunto. Aplica-se núcleo §8: “Duas tentativas sem sucesso no mesmo problema”. Interromper novas alterações de produção e apresentar alternativas. Nada foi fechado, commitado ou enviado na TASK-BG-101. Tipos/lint/build anteriores e 2389 testes referem-se à árvore anterior; não são gates aprovados do candidato atual. O último gate de testes foi vermelho antes da segunda correção; depois houve somente prova focal e navegador, insuficientes para gate global.

### Alternativas e recomendação

1. Continuar alterando percentuais e raios de cada ramo. Vantagem: patch curto; desvantagem: os ramos de aproximação, saída da guia e fim de aresta continuariam discordando, com risco de novos bloqueios ou captura da rua errada. Não recomendado.
2. Unificar o reconhecimento e a aplicação de transição local em `stepRailCursor`, com geometria e guia existente, preservando elegibilidade viária e limite de saltos. Recomendado. Nome canônico: map matching local sobre grafo dirigido, com máquina de estados explícita para avançar/retrair/bloquear. Não introduzir roteador global, biblioteca ou persistência.

### Plano técnico proposto, arquivo por arquivo

- `src/__tests__/utils/routing/gestureRail.test.ts`: converter a matriz em testes discriminatórios, incluindo espelhos esquerda/direita e uma única amostra que ultrapassa a esquina; testar também aproximação curta, início parcial perto da esquina, retração real, saída desconectada, via paralela ligada apenas por um retorno distante, restrições e teto de saltos. Registrar vermelho antes do novo motor. Comparar sequência e aresta ativa, não apenas status ADVANCING.
- `src/utils/routing/gestureRail.ts`: centralizar escolha e aplicação da saída conectada, reduzindo os três blocos duplicados de transição e respectivos limiares conflitantes. Manter avaliação de restrições existente. Usar proximidade da projeção na rua ativa e na candidata, progresso positivo na candidata e proximidade da projeção ao próximo nó com a própria guia magnética atual. A última condição precisa impedir pular para uma rua paralela conectada só num retorno distante; apenas ser vizinha do nó e mais próxima do ponteiro não basta. Retirar os gates percentuais/radiais substituídos, sem simplesmente aumentar números. Preservar ponto inicial parcial, identidade/wayId, distâncias físicas, limite de saltos, retração legítima e feedback de bloqueio. Função auxiliar privada no mesmo arquivo apenas se reduzir duplicação real; sem tipo público ou módulo novo. Critérios geométricos propostos devem ser demonstrados pelos testes antes de adotados como solução.
- `src/__tests__/utils/routing/gestureCapture.test.ts`: provar captura única, descaptura e recaptura para uma esquina curta e para o evento esparso, usando o motor real e identidades existentes; nenhuma mudança no motor de captura é prevista.
- Overlay e testes de UI já constam como candidatos no plano anterior, mas não têm mudança de produção prevista nesta revisão: a prova em navegador usará o overlay real e harness local temporário. Se aparecer defeito de integração, apresentar a evidência antes de ampliar novamente a correção.

### Critérios, verificação e limites

A matriz não pode deixar o cursor na aproximação quando a saída conectada permitida é inequívoca e está dentro da guia; saídas proibidas ou desconectadas nunca podem entrar no caminho. Aproximação de um retorno distante não pode capturar uma paralela. Passos densos e esparsos precisam concordar no percurso válido; retração intencional e ponto inicial parcial permanecem corretos; captura não duplica.

Repetir os cenários positivos e negativos no navegador real, com arraste contínuo e uma única amostra que ultrapassa o cruzamento. Comparar versões nas mesmas fixtures, medir processamento sem afirmar FPS ou equivalência à malha real. Rodar os gates oficiais e revisão leve depois de remover harness temporário. Só então apresentar novo roteiro com comando --prefix do mesmo worktree e pedir validação no trecho do vídeo. A origem exata de cada bloqueio do vídeo continua não comprovada sem rastreamento da malha daquele estado.

### Impacto, competências e proporcionalidade

Mesmo escopo de produto: fluidez de cruzamentos na TASK-BG-101. Diferença material de abordagem: revisão da regra de transição, em vez de acumular correções pontuais. Sem dependência, serviço, schema ou infraestrutura nova. Proporcionalidade: pediram corrigir um gesto que continua travando; propor três arquivos existentes e uma regra geométrica comum é proporcional porque a matriz demonstrou que os limiares atuais dependem do tamanho das arestas. Não criar outra tarefa ou skill.

Reuso: projeções existentes, índice de entradas/saídas, seleção/elegibilidade de candidatos, cálculo de distâncias, testes do motor/captura e Leaflet/overlay. ADR-012: unidade coesa, M; ADR-013: fixtures locais e browser sem rede externa. Skills planejamento, consistencia-do-projeto, roteirizacao-geoespacial, avaliacao-algoritmos-de-rota, spike-e-investigacao e test-design; ui-design só para a prova da integração existente. Padrões TypeScript, Vitest, React e Leaflet disponíveis.

Planejamento M/Alta: incerteza alta no caso real, raciocínio alto pela transição e invariantes, acoplamento moderado e validação alta. Execução M/Alta nos mesmos eixos, perfil avançado e effort alto recomendados, sem delegação. Riscos: salto para paralela em retorno distante, aceitar movimento proibido, retirar além do início ou mudar captura/numeração; todos exigem caso negativo específico. Nenhuma conclusão de sucesso antes desses testes e da nova validação humana.

Aguardando aprovação explícita dessa revisão da abordagem. A correção do evento esparso permanece no worktree como candidata parcial, sem commit; não descartá-la nem apresentá-la como entrega concluída. Varredura obrigatória: requisito de fluidez segue contradito nos casos registrados; sem novo problema de segurança, dado pessoal, gate vazio ou desempenho demonstrado. Inventário de dependências preexistente permanece sem mudanças.

### Aprovacao do replanejamento

Mantenedor respondeu “sim” a revisao apresentada. Execucao da unificacao local autorizada na mesma TASK-BG-101; fechamento/commit/push seguem sem autorizacao. A matriz sera testada nos dois sentidos e serao preservados os casos de tolerancia de esquina ja existentes (incluindo a margem lateral de cornering existente), sem ampliar numeros.

### Descoberta de estabilidade durante a revisao da unificacao

A matriz, 111 testes focais e 42 cenarios Chromium passaram. Uma borda adicional da revisao mostrou que repetir a mesma posicao na margem lateral de cornering ja existente, com latitude do Rio e guia 25/35 m, ainda alternava ADVANCING/RETRACTING ao norte e podia retornar BLOCKED_CURB ao sul. Entrar pela margem de esquina e depois exigir a guia estrita para permanecer nela era incoerente; a retracao tambem aceitava a projecao anterior fora da guia normal sem movimento de retorno. Acrescentar regressao antes de ajustar essa coerencia interna: manter a margem existente enquanto a projecao permanecer no trecho inicial da saida, e exigir proximidade da guia anterior ou reducao real de progresso para retrair pela margem ampliada. Reusar os mesmos limites (guia, margem 1.5 e tolerancia de progresso 0.01), sem parametro ou contrato novo. Retorno intencional e controle de paralela continuam obrigatorios. Gates executados antes dessa descoberta nao aprovam a proxima arvore alterada.

## Desfecho e Validação Real — versão unificada final

O mantenedor aprovou a revisao de abordagem com “sim”. O produto segue aberto em `codex/bg-101`, sem commit ou push desta tarefa. A reproducao humana anterior foi insuficiente para aceitar os primeiros candidatos; nao foi convertida em aprovacao. A presente versao requer nova validacao no trecho do video.

### Resultado observado e implementacao

`stepRailCursor` usa agora uma unica decisao/aplicacao de saida. Proximidade da projecao ao proximo no e a guia ja existente substituem os gates de 35/85% e raios separados 45/55/65 m. O motor consulta apenas vizinhos do no: direcao, conversao e acesso continuam definidos pelo grafo. Nao houve dependencia, modulo, schema, flag persistida ou contrato publico novo.

A margem lateral de cornering 1.5 ja existia e foi reaproveitada, sem ampliar seu valor. Ao adquirir uma saida, a margem e mantida somente no trecho inicial dessa rua; o meio da rua conserva a guia normal, protegido por teste negativo. Retracao para a aresta anterior exige proximidade da guia normal anterior ou queda real de progresso pela tolerancia 0.01 existente. Isso evita inferir retorno apenas por diferencas minimas entre projecoes enquanto o ponteiro permanece na margem. Retornar efetivamente pela rua anterior segue funcionando. O inicio parcial limita a retracao ao ponto inicial; uma tolerancia numerica de 1e-6 m verifica somente se essa ancora pertence a aresta, sem funcionar como raio de snapping.

Uma amostra alem do fim da saida usa a distancia lateral ao raio adiante dessa aresta, permitindo continuar em arestas conectadas dentro do teto de saltos. Nao ha busca global de rua proxima. O caso de retorno distante exige aproximacao local ao no e nao aceita saltar para a rua paralela. Blocos duplicados de transicao e condicoes substituidas foram removidos.

### Evidencias finais

- Testes focais: 117 aprovados em motor, captura e overlay. Matriz com comprimentos 10/20/50/100/200 m, desvios 1/3/6 m, ambos os sentidos e progresso em varias amostras. Conferem aresta ativa e percurso, alem do status.
- Casos de borda: amostra unica que ultrapassa a esquina, sequencia densa, nos curtos, inicio parcial junto ao cruzamento, retracao e recaptura, restricoes negativas, retorno distante, limite de saltos e permanencia na margem com latitude do Rio e guias 25/35 m. Grupo permanece com a mesma identidade e ordem, sem duplicacao.
- Chromium: 44 cenarios aprovados com overlay e Leaflet reais, sem tiles/rede externa. Incluem a matriz inteira, amostragem unica e varios movimentos com botao pressionado, restricoes, saida desconectada, inicio parcial e retorno distante. Dois cenarios mantem/repetem a mesma posicao na margem, verificando entrega dos pointermove e permanencia de caminho/captura sem aviso de bloqueio. Saida em `/tmp/bg101-held-browser.log`, runner `/tmp/bg101-unified-browser.mjs`.
- Harness temporario retirado da arvore; servidor proprio 5181 encerrado. O servidor do operador 5180 foi preservado e seu cwd foi conferido como o worktree desta tarefa. Sem alteracao de dados do usuario ou de seu servidor principal.

### Medicao e limites

Mesma fixture de 3 nos e 2 arestas, 10000 gestos medidos apos 200 de aquecimento, total 60000 eventos. Fonte anterior na main e candidata neste worktree, usando `/tmp/bg101-measure.ts`:

```json
{
  "antes": {
    "nodes": 3,
    "edges": 2,
    "runs": 10000,
    "events": 60000,
    "medianMs": 0.0008239999999943848,
    "p95Ms": 0.0018550000000061573,
    "blocked": 20000,
    "retracted": 20000
  },
  "depois": {
    "nodes": 3,
    "edges": 2,
    "runs": 10000,
    "events": 60000,
    "medianMs": 0.0012260000000026139,
    "p95Ms": 0.0022649999999941883,
    "blocked": 0,
    "retracted": 0
  }
}
```

A referencia alternava retracoes e bloqueios no gesto valido; a versao final nao apresentou esses estados nessa fixture. A mediana/p95 aumentaram ligeiramente em valores absolutos submilissegundo porque a versao correta percorre a saida em vez de retornar cedo nos estados incorretos. Esses tempos sao microamostra Node com grafo minimo e ruido de JIT/carga; nao comprovam FPS, celular, malha real ou desempenho de A*. Nao foi introduzida instrumentacao de alta frequencia no produto.

### Gates e revisao

- testes: APROVADO; `npm run test`; `docs-mentor/.evidencias/logs/TASK-BG-101-testes-1793501185724.log`.
- tipos: APROVADO; `npm run typecheck`; `docs-mentor/.evidencias/logs/TASK-BG-101-tipos-1793501095967.log`.
- lint: APROVADO; `npm run lint`; `docs-mentor/.evidencias/logs/TASK-BG-101-lint-1793501130208.log`.
- build: APROVADO; `npm run build`; `docs-mentor/.evidencias/logs/TASK-BG-101-build-1793501205740.log`.

Test Files  199 passed (199); Tests  2440 passed (2440). Revisao leve final registrada em tres arquivos, sem achados; nao e REV independente. `git diff --check` limpo. Estes resultados substituem as evidencias anteriores para esta arvore de codigo.

Varredura obrigatoria: defeitos de transicao e estabilidade corrigidos no candidato e cobertos; nenhuma nova exposicao pessoal, dependencia vulneravel introduzida, gargalo com impacto demonstrado ou gate vazio. O inventario preexistente de vulnerabilidades segue registrado. A prova tambem revelou um comportamento preexistente fora da correcao: Aplicar recebe apenas committedPath e pode capturar grupo na aresta ativa parcial sem incluir essa parcial no caminho aplicado. Foi registrado para a fatia de aplicacao/checkpoints do epico, sem expandir esta tarefa nem abrir outra automaticamente.

### Nova validacao consultiva

A versao atual esta servida em `http://localhost:5180` pelo worktree correto. Recarregar a pagina e repetir os mesmos cruzamentos do video, seguindo reto, virando sem soltar, mantendo o ponteiro por um instante na esquina e voltando pela propria linha. Conferir se o grupo permanece capturado e se a direcao proibida continua bloqueada. Zoom, pinca e direito continuam cobertos pelas regressoes do overlay.

Se precisar iniciar o servidor novamente:

```bash
npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-101 run dev -- --host 0.0.0.0 --port 5180 --strictPort
```

A malha e a sequencia exata de eventos do video nao foram instrumentadas; as provas geometricas nao equivalem a confirmar cada esquina real. A tarefa permanece aberta, aguardando retorno humano. Nada de produto foi commitado, integrado ou enviado na TASK-BG-101.

## Novo retorno humano — recuperação e assistência à entrada da rua

O mantenedor descreveu uma sequência específica: provocar o vetor/aviso vermelho apontando para calçada, voltar ao cruzamento e tentar uma rua permitida; o cursor só volta a atravessar depois de retroceder o traçado e manobrar antes da esquina. Pediu recuperação imediata e uma assistência que reconheça a direção desejada e atraia para a entrada da rua. Os anexos mostram o estado visual e a intenção descrita, não os IDs/flags da malha. Não registrar validação desta versão.

### Diagnóstico demonstrado

O código de stepRailCursor não consulta status ou blockedAttemptVector da entrada para decidir o passo seguinte. Portanto, não existe literalmente um latch de bloqueio vermelho nesse motor. A investigação encontrou um mecanismo que reproduz o efeito de trava sem esse latch.

Fixture local: A→B é a aproximação; a rua permitida exige um conector B→C de 1–5 m e então segue por C→D; B também possui um ramo B→F marcado footway/noMotorVehicle. Com ponteiro em D, a direção direta de B→F é mais alinhada que a do conector B→C, e a seleção pontual escolhe a calçada proibida. O futuro trecho C→D permitido não participa da decisão.

Saída de `/tmp/bg101-recovery-repro.ts` (fixture com conector de 5 m), sem mudar produto:

```text
calçada: BLOCKED_CURB, aresta A→B
voltar ao cruzamento: IDLE, aresta A→B
apontar rua permitida: BLOCKED_NO_MOTOR_VEHICLE, aresta A→B
continuar na rua permitida: BLOCKED_NO_MOTOR_VEHICLE, aresta A→B
recuar: RETRACTING, aresta A→B
manobrar pelo pequeno conector: IDLE, aresta B→C
apontar novamente a rua permitida: ADVANCING, aresta C→D
```

A candidata proibida tem dot aproximadamente 0.970, enquanto o conector permitido tem aproximadamente 0.243. O caso com conector de 1 m expõe também o efeito de interpretar só a orientação do microsegmento, em vez da rua que ele conecta. Isso é reprodução sintética compatível com a sequência humana; não atribuir a causa exata aos nós das imagens sem o grafo correspondente.

### Hipótese humana avaliada e alternativas

Objetivo aceito para o plano: o aviso indica uma tentativa inválida, não uma punição que impede seguir por outra rua válida. O cursor deve ajudar a entrar na rua pretendida e manter toda geometria sobre trechos admissíveis.

1. Limpar apenas a mensagem/estado vermelho: insuficiente, pois a mensagem já pode sumir ao voltar ao nó e a seleção errada aparece novamente no movimento válido.
2. Remover todos os testes geométricos ou escolher só a primeira saída permitida: pode trocar a rua desejada ou saltar entre ruas. Também não resolve a direção do conector curto; rejeitado como solução geral.
3. Reconhecimento magnético de entrada por corredor viário admissível e curto: recomendado. Interpretar a direção da rua conectada, atravessando apenas os pequenos conectores válidos do cruzamento, em vez de deixar um ramo de calçada dominar a escolha pontual. Não trocar por busca global de menor caminho.

Um protótipo descartável em `/tmp/bg101-entry-prototype.ts` percorreu dois estados locais e reconheceu B→C→D como entrada válida; ao adicionar conversão proibida em C ou inverter a aresta C→D, não encontrou esse corredor admissível. O protótipo não foi copiado para produção e não prova o comportamento completo da interface.

## Plano proposto — entrada magnética e recuperação sem recuo obrigatório

### Arquivos e engenharia

- `src/__tests__/utils/routing/gestureRail.test.ts`: antes do produto, criar regressões para a sequência calçada→cruzamento→rua válida sem recuar nem soltar; apontar primeiro uma contramão/ramo proibido e depois outra direção válida; manter o ponteiro na entrada e dentro da rua sem reincidir no bloqueio. Cobrir conectores de 1/5/10 m, espelhos e rotações, segmentos curtos/longos, alternativa de calçada mais alinhada, conector ou conversão intermediária proibidos, retorno distante e orçamento de saltos. Conferir caminho/aresta ativa e geometria, além do aviso. Preservar a matriz anterior.
- `src/utils/routing/gestureRail.ts`: integrar à transição única uma seleção privada de entrada admissível com visão à frente restrita à zona do cruzamento. Reutilizar o índice e a avaliação de elegibilidade em cada transição. Seguir somente conectores curtos alcançáveis, dentro da guia existente e do orçamento de saltos; visitar estados locais de entrada/saída sem ciclos ou varredura global da malha. Classificar a intenção pela rua alcançada e sua projeção, mantendo separados o primeiro microsegmento a percorrer e a direção final pretendida. Aplicar os microsegmentos conectados na ordem, usando o mesmo motor e os mesmos limites; jamais ligar por linha reta um ponto fora da malha. Reavaliar esse conjunto a cada movimento, inclusive depois de bloqueio: uma direção admissível reconhecida remove aviso/vetor e avança no mesmo gesto, sem exigir retração prévia. O ramo inválido permanece inválido e não pode ser incluído no traçado. Nenhuma nova trava persistida, nenhum schema/estado público novo. Remover a seleção pontual que for substituída, sem manter dois algoritmos concorrentes ou código morto.
- `src/__tests__/utils/routing/gestureCapture.test.ts`: usar o motor real em calçada→recuperação→entrada curta→avanço, garantindo captura única, identidade/ordem estáveis e nenhuma captura em trecho proibido. Testar que recuperar uma direção válida não desfaz grupos nem exige limpar o roteiro.
- Overlay/UI de produção não têm mudança prevista. Repetir com o overlay real no Chromium usando harness temporário que entrega a sequência de ponteiros, conferindo aviso, caminho aplicado e capturas. Se a reprodução apontar defeito específico da integração ou exigir arquivo/contrato adicional, apresentar antes de ampliar.

### Critérios de aceite

1. No mesmo gesto, depois de tocar fora da via e voltar ao cruzamento, apontar para a rua permitida faz avançar e remove aviso/vetor inválidos; não precisa recuar o percurso, soltar ou clicar em outro controle.
2. Uma entrada com conector curto é absorvida automaticamente quando o corredor viário admissível corresponde à direção do ponteiro; a cabeça se projeta na rua, sem exigir acertar o microsegmento como um alvo.
3. A ajuda nunca desenha em ramo de calçada/contra mão, não ignora proibição de uma transição intermediária e não salta para rua paralela por retorno distante. Escolher uma rua válida próxima não transforma o ramo proibido em válido.
4. A seleção é recalculada depois de qualquer aviso; uma tentativa inválida não contamina as outras direções possíveis no cruzamento. Seguir reto, virar e voltar pela própria linha continuam possíveis.
5. Capturas não desaparecem/duplicam durante recuperação; zoom, pinça e direito preservados. A matriz anterior, permanência na margem e início parcial continuam verdes.

### Validação e controle de risco

Registrar vermelho antes da mudança e comparar a mesma sequência de entradas na implementação atual e candidata. Verificar cada aresta e conversão do corredor no grafo. A prova Chromium deve provocar primeiro o aviso e depois entrar na rua, em um arraste contínuo, com uma candidata de calçada mais alinhada que o conector da rua válida. Não basta testar uma curva que nunca foi bloqueada.

A expansão local precisa ter custo limitado pelos estados/arestas do cruzamento, deduplicação e orçamento existente; medir trabalho/tempo no mesmo cenário, sem anunciar FPS. Nada de varrer toda a malha a cada pointermove. Gates oficiais e revisão leve na árvore final, após retirar harness e servidor temporários. Só depois fornecer roteiro para repetir precisamente a sequência humana e comando --prefix do worktree real.

A recuperação passa por selecionar corretamente uma rua admissível, não por desabilitar a validade do percurso. A associação de cada bloqueio das imagens ao grafo real ainda não foi demonstrada. Se a reprodução real persistir após este mecanismo, será necessário rastrear os nós/candidatas daquela sessão antes de outro ajuste genérico.

### Reuso, competências, decisões e proporcionalidade

Reuso: transição única atual, evaluateIntersectionCandidates, índice de entradas, isTurnAllowed, projeções, guia e margem existentes, CapturedGroup e testes. Nenhuma biblioteca, módulo público, serviço, histórico ou persistência novos. Um tipo/helper privado no mesmo arquivo é justificável se representar entrada e intenção sem duplicação. Sem código temporário de diagnóstico incorporado ao produto.

ADR-012: mesma correção coesa em três arquivos mantidos, M; ADR-013: fixtures locais e Chromium sem rede externa. Skills planejamento, consistencia-do-projeto, roteirizacao-geoespacial, avaliacao-algoritmos-de-rota, spike-e-investigacao e test-design; ui-design para conferir a integração existente. Padrões TypeScript/Vitest/React/Leaflet disponíveis e suficientes; não criar outra skill.

Proporcionalidade: pediram recuperação sem recuo e ajuda automática na entrada; propor seleção local de corredor curto em três arquivos existentes é do tamanho desse problema porque o protótipo demonstrou que a rua válida pode estar após um microsegmento e invisível à escolha de uma só aresta. Não abrir outra tarefa, adicionar dependência ou redesenhar o roteirizador. Fora do escopo: aplicação automática do trilho, limpeza/reversibilidade e parcial de caminho na aplicação.

Avaliação do planejamento M/Alta: incerteza moderada no mecanismo sintético e alta na correlação com o caso real, raciocínio alto para intenção/validade, acoplamento moderado e validação alta. Execução M/Alta, perfil avançado/effort alto recomendados. Riscos: escolher uma rua diferente por atração excessiva, esconder proibição ou expandir busca demais; casos negativos e medição local obrigatórios. Sem delegação ou troca automática de modelo.

### Autorização e estado

Esta revisão de abordagem está pronta para Portão 1. Não houve alteração de produto nesta investigação; gates anteriores continuam evidência da árvore anterior, não prova dos novos critérios de recuperação. Mantenedor precisa aprovar a seleção assistida proposta antes da implementação. A TASK-BG-101 permanece aberta e sem validação, commit, integração ou push.

Varredura obrigatória: requisito de recuperação contradito na reprodução e registrado na tarefa; nenhum novo achado de segurança, exposição pessoal, performance demonstrada ou gate vazio. Inventário preexistente de dependências permanece sem mudança.

### Aprovacao da entrada magnetica

Mantenedor respondeu “sim” ao plano de entrada magnetica e recuperacao sem recuo obrigatorio. Execucao autorizada nos tres arquivos previstos da mesma tarefa. Fechamento/commit/push continuam sem autorizacao. As novas regressoes precisam reproduzir bloqueio seguido de direcao valida, e nao apenas uma curva sem bloqueio anterior.

## Desfecho e Validação Real — entrada magnética e recuperação

Mantenedor aprovou este plano com “sim”. Foram alterados os mesmos tres arquivos de motor/testes. A selecao de entrada considera a rua admissivel alcancada alem de pequenos conectores e aplica esses conectores na ordem, pelo motor existente. O primeiro microsegmento a percorrer e a intencao da rua final sao dados privados derivados do movimento, nao flags persistidas nem novos campos do estado publico. Um conector perpendicular curto nao herda o bloqueio do ramo de calcada mais alinhado com o ponteiro.

A escolha pontual continua apenas como base/fallback da mesma selecao para feedback quando nao ha corredor admissivel melhor; nao existe outro roteiro ou estado paralelo aguardando sincronizacao. Reutiliza o score existente. A expansao so percorre arestas/transicoes OUTGOING_ALLOWED, respeita distancia acumulada da zona do cruzamento e o orcamento de saltos, deduplica chegadas e evita ciclos. O alvo de uma rua mais adiante deve estar realmente proximo; nao se extrapola a linha de um pequeno beco para inventar rua adiante. Nao houve novo modulo, biblioteca, schema ou I/O.

### Reproducao antes e depois

No caso A→B, B→C curto e C→D permitido, com B→F footway concorrente: a versao anterior retornava BLOCKED_NO_MOTOR_VEHICLE ao apontar D depois do contato com calcada. A versao final retorna ADVANCING em C→D no proximo movimento, com A→B e B→C na pilha e vetor de bloqueio nulo. Manter/continuar na rua permanece valido; nenhum recuo previo ou acerto manual do pequeno conector e necessario. O status anterior nao foi simplesmente limpo: a nova direcao admissivel passou a ser selecionada. O renderer recebe o estado sem vetor/bloqueio quando essa direcao e reconhecida.

O script `/tmp/bg101-recovery-repro.ts` demonstra a sequencia e as saidas de antes/depois estao em `/tmp/bg101-recovery-repro.log` e `/tmp/bg101-recovery-after.log`. A consulta pontual isolada de selectBestCandidate ainda pode mostrar F nesse diagnostico; a decisao do motor agora considera o corredor C→D, como mostram caminho/aresta ativos. Isso evita confundir a funcao de diagnostico direta com a selecao completa de entrada.

### Evidencias finais

- 140 testes focais de motor, captura e overlay aprovados; vermelho de recuperacao registrado antes do produto. Preservados todos os casos anteriores da matriz, retencao de margem, inicio parcial e limite de saltos.
- 37 cenarios de recuperacao no Chromium real: conectores 1/5/10 m, quatro rotacoes, alvo sobre a rua e ponteiro fora do pequeno conector, volta ao cruzamento ou recuperacao direta, permanencia na rua, conectores consecutivos, restricao intermediaria e escolha imediata de outra direcao valida. O botao do mouse permanece pressionado ao provocar o aviso e recuperar; o aviso e conferido antes e depois, nao apenas no fim da gravacao. Captura unica em arestas viarias, sem ramo F.
- 44 cenarios Chromium anteriores repetidos com o mesmo motor: matriz curta/longa, arraste denso/esparso, inicio parcial, restricoes, desconexao, retorno distante e permanencia na margem. Total 81 cenarios aprovados. Runners/saidas em `/tmp/bg101-recovery-browser.mjs`, `/tmp/bg101-recovery-browser.log` e `/tmp/bg101-entry-browser-regression.log`.
- Harness temporario removido da arvore e servidor proprio 5181 encerrado. Servidor do operador 5180 preservado. Dados/estado persistido do usuario nao foram alterados por essa prova.

### Trabalho local e tempo medido

Mesmo grafo local, duas variantes (5 nos e 10005 nos ao acrescentar componente desconectado), 10000 sequencias e 30000 eventos por variante apos aquecimento. Indice e ponto inicial calculados fora da janela medida; leituras de adjacencia contadas durante os passos. Referencia na main e candidata neste worktree, script `/tmp/bg101-entry-perf.ts`:

```json
{
  "referencia": [
    {
      "nodes": 5,
      "runs": 10000,
      "events": 30000,
      "adjacencyReads": 30000,
      "recovered": 0,
      "medianMs": 0.0008559999999988577,
      "p95Ms": 0.002923000000009779
    },
    {
      "nodes": 10005,
      "runs": 10000,
      "events": 30000,
      "adjacencyReads": 30000,
      "recovered": 0,
      "medianMs": 0.0007999999999981355,
      "p95Ms": 0.003195000000005166
    }
  ],
  "candidata": [
    {
      "nodes": 5,
      "runs": 10000,
      "events": 30000,
      "adjacencyReads": 70000,
      "recovered": 10000,
      "medianMs": 0.0024719999999831543,
      "p95Ms": 0.004624000000006845
    },
    {
      "nodes": 10005,
      "runs": 10000,
      "events": 30000,
      "adjacencyReads": 70000,
      "recovered": 10000,
      "medianMs": 0.002587000000005446,
      "p95Ms": 0.004947000000015578
    }
  ]
}
```

A referencia nao recuperava a entrada; a candidata recuperou em todas as repeticoes. O aumento de trabalho local e esperado ao reconhecer/aplicar o corredor, em vez de retornar cedo bloqueado. Acrescentar 10000 nos desconectados nao aumentou as leituras locais da candidata (70000 nas duas variantes). Tempos sao microamostra Node sintetica, sujeita a ruido/JIT/carga; nao comprovam FPS ou aparelho real. O teste tambem proibe iteracao de todo o grafo durante o passo apos inicializacao.

### Gates e revisao final

- testes: APROVADO; `npm run test`; `docs-mentor/.evidencias/logs/TASK-BG-101-testes-1793505035175.log`.
- tipos: APROVADO; `npm run typecheck`; `docs-mentor/.evidencias/logs/TASK-BG-101-tipos-1793504948187.log`.
- lint: APROVADO; `npm run lint`; `docs-mentor/.evidencias/logs/TASK-BG-101-lint-1793504979108.log`.
- build: APROVADO; `npm run build`; `docs-mentor/.evidencias/logs/TASK-BG-101-build-1793505055248.log`.

Test Files  199 passed (199); Tests  2463 passed (2463). Revisao leve final: tres arquivos, zero achados; nao substitui REV independente. `git diff --check` limpo. Estes gates pertencem ao codigo atual, apos retirar o harness, e substituem a conclusao das rodadas anteriores.

Varredura obrigatoria: a recuperacao contradita no caso sintetico agora esta coberta; nenhum novo problema de seguranca, dado pessoal, dependencia ou gate vazio demonstrado. Inventario preexistente de vulnerabilidades e achado fora de escopo sobre aplicar apenas committedPath continuam registrados. Sem nova tarefa gerada automaticamente.

### Roteiro de nova validacao humana

No servidor `http://localhost:5180` do worktree correto, atualizar a pagina e repetir precisamente os prints: provocar o aviso/vermelho apontando fora da via, voltar ao cruzamento e apontar a rua permitida sem recuar o verde nem soltar o gesto. Continuar pela rua e repetir em outra esquina. Conferir ajuda de entrada sem acertar o microsegmento, vetor/aviso removidos ao aceitar rua valida e grupo sem desaparecer/duplicar. Tentar uma direcao proibida e em seguida outra valida; a primeira nao pode entrar no caminho e a segunda deve continuar disponivel.

Se precisar iniciar novamente:

```bash
npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-101 run dev -- --host 0.0.0.0 --port 5180 --strictPort
```

O grafo e os eventos exatos dos prints nao foram instrumentados. A prova e do mecanismo sintetico e da integracao real, nao uma validacao humana dessa sessao. Se o caso real persistir, obter o trace de nos/candidatas/eventos correspondente antes de outro ajuste generico. A TASK-BG-101 continua aberta, sem validacao humana da nova versao, commit, integracao ou push de produto autorizados.

### Confirmação humana e autorização de entrega

O usuário confirmou a nova versão com “ok validado” após o roteiro acima. Ao ser perguntado especificamente sobre finalizar, commitar, integrar na main e fazer push, respondeu “sim”. Validação humana registrada pelo CLI; entrega autorizada para esta tarefa.

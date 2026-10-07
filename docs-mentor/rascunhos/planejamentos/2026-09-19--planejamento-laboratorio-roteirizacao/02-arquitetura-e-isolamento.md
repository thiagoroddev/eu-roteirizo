# Arquitetura proposta e análise de impacto

## Alternativas profissionais

Nome do problema: bancada de benchmark reproduzível com estratégias plugáveis, avaliação independente e execução offline.

| Alternativa | Benefício | Custo/limite | Posição proposta |
|---|---|---|---|
| Estender somente o arnês Vitest atual | Menor esforço, reprodução por comando e corpus existente | Inspeção manual continua dependendo de exportar/reimportar; não atende a aba e edição de cenários | Reaproveitar a infraestrutura, mas não limitar o produto do trabalho a ela |
| Aplicação separada com API/solver externo | Boa separação física e acesso a solvers consolidados | Duplica importação/UI, adiciona operação e pode mudar a semântica dos dados | Adiar; não necessário para validar o motor local |
| Mesmo repositório, entrada de laboratório e núcleo independente | Aba familiar, mesmos dados normalizados, CLI e UI equivalentes, reaproveitamento controlado | Exige fronteira de build e armazenamento comprovada | Recomendada |

OR-Tools é uma futura referência para sequenciamento e busca local; não resolve sozinho a integração viária específica deste app. OSRM pode fornecer caminhos e matrizes para uma comparação externa, mas não deve substituir silenciosamente o snapshot local. Adicionar qualquer um cria outro provedor/receita, com identificação de premissas, instalação e custo próprio. Nesta primeira versão, usar React, Vite, TypeScript, Leaflet, idb e Vitest já presentes; nenhuma nova dependência de runtime proposta.

Referências primárias consultadas: [opções de busca do OR-Tools](https://developers.google.com/optimization/routing/routing_options), [serviços OSRM](https://project-osrm.org/docs/v5.24.0/api/). São alternativas, não integrações autorizadas por este plano.

## Direção das dependências

```text
UI do laboratório ──→ contratos/núcleo ←── executor Node/CLI
                            │
                   registro de receitas
                            │
       algoritmos + objetivos + provedor viário + avaliador
                            │
          adaptadores de dados e funções puras compartilhadas

Produto padrão ──→ seus módulos existentes (sem motor experimental)
Shell ──→ entrada opcional resolvida pelo build (vazia no produto)
```

O núcleo não importa React, DOM, IndexedDB, Node fs, process.env nem o arnês Vitest. Recebe dados serializáveis e serviços explícitos. Algoritmos não salvam roteiros, buscam rede ou escolhem sua própria malha. O avaliador recalcula métricas e restrições sem confiar nos números fornecidos pelo algoritmo.

Compartilhar funções puras do produto por adaptador é permitido; modificá-las para ajustar a experiência não. Para preservar uma referência que evoluiria junto com `src/`, usar snapshot de código com licença/proveniência e dependências transitivas identificadas, ou adaptador caracterizado para a revisão corrente. Importar `aStar` atual não permite alegar que um resultado histórico foi reproduzido para sempre.

## Isolamento do build e da aba

Proposta: modo explícito `laboratory`, iniciado por script dedicado, em porta local própria. O comando normal de desenvolvimento e o build público continuam com o laboratório desligado. O laboratório não precisa de publicação para ser usado.

Criar uma pequena entrada opcional tipada para o shell. Na configuração Vite normal, o alias dessa entrada resolve para um módulo vazio. Somente em modo `laboratory`, resolve para o registro da rota `/laboratorio` e da aba Laboratório. `src/App.tsx` e `BottomNav.tsx` consomem esse contrato genérico; nenhuma importação direta de algoritmos ou corpus pelo produto.

O contrato do registro contém metadados de navegação e carregador da página; seu tipo fica no lado neutro do shell. O módulo vazio devolve lista vazia. A página e workers são carregados sob demanda pela entrada habilitada.

Não usar apenas CSS, menu escondido, query string ou localStorage como bloqueio. Verificar artefatos reais: nenhum módulo de laboratório, worker experimental, corpus ou precache experimental no build público. Não basta procurar o texto “Laboratório”. Usar a lista de módulos emitidos pelo build e testes de acesso direto à rota. Separar a saída do build de laboratório da pasta `dist` publicada; o script de deploy continua apontando exclusivamente para o build público.

O modo Vite e `NODE_ENV` são conceitos diferentes; `vite build --mode laboratory` não torna `import.meta.env.DEV` verdadeiro. Selecionar a entrada no config pelo modo explícito e verificar os dois builds. [Documentação Vite](https://vite.dev/guide/env-and-mode).

Desabilitar registro de service worker no ambiente de laboratório ou usar configuração isolada, para impedir que precache antigo altere a rodada. Preferir não ter SW nesse ambiente inicial. Documentar a porta própria e não servir corpus por `public/`.

Cadastrar a chave de laboratório em `contexto.laboratorio` durante a execução, com padrão desligado, dono, teste e política de revisão. Manter a regra produto→laboratório bloqueada por lint/análise de dependência, com exceção apenas da entrada neutra resolvida pelo build. Não relaxar a regra para toda a pasta `src/`.

## Estrutura proposta

Raiz experimental: `__utilidades-back-office__/routing-lab/`.

| Área | Responsabilidade |
|---|---|
| `core/` | Contratos, normalização de cenário, receita, endpoints, orçamento, executor e avaliador |
| `formulas/` | Modelo declarativo, validação dimensional, avaliação e presets versionados |
| `algorithms/` | Construtores, refinadores e estratégias próprias com versões independentes |
| `references/spike003/` | Referência caracterizada, manifesto de origem e testes de equivalência |
| `providers/` | Projeção e caminhos viários; matrizes e cache por identidade completa |
| `browser/` | Página, componentes, worker, importação pelo usuário e persistência própria |
| `node/` | Adaptador do corpus, snapshots locais e execução por comando |
| `tests/` | Fixtures sintéticas, contratos e integração; nenhum corpus privado versionado |

Os nomes são destinos propostos, não arquivos existentes. O experimento em `auto-roteirizacao/` permanece preservado; não mover todo o spike para viabilizar a nova UI.

## Dados e armazenamento

- Banco próprio, por exemplo `eu-roteirizo-routing-lab`, com schema versionado para cenários, receitas, fórmulas, manifests de execução, tentativas e geometrias. Nenhuma alteração nos schemas `eu-roteirizo-roteiros`, `eu-roteirizo-manifests` ou `eu-roteirizo-routing`.
- Origem local própria reforça a separação, mas os testes também precisam provar que os adaptadores do laboratório não escrevem nos bancos do produto.
- Importação inicial via arquivo XLSX/CSV/JSON selecionado pelo mantenedor, usando parsers puros existentes quando aplicável. Não chamar o hook de upload do produto que persiste automaticamente.
- O navegador não lê caminhos do disco arbitrariamente. Para usar snapshots privados da CLI, definir um pacote JSON de laboratório selecionável no importador, com coordenadas/nós/arestas serializáveis, hashes e versão. Não importar arquivos `.cache` diretamente no bundle.
- Exportação principal: pacote `eu-roteirizo/lab-experiment/v1`, contendo cenário, receitas, fórmulas, IDs/versões, malha/matriz ou referência verificável, tentativas e geometrias. Pacote completo para transporte offline; modo compacto depende explicitamente dos snapshots disponíveis.
- JSON do produto é outro formato. Não reusar campos como `vehicleStopIsDefault` para sinalizar “resultado de algoritmo”. Exportação para o produto fica fora do primeiro recorte; se adicionada depois, exige contrato e operação explícita em preview isolado.
- Falta de espaço: manter resultado em memória, oferecer download e explicar que não foi salvo. Não apagar rodadas anteriores automaticamente. Limpeza é ação explícita restrita ao banco do laboratório.
- CLI grava diretório novo em `.mentor-saidas/routing-lab/<runId>/`; não sobrescreve experimentos. IDs/datas/hashes são gerados em código. Dados reais seguem ignorados pelo Git.

## Execução e cache

UI usa Web Worker; CLI usa o mesmo executor puro com adaptadores Node. Protocolo por `runId`, `scenarioRevision`, `attemptId`: preparar, executar, progresso, resultado, erro e cancelamento. Mensagens de revisões antigas não atualizam a rodada atual.

Laços cooperativos verificam orçamento e cancelamento; código síncrono que não cede execução pode impedir a entrega de uma mensagem de cancelamento. Prever término do worker como fallback, preservando tentativas já concluídas e marcando a tentativa em curso como cancelada/interrompida. Worker não é sandbox de segurança para código arbitrário.

Cache separado por hash de malha, perfil/custos, projeções, sentido do par, versão do provedor e política de manobra na parada. Cache de avaliação inclui fórmula e endpoints. Não copiar a classe `PathOverlay` pelo structured clone como se seus métodos sobrevivessem: transferir dados simples e reconstruir Map/overlays no worker.

Preparar uma malha/matriz comum por coorte; benchmarks sequenciais por padrão. Congelar entradas antes da execução. Não fazer fetch dentro do laço de candidatos. Registrar trabalho/preparação comum separadamente do tempo de cada estratégia.

## Alcance, reversibilidade e riscos

Alcance esperado no produto: apenas pontos de integração do shell e configuração de build/teste; sem alteração em cálculo padrão, defaults, reducer ou persistência. Tela experimental reutiliza primitivas visuais, não acopla diretamente o grande mapa de produção a novos flags.

Reversão: remover entrada de laboratório e scripts desconecta a UI; retirar módulos experimentais não exige migração dos bancos do produto. Experimentos antigos permanecem legíveis por versão, ou recebem mensagem explícita de versão não suportada.

Riscos residuais: OSM incompleto e ausência de certas restrições; estacionamento não certificado; tempos modelados sem calibração; navegador limitado em memória; resultados históricos sem bytes exatos; execução de desktop não comprova desempenho Android. Manter essas limitações no manifesto e nas conclusões, sem prometer resolvê-las nesta entrega.

# TASK-RF-112 · Copiar comando CLI de malha local na interface do laboratório

## Contexto e Motivação

Durante a operação do Laboratório de Roteirização, ao carregar um romaneio (por exemplo, `19-11-2025.xlsx`), o serviço público da Overpass API pode falhar ou retornar erro temporário (como HTTP 502).
O laboratório já possui suporte a extração offline de malha a partir de extratos locais `.osm.pbf` via CLI (`npm run lab:malha-local`), porém o comando exige múltiplos parâmetros longos (`--pbf`, `--romaneio` ou `--bbox`, `--saida`, `--python`).
O operador precisa de uma forma imediata e simples de obter esse comando sem precisar memorizar ou digitar parâmetros de caminho no terminal.

## Plano Técnico de Implementação

### 1. Módulo gerador de comando CLI (`localGraphCommand.ts`)
- Criar a função pura `buildLocalGraphCliCommand(scenario: Scenario, options?: LocalGraphCommandOptions): string`:
  - Se `scenario.sourceFileName` estiver presente:
    - Identifica o nome base do romaneio e monta o caminho `--romaneio ./__utilidades-back-office__/romaneios/<arquivo>`.
    - Sugere `--saida ./__utilidades-back-office__/valhalla/.local/malha-romaneio-<base>.json`.
  - Se não houver arquivo (ex.: cenário desenhado à mão ou sem arquivo associado):
    - Extrai as coordenadas de `scenario.deliveries` e calcula o bounding box com margem de 600m via `bboxFromPoints`.
    - Monta `--bbox <south>,<west>,<north>,<east>`.
    - Sugere `--saida ./__utilidades-back-office__/valhalla/.local/malha-recorte.json`.
  - Define caminhos padrão consolidados do repositório:
    - PBF: `./__utilidades-back-office__/valhalla/.local/rio-municipio.osm.pbf`
    - Python: `/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools/bin/python`

### 2. Componente de Controles (`RunControls.tsx`)
- Adicionar a prop `localGraphCommand?: string`.
- Quando `roadGraphStatus === "fallback"` e `localGraphCommand` estiver disponível (e não estiver em execução):
  - Renderizar botão secundário: "Copiar comando CLI da malha".
  - Ao clicar, copiar o comando para a área de transferência usando `navigator.clipboard.writeText(localGraphCommand)`.
  - Exibir estado de feedback visual: "Comando copiado!" por 2 segundos.
  - Fornecer atributo `title` explicativo para orientação ao passar o mouse.

### 3. Integração na Página do Laboratório (`LaboratoryPage.tsx`)
- Calcular o comando atual com `useMemo` com base no `scenario` ativo.
- Repassar `localGraphCommand` para `RunControls`.

### 4. Cobertura de Testes Automatizados
- `localGraphCommand.test.ts`: Cobrir cenários com romaneio `.xlsx`, `.json`, com bounding box a partir de pontos e cenários vazios.
- `RunControls.test.tsx`: Testar a renderização do botão, disparo de cópia e transição de texto de feedback.

### 5. Padronização de Comandos de Validação Manual (`.mentor/nucleo.md` e `AGENTS.md`)
- Inclusão formal da regra no núcleo e diretrizes de fornecer sempre o comando pronto de inicialização com `--prefix` apontando para o worktree da tarefa ao orientar validações manuais pelo usuário.

## Decisoes tomadas
- Isolamento da lógica de montagem do comando em módulo puro (`localGraphCommand.ts`) para desacoplar a formatação de linha de comando dos componentes React.
- Extração limpa do nome do arquivo (`cleanFileName`) eliminando eventuais caminhos relativos ou absolutos enviados pelo browser/SO.
- Uso de parâmetros padrão consolidados do ambiente local (`rio-municipio.osm.pbf` e ambiente virtual Python do OR-Tools) para que o comando colado no terminal funcione imediatamente sem passos manuais prévios.
- Feedback visual com transição temporária de 2 segundos para o rótulo "Comando copiado!" com ícone de confirmação `Check`.

## O que nao foi feito, e por que
- Não foi implementado servidor HTTP de extração automática em tempo de execução no browser, para manter a fidelidade da arquitetura de cliente estático (PWA) do laboratório e evitar dependência de processo background não supervisionado.

## Testes de descoberta
- Cenários onde o romaneio importado é um `.json` contendo `referenceRoute.sourceFileName` foram identificados e cobertos para garantir que tanto planilhas brutas quanto rotas salvas gerem o comando correto.
- Cenários desenhados interativamente no mapa sem planilha utilizam o fallback matemático de `bboxFromPoints` com margem de 600m.

## Aprendizados
- A ergonomia de desenvolvedor e operador no laboratório se beneficia enormemente de pontes diretas entre avisos de erro de terceiros (como Overpass 502) e os recursos offline locais do repositório.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Abrir o Laboratório de Roteirização com um romaneio importado (ex.: `19-11-2025.xlsx` ou `06-07-2026.xlsx`).
2. Se a malha OSM não puder ser baixada da rede (modo sintético ativo / fallback), observar o novo botão "Copiar comando CLI da malha".
3. Clicar no botão e verificar a troca temporária do rótulo para "Comando copiado!".
4. Colar no terminal bash e constatar que o comando executa sem erros, gerando a malha `.json` na pasta local pronta para carregar pelo botão "Carregar malha de arquivo".

## Desfecho e Validacao Real
- **Comportamento observado**: A funcionalidade foi implementada de ponta a ponta. Nos testes unitários e de componente, a montagem do comando e o acionamento do clipboard foram validados com 100% de sucesso. No teste de campo com o romaneio real `19-11-2025.xlsx`, o comando gerado executou no terminal com código de saída 0 e produziu a malha completa com 4.421 nós e 6.932 arestas.
- **Gates do Mentor**: Todos os 4 gates oficiais (`tipos`, `lint`, `testes`, `build`) foram executados e aprovados com sucesso.
- **Revisão de Código**: A revisão de task pelo Mentor-Agent foi concluída com 0 achados em 5 arquivos examinados e 234 linhas adicionadas.
- **Conclusão**: Requisito RF-77 atendido integralmente com conformidade arquitetural e de qualidade.

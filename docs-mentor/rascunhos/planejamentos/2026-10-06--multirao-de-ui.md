# Multirão de UI: consistência visual e de interação do app e do laboratório

> Rascunho (06/10/26), registrado no fechamento da TASK-BG-055 a pedido do mantenedor. **Não é tarefa:** é o
> levantamento para um épico. Quando for planejado, segue `processos/planejamento.md` e a skill `ui-design`.

## Problema

O código de UI tem muita coisa fora do padrão de design do projeto: telas e popups montados à mão em vez de
reutilizar os componentes existentes e a biblioteca oficial (shadcn/ui, ADR-004), com estilos avulsos, estados
faltando e comportamentos diferentes para a mesma coisa. É a **maioria no laboratório**, mas também acontece no app.
O efeito para quem usa: a mesma informação aparece em lugares e formatos diferentes, e falta informação que já
existe nos cálculos.

Isso já motivou a regra do mentor-agent v0.16 de deixar explícito que mexer em UI é sempre reutilizar e manter os
padrões, sem criar componentes novos sem necessidade. O caso de 03/10/26 está em
`docs-mentor/melhorias-do-pacote.md` ("Anotadas": botões nativos com Tailwind avulso no lugar de `<Button>`, sem
estado desabilitado). O multirão é a correção do que já existe; a regra evita que o problema volte.

## Itens levantados pelo mantenedor (06/10/26)

### Laboratório

1. **Popups feios e inconsistentes** (parada, endereço, âncora): cada um com um formato e uma hierarquia de texto.
2. **Marcador de âncora diferente para parada agrupada e parada individual.** Isso muda até onde aparecem as
   informações da parada: na parada individual elas aparecem no marcador da entrega, e não na âncora, como nas
   agrupadas.
3. **Popup de parada não mostra o tempo adicional de entrega**, só o total (falta base + adicionais por pacote).
4. **Card de comparação não mostra todos os tempos que formam o total**: penalidade de conversão, semáforo etc.
   Depende do motor (Local A\* ou Valhalla), porque o log de cada um é diferente. Tudo o que afeta o tempo total
   precisa aparecer.
5. **Histórico de experimentos**: os mais recentes aparecem por último (precisa inverter, mais recente primeiro) e
   falta um selo com o **motor usado**; hoje só mostra a fórmula.
6. **Log de tempo e distância por receita** (funcionalidade nova, não só visual): um botão em cada receita do card
   "Resultado da rodada" que mostra na tela, e permite copiar, o log só de tempo e distância **em ordem cronológica
   do pacote 1 ao último**, com o tempo gasto em cada trecho e o acumulado. Objetivo: auditar o registro inteiro de
   tempo e distância do percurso e garantir que não há erro de soma.
7. **Id longo do endereço não confirmado** (S/n) aparece cru no dossiê e nas tabelas, por exemplo
   `addr?:avenida epitacio pessoa s n clube dos caicaras@-22.98…`. Deveria aparecer o texto do endereço.

#### Complemento do mantenedor (06/10/26, mapa do laboratório)

7a. **Popups inconsistentes entre parada agrupada e parada individual.** Na agrupada, o popup da âncora ("Âncora
    Viária #N") traz os totais da parada (endereços, pacotes, caminhada, entrega, parada, total, raio). Na
    individual, o popup da âncora ("Âncora do veículo · Parada #N") só traz a caminhada, e os dados da parada vão
    para o popup do marcador da entrega ("Parada #N"). A mesma informação muda de lugar e de formato conforme o tipo.
7b. **Ícones da âncora diferentes**: círculo laranja grande com carro na agrupada, ponto escuro pequeno na
    individual.
7c. **Card "Inspeção da Parada" com o botão "Ver Trecho" escapando** da borda do card (estouro de layout).
7d. **Navegação dentro do grupo sem zoom automático**: as setas de "Endereço n/N" trocam o endereço no card, mas o
    mapa não enquadra o endereço selecionado. É do mesmo tipo do item 8, só que no laboratório.

7e. **Camadas do mapa ligadas por padrão:** só "Rota contínua completa", "Passo ativo" e "Circuitos a pé". As
    camadas "Malha viária descartada" e "Linhas retas aéreas" começam desligadas.
7f. **Tabela "Resultados da Rodada":**
    - O rótulo **"Coorte N"** não se explica. Coorte é o grupo de tentativas comparáveis entre si (mesma rodada,
      mesmo protocolo, ou seja fórmula, motor e premissas, e mesma divisão em paradas; `core/eligibility.ts`), e o
      ranking só vale dentro dela. Numa rodada comum, todas são "Coorte 1": esconder quando houver uma só, ou
      explicar.
    - **Remover as colunas "Status" e "Delta %".**
    - **Valores iguais em todas as linhas** (ex.: paradas, caminhada e tempo a pé quando a divisão em paradas é a
      mesma) vão para um **segundo cabeçalho**, em vez de se repetirem em cada linha.
    - **Mostrar o que hoje não aparece:** tempo de entrega base, adicional por pacote, penalidades (conversão,
      semáforo etc.), conforme o motor. É o mesmo pedido do item 4, agora na tabela.

### App e laboratório

8. **Falhas de navegação e de zoom automático** no mapa (enquadramento que pula ou não acompanha a seleção).
9. **Tipo de pacote nos marcadores e etiquetas pela classificação antiga** (2ª vírgula/coluna), enquanto o
   atendimento já usa o tipo do parser da F1: a "547 lj L" conta como loja no tempo, mas aparece como indefinida na
   cor. Registrado na BG-049 para a F4a/F4b; se a F4 não cobrir o laboratório, entra aqui.
10. **Componentes fora do padrão no app normal**: o caso de 03/10/26 (botões nativos no lugar de `<Button>`) e os que
    o inventário encontrar.

## Medição (06/10/26, a partir do inventário da revisão de task)

O inventário de reuso da TASK-CHORE-050 listou 102 arquivos. Isso **não** é sinal de desvio: só 44 são componentes
(7 em `src/components/ui/` e 37 de domínio), e o resto são `utils`, `services` e `hooks`. Componente de domínio fora
de `ui/` é a convenção do shadcn: `ui/` guarda as primitivas, e o que as compõe mora fora. Os sinais que medem desvio
de verdade, contados com `git grep` (sem testes):

| Sinal | App (`src/`) | Laboratório (`routing-lab/`) |
|---|---|---|
| Elemento nativo (`<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`) fora de `ui/` | 2 arquivos: `RouteProgressCard.tsx` e `StopItem.tsx` (o `<input type="file">` do `FileUploader.tsx` é legítimo) | **11 arquivos, 25 ocorrências** |
| Uso das primitivas de `ui/` (`Button`) | 18 arquivos | 2 arquivos |
| Cor solta (hex ou paleta fixa, como `bg-red-500`) em vez de token (ADR-006) | **11 arquivos** | **17 arquivos** |

Leitura: no app, as primitivas são usadas e o desvio que sobra é **cor solta**. No laboratório, o desvio é amplo:
elementos nativos no lugar das primitivas e cor solta. Arquivos do laboratório com elemento nativo:
`LaboratoryPage.tsx`, `ComparisonTable.tsx`, `ExperimentHistoryModal.tsx`, `FormulaEditorModal.tsx`,
`LaboratoryMap.tsx`, `LegInspector.tsx`, `RecipeEditorModal.tsx`, `RunControls.tsx`, `ScenarioMapEditor.tsx`,
`StepNavigator.tsx` e `ValhallaConfigModal.tsx`. A busca é por padrão de texto: o inventário do multirão confere caso
a caso.

## Tarefas abertas que já tratam de parte disto

| Tarefa | Relação |
| :-- | :-- |
| TASK-BG-039 | Logs dos cards e dossiê com a caminhada de cada parada: vizinha do item 6 (log cronológico por receita). Conferir se o item 6 cabe nela ou é uma tarefa nova |
| TASK-BG-051 | Separar marcadores sobrepostos (app, Original e laboratório): vizinha dos itens 1 e 2 |
| TASK-TEST-002 | Zoom mínimo do mapa para detalhe de rua a pé: vizinha do item 8 |
| TASK-DOC-008 | Divergência entre `UI_LABELS.SUMMARY.VIEW_MAP` e o texto renderizado: mesma família de inconsistência |
| TASK-BG-056 / TASK-BG-057 | F4a/F4b da BG-049: tipo pelo parser no Original e lista de pendências (item 9) |

## Direção, a decidir no planejamento

- **Primeiro o inventário** (skill `ui-design`): telas e popups de cada modo, o que já existe em
  `src/components/ui/` e nos componentes de domínio, o que diverge e os 4 estados de cada tela. Sem inventário, o
  multirão vira reescrita.
- **Práticas a comparar antes de virar épico:** (a) catálogo de componentes com histórias (Storybook ou
  equivalente leve) como referência viva do padrão; (b) correção por tela, guiada pelo inventário, sem ferramenta
  nova; (c) regra de lint que barre o padrão errado (ex.: `<button>` nativo fora de `components/ui/`). Custo e
  proporcionalidade de cada uma ficam para o Portão 1.
- **Fatias prováveis:** popups, marcadores e card de inspeção do laboratório (1, 2, 3, 7, 7a–7c); comparação, tabela de resultados, camadas e histórico (4, 5, 7e, 7f); log
  cronológico por receita (6, possivelmente dentro da BG-039); navegação e zoom (7d, 8, com a TEST-002); componentes do
  app (10). Esta divisão é palpite: o inventário decide.
- **Ordem em relação à BG-049:** depois da F4a/F4b, para não mexer duas vezes nos mesmos marcadores e popups.

## Destino

Em aberto: vira épico (tarefa coordenadora com fatias) depois do inventário. A divisão de cada item entre fatias,
tarefas já abertas (tabela acima) ou descarte é decidida nesse planejamento, não aqui.

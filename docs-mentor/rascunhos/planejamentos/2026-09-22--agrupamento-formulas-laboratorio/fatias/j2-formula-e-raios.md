# J2 · Troca de fórmula identificável e raios das paradas no mapa — TASK-RF-081

Requisito RF-68. Fora do épico TASK-RF-059, por decisão do mantenedor em 30/09/26. Registro de planejamento; não autoriza execução.

## 1. Rótulo que diz que ali se troca a fórmula

O link ao lado da fórmula ativa diz "Ajustar pesos da avaliação" (`__utilidades-back-office__/routing-lab/browser/labels.ts:185`, chave `EDIT_FORMULA`), mas abre o editor onde também se escolhe a fórmula. Em 30/09/26 a IA procurou onde trocar para tempo modelado e não reconheceu o link: o texto só fala de pesos.

Proposta: **"Trocar fórmula e pesos"**. Conferir se o título do diálogo e a ajuda da RF-060 (`browser/recipeHelp.ts`) usam o mesmo termo.

## 2. Raio da parada desenhado no mapa

O app normal desenha o raio da parada como círculo tracejado (`src/components/RouteMap.tsx:104`, `RADIUS_CIRCLE_STYLE`: tracejado 6/8, espessura 2, preenchimento 0,06). O laboratório já calcula o raio de cada parada, humano ou configurado (`browser/components/LaboratoryMap.tsx:487-488`), mas só o escreve no popup ("🎯 Raio…").

Proposta: desenhar o círculo da parada selecionada ou em foco com o mesmo estilo e a mesma origem do raio do popup: raio humano na referência, raio de agrupamento configurado nas candidatas. Reusar o estilo do app. A cor segue a paleta do laboratório; a diferença de tom já registrada na BG-030 não é escopo aqui.

## Pontos a decidir no Portão 1

- Mostrar o círculo só da parada selecionada (como o app) ou de todas. Recomendação: só da selecionada, para não poluir o mapa com 30 círculos.

## Aceites a detalhar

- O rótulo nomeia troca de fórmula e pesos em todos os pontos de entrada do editor.
- A parada selecionada mostra o círculo com o mesmo raio informado no popup; trocar de parada move o círculo; desselecionar remove.

Validação sugerida: abrir o JSON de 25/09, selecionar três paradas da referência e conferir o círculo contra o raio do popup e contra o app normal.

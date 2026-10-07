# Rascunho · Criação de Parada sem Numeração Imediata no Fluxo Manual (Fora do Canvas)

> **Data:** 06/10/2026  
> **Origem:** Solicitação do usuário em alinhamento com TASK-SPIKE-005  
> **Destino previsto:** Tarefa na Reserva (`TASK-RF-xxx`)

---

## 1. Problema e Contexto

No fluxo atual de roteirização manual fora do modo experimental de gestos (`/mapa` no modo Meu roteiro):
- Ao selecionar um endereço órfão e clicar em **"Criar parada"** (`handleCreateStop` em `src/pages/MapPage.tsx`), ou ao aceitar a parada sugerida no painel (`handleCreateSuggested`), a parada é firmada imediatamente com um número ordinal sequencial (`P1`, `P2`, `P3`... normalizado via `normalizeOrders` no reducer `CREATE_STOP`).
- Ao mesmo tempo, no modo de gestos manuais (laço e percurso), introduzimos o conceito de **parada com sequência pendente** (`pendingSequence: true`, `order: 0`), na qual o agrupamento de endereços define o local e âncora da parada, mas a sequência de visita veicular só é estabelecida quando o percurso é traçado passando pela âncora.

Essa diferença gera uma incoerência no modelo mental do usuário: criar parada por toque/clique força uma numeração e traçado veicular prematuros, enquanto criar por laço permite agrupar livremente antes de decidir a ordem das paradas.

---

## 2. Hipótese e Solução Proposta

Permitir que a criação de paradas fora do canvas também nasça com sequência pendente (`pendingSequence: true`, `order: 0`), alinhando o comportamento entre clique e gesto:

1. **Criação Neutra:**
   - Criar uma parada através do botão "Criar parada" no painel (a partir de um endereço órfão com raio de abrangência) comita a parada no `builderState.stops` com `pendingSequence: true` e `order: 0`.
   - A parada exibe o marcador quadrado neutro (sem "P0", com badge de quantidade de entregas).
   - O painel exibe o título neutro e o badge "Sem sequência definida".

2. **Atribuição de Ordem Unificada:**
   - As paradas criadas fora do canvas podem ser ordenadas posteriormente:
     - Pelo modo de gestos ("Traçar percurso"), passando livremente pelas âncoras.
     - Ou através de controle no painel (ex.: definir ordem, mover na lista ou ordenar por proximidade).
   - Rotas veiculares entre paradas só são calculadas e desenhadas para paradas que possuem ordem confirmada (`order > 0`).

3. **Compatibilidade e Transição:**
   - Rotas já salvas e hidratações do IndexedDB preservam ordens existentes.
   - Opcionalmente, um toggle ou configuração de fluxo pode determinar se o operador prefere numeração automática imediata (modo clássico) ou numeração manual diferida (modo agrupamento primeiro, ordenação depois).

---

## 3. Alternativas Profissionais Consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| **1. Unificação Completa (Padrão: sem numeração imediata)** | Coerência total entre cliques e gestos; o entregador agrupa tudo primeiro e depois define o percurso global sem reordenações intermediárias indesejadas. | Exige mecanismo simples de atribuir ordem fora do canvas para quem não usa gestos (ex: botões de ordem no painel). | **Recomendada** para a próxima fase. |
| **2. Toggle de Preferência do Operador** | Permite alternar entre "Numerar ao criar" e "Numerar por percurso/posteriormente". | Adiciona estado e complexidade de configuração ao UI settings. | Alternativa caso o usuário queira preservar ambos os fluxos. |
| **3. Manter numeração por clique e apenas gestos sem ordem** | Nenhuma alteração no fluxo legado de cliques. | Incoerência de comportamento entre as duas formas de entrada no mesmo app. | Rejeitada pelo usuário. |

---

## 4. Impacto e Arquivos Previstos

- `src/pages/MapPage.tsx`: ajustar chamadas `handleCreateStop` e `handleCreateSuggested` para passar `pendingSequence: true`.
- `src/utils/routing/builder.ts`: garantir que `CREATE_STOP` respeite `pendingSequence` em todos os pontos de entrada.
- `src/components/map/panel/RoteiroStopSection.tsx`: suporte a ações de definição de ordem na parada selecionada.
- `src/utils/routing/legs.ts`: garantir que pernas veiculares conectem apenas paradas ordenadas consecutivas.
- Testes automatizados: atualizar testes unitários e de integração do fluxo de criação por clique.

---

## 5. Critérios de Aceite para a Futura Tarefa

1. Clicar em "Criar parada" no painel a partir de um endereço órfão cria a parada sem atribuir número ordinal imediato (`pendingSequence: true`, `order: 0`).
2. A parada criada é selecionada e focada pelo mapa com badge neutro no mapa e no painel.
3. Não são traçadas linhas veiculares entre paradas pendentes de sequência.
4. A ordem pode ser atribuída traçando percurso por gestos ou reordenando no painel.
5. Rotas salvas com paradas já ordenadas continuam hidratando normalmente.

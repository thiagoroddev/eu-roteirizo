# TASK-RF-057 · Ajustes de zoom e destaque visual de paradas ativas no mapa do laboratorio

# Plano de Implementação · TASK-RF-057: Ajustes de Zoom e Destaque Visual de Paradas Ativas no Mapa do Laboratório

Este plano atende às solicitações imediatas de UI feitas pelo usuário para o mapa Leaflet do laboratório (`routing-lab`), preparando o terreno para a próxima tarefa dedicada ao log estruturado para análise por IA.

## User Review Required

> [!IMPORTANT]
> - **Limite de Zoom Distante (`minZoom: 11`)**: O mapa Leaflet agora terá um piso mínimo de zoom (`minZoom: 11`), permitindo navegar confortavelmente pela região metropolitana da cidade sem permitir recuar até o mapa múndi/globo terrestre.
> - **Aproximação em +1 nível no chão ao avançar/retroceder**: O enquadramento automático do trecho ativo (`activeStepTrace`) utilizará `map.getBoundsZoom(stepBounds, false, [25, 25]) + 1` com teto de segurança no `maxZoom: 19`, trazendo a visualização 1 nível mais perto do solo para inspeção minuciosa das esquinas e vias.
> - **Destaque Visual das Paradas do Passo Ativo**: As paradas envolvidas no passo ativo (origem e destino) receberão destaque destacado: diâmetro ampliado de 22px para **30px**, **borda verde de 3.5px** (`border: 3.5px solid #10b981`), anel luminoso (`box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.45)`) e elevação de `zIndexOffset: 600`.
> - **Próxima Tarefa (Logs Ricos para Análise por IA)**: Conforme orientação ("Primeiro resolva a UI numa tarefa, depois planeje a do log e espere autorização"), o planejamento completo da exportação sintetizada/estruturada de logs dos cálculos será apresentado logo após a conclusão desta tarefa.

---

## Proposed Changes

### Componente de Mapa do Laboratório (`LaboratoryMap.tsx`)

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`
- Configurar `minZoom: 11` tanto na instância `L.map` quanto no `L.tileLayer`.
- Na renderização das entregas (`scenario.deliveries.forEach`):
  - Identificar se `delivery.id` é a origem (`activeStepTrace.fromDeliveryId`) ou o destino (`activeStepTrace.chosenDeliveryId`) do passo ativo.
  - Se for parada do passo ativo:
    - Aplicar diâmetro de 30px (vs 22px padrão).
    - Aplicar borda verde espessa `border: 3.5px solid #10b981`.
    - Aplicar anel de destaque luminoso `box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.45), 0 3px 8px rgba(0,0,0,0.55)`.
    - Elevar o marcador para `zIndexOffset: 600` para garantir que fique sempre no topo de pinos vizinhos.
    - Acrescentar badge indicativo no tooltip: `[🚩 ORIGEM DO PASSO ATIVO]` ou `[🎯 DESTINO DO PASSO ATIVO]`.
- No `fitBounds` do passo ativo:
  - Calcular o zoom desejado com `Math.min(19, map.getBoundsZoom(stepBounds, false, [25, 25]) + 1)`.
  - Enquadrar com `map.setView(stepBounds.getCenter(), targetZoom)`.

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`
- Adicionar teste verificando que a instância do Leaflet é inicializada com `minZoom: 11`.
- Adicionar teste verificando que os pinos de origem e destino do `activeStepTrace` recebem a borda verde (`#10b981`), tamanho ampliado (30px) e zIndex elevado.

---

## Verification Plan

### Automated Tests
- `npm run test:lab`: validar a suíte do laboratório com os novos testes de mapa (28 arquivos, 140+ testes).
- `npx vitest run __utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`.
- `npm run typecheck` (`tsc -b`).
- `npm run lint` (`eslint .`).
- `node mentor.mjs task gates TASK-RF-057`.

### Manual Verification
1. Abrir a tela do laboratório no navegador:
   - Tentar dar zoom out máximo no mapa e verificar que ele para no nível metropolitano (`minZoom: 11`), sem exibir o mapa mundi completo.
2. Selecionar uma receita e rodar a simulação:
   - Navegar pelos passos (anterior/próximo) no `StepNavigator`.
   - Observar que o mapa centraliza +1 nível mais perto do chão, mostrando com maior proximidade as esquinas e vias percorridas.
   - Observar que os dois pinos envolvidos naquele trecho (de onde sai e para onde vai) ficam visivelmente maiores (30px) com **borda verde vibrante** e anel luminoso, destacando-se de todas as outras entregas.

## Decisoes tomadas
- Limitação de zoom a nível metropolitano (`minZoom: 11`) sem impedir navegação em toda a malha urbana.
- Enquadramento dinâmico com `map.getBoundsZoom(stepBounds, false, [25, 25]) + 1` limitado ao teto viário 19 para visualização precisa de quadras e esquinas.
- Destaque simultâneo da parada de origem e destino no passo ativo com ampliação para 30px, borda verde de 3.5px e anel luminoso, além de elevação de z-index (600).

## O que nao foi feito, e por que
- A geração e exportação de log estruturado para análise por IA foi explicitamente adiada para a próxima tarefa dedicada, conforme solicitação expressa do usuário ("Primeiro resolva a UI numa tarefa, depois planeje a do log e espere autorização").

## Testes de descoberta
- Validação do comportamento de `map.getBoundsZoom`: a API do Leaflet requer uma instância de `L.Point` (`L.point(25, 25)`) em TypeScript estrito, retornando o nível ideal de zoom que foi incrementado em +1 (com teto em 19).
- Suíte `LaboratoryMap.test.tsx` com 13 testes cobrindo renderização, `minZoom: 11`, destaque com borda verde `#10b981`, dimensões de 30px e offsets de z-index.

## Aprendizados
1. **Tipagem Estrita do Leaflet com TypeScript**: O método `map.getBoundsZoom(bounds, inside, padding)` tem assinatura com `padding?: Point` em `@types/leaflet`. Passar tupla `[25, 25]` falha no `tsc -b`. O uso explícito de `L.point(25, 25)` resolveu com total conformidade.
2. **Camadas e Sobreposição em Aglomerados Densos**: Em cenários reais (ex: 75 pacotes no Rio de Janeiro concentrados na Zona Sul), marcadores normais podem sobrepor os pinos em avaliação caso o z-index padrão seja mantido. A elevação para `zIndexOffset: 600` nos pinos da etapa ativa e `1000` no marcador do veículo garante visibilidade impecável.
3. **Piso de Zoom Metropolitano (`minZoom: 11`)**: Configurar `minZoom: 11` tanto em `L.map` quanto em `L.tileLayer` protege a experiência do usuário de afastar inadvertidamente até a escala global, mantendo o contexto útil da malha urbana metropolitana.

## Desfecho e Validacao Real
1. **Comportamento Observado**:
   - O zoom out máximo está bloqueado no nível 11, impedindo que o mapa mostre o globo ou outros continentes, focando no território metropolitano útil.
   - A navegação entre paradas (`StepNavigator`) centraliza automaticamente com aproximação de +1 nível em relação ao enquadramento padrão (`setView` com `Math.min(19, boundsZoom + 1)`), facilitando a identificação imediata das ruas e manobras do trecho.
   - As paradas que participam do passo atual (origem e destino) destacam-se imediatamente com tamanho ampliado (30px), espessa borda verde `#10b981` (3.5px), halo luminoso (`box-shadow`) e tooltip indicativo com badges temáticos.
2. **Execução e Aprovação dos Gates**:
   - `node mentor.mjs task gates TASK-RF-057` executado e 100% aprovado:
     - tipos: APROVADO (`tsc -b`, 8.5s)
     - lint: APROVADO (`eslint .`, 16.5s)
     - testes: APROVADO (141 testes do laboratório + suíte completa, 108.0s)
     - build: APROVADO (Vite production build, 36.7s)
3. **Conclusão**:
   - Requisitos de UI da `TASK-RF-057` plenamente atendidos e validados. Tarefa pronta para aprovação do Portão 2 pelo usuário e posterior planejamento da tarefa de logs estruturados.

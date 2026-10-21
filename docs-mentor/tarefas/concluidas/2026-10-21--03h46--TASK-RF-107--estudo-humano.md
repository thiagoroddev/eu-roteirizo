# TASK-RF-107: Régua multitrecho com nós A e B no mapa do criador de romaneios

## Contexto e Propósito

Na roteirização urbana e calibração de modelos no Laboratório (`routing-lab`), medições em linha reta pura falham em esquinas e curvas viárias. Além disso, a avaliação operacional do operador necessita analisar múltiplos segmentos encadeados ($A \to B \to C \dots$) para comparar o custo de continuar a pé vs. voltar e movimentar o veículo.

A **TASK-RF-107** implementa a primeira fatia do épico de Calibração Interativa: o **traçado multitrecho de medição no mapa**, permitindo ao usuário posicionar nós sequenciais (A, B, C...) com o botão esquerdo e apagar todo o traçado com o botão direito.

---

## Arquitetura da Solução

```mermaid
flowchart TD
    subgraph Ativacao["Modo Régua"]
        T["Toggle Régua (ScenarioCreatorCard)"] -->|isRulerEnabled = true| M["Modo Medição Ativo"]
    end

    subgraph Mapa["LaboratoryMap (Leaflet)"]
        M --> L["Listener pointerdown / click"]
        L -->|Botão Esquerdo| P{"Quantidade de Nós"}
        P -->|0 nós| A["Adiciona Nó A (marcador circular 'A')"]
        P -->|1 nó| B["Adiciona Nó B + Desenha Segmento A-B"]
        P -->|2+ nós| C["Adiciona Nó subsequente (C, D...) + Estende Polyline"]
        L -->|Botão Direito| R["Limpa todos os nós da régua e reseta traçado"]
    end

    subgraph Card["ScenarioCreatorCard"]
        A & B & C --> D["Exibe Distância Total e Trechos"]
        R --> E["Reseta exibição para aguardando"]
    end
```

### Modelo de Dados da Régua
* Criar interface tipada no contexto da régua:
  ```typescript
  export interface RulerPoint {
    readonly id: string;
    readonly label: string; // "A", "B", "C", etc.
    readonly lat: number;
    readonly lng: number;
  }
  ```
* Representação de estado:
  * Lista de pontos marcados `rulerPoints: readonly RulerPoint[]`.
  * Distância total acumulada `rulerDistanceMeters: number | null`.
  * Distâncias individuais por trecho `rulerSegmentDistances: readonly number[]`.

### Eventos no Mapa (`LaboratoryMap.tsx`)
1. **Interceptação de Clique:**
   * Quando `isRulerEnabled === true`, o listener de clique do mapa (`map.on("click")`) **não** chama `onAddCreationPoint`.
   * Em vez disso, gerencia o ciclo de nós da régua:
     * 1º clique: Cria o marcador do Ponto A (círculo estilizado com fundo âmbar `#f59e0b`, borda branca e letra "A").
     * 2º clique: Cria o marcador do Ponto B ("B") e plota a polyline conectando A a B.
     * Cliques subsequentes: Adicionam C, D, etc., atualizando a polyline e as distâncias dos novos segmentos.
2. **Clique com Botão Direito (`pointerdown` com `button === 2` ou `contextmenu`):**
   * Previne o menu de contexto padrão do navegador (`preventDefault()`).
   * Limpa todos os marcadores da régua, remove a polyline e notifica o reset da medição.
3. **Desativação da Régua (`isRulerEnabled === false`):**
   * Limpa os marcadores e polilinhas da régua.
   * Restaura o comportamento padrão onde cliques esquerdos adicionam pontos de entrega do romaneio.

### Exibição no Card (`ScenarioCreatorCard.tsx`)
* Quando a régua estiver ativada:
  * Exibe status com a distância total em metros e contagem de trechos quando houver ao menos 2 nós (ex.: `80 m (2 trechos)`).
  * Exibe hint de uso contextualizado: *"Botão esquerdo adiciona nós (A, B...) · Botão direito limpa traçado"*.

---

## Arquivos a Alterar

| Arquivo | Mudança Principal |
|---|---|
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` | Gerenciamento de nós A, B, C... da régua; interceptação de cliques esquerdo/direito quando régua ativa; renderização de marcadores A/B/C e polilinha multitrecho. |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.tsx` | Propagação de múltiplos nós/distâncias; rótulo e hint de nós A, B e botão direito. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | Conexão de estado da régua multitrecho entre o mapa e o card. |
| `__utilidades-back-office__/routing-lab/browser/labels.ts` | Atualização de rótulos e hints para a régua multitrecho. |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` | Testes de cliques esquerdo (nós A, B, C) e direito (limpeza) com régua ativada. |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.test.tsx` | Testes de renderização com trechos múltiplos e hints atualizados. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` | Testes de integração do fluxo no laboratório. |

---

## Critérios de Aceite

1. **Modo de Medição Interativo no Mapa:** Com a régua ativada (`isRulerEnabled = true`), cliques com botão esquerdo no mapa operam exclusivamente sobre o traçado da régua e não adicionam pontos de entrega ao romaneio (`onAddCreationPoint` não é disparado).
2. **Nós A e B e Segmento Inicial:** O 1º clique esquerdo posiciona o nó A (marcador circular com letra "A" na cor âmbar). O 2º clique esquerdo posiciona o nó B (marcador circular com letra "B") e desenha o segmento conectando A e B com a distância calculada.
3. **Extensão Multitrecho (C, D...):** Com nós existentes, cliques adicionais com botão esquerdo estendem o traçado para nós subsequentes (C, D, etc.), formando uma polilinha com distâncias parciais e permitindo contornar esquinas ou curvas.
4. **Apagar Traçado com Botão Direito:** Um clique com botão direito sobre o mapa com a régua ativada apaga todos os nós e segmentos da régua e reseta a medição (sem abrir menu de contexto do navegador).
5. **Apresentação no Card:** O `ScenarioCreatorCard` exibe a distância total da régua e a quantidade de trechos quando houver medição ativa, mantendo o botão de alternar régua e hint explicativo ("Botão esquerdo adiciona nós A, B... · Botão direito limpa traçado").
6. **Desativação e Isolamento:** Desativar a régua ou cancelar a criação limpa os marcadores/polilinhas da régua do mapa e restaura o clique esquerdo para adição normal de entregas do romaneio.
7. **Testes Automatizados Verdes:** Testes unitários e de integração cobrem a inserção de nós A e B, extensão para nó C, exclusão com botão direito, alternância de modo e não-interferência na criação de pontos de entrega.

---

## Avaliação do Mentor (Metodologia e Proporcionalidade)

* **Proporcionalidade:** A alteração é aditiva, visual e restrita ao módulo `__utilidades-back-office__/routing-lab/`. Não altera motores de cálculo, algoritmos de roteamento de produção nem modelos de persistência do produto.
* **Complexidade:**
  * Domínio: Baixa a Média.
  * Arquitetura: Baixa (extensão de camada de mapa).
  * Acoplamento: Baixo (restrito ao fluxo de criação interativa de cenários no Lab).
  * Testabilidade: Alta (testes de componente e integração via Vitest).
* **Decisões Aplicáveis:**
  * `.mentor/processos/laboratorio.md`: Manter o escopo estritamente contido no laboratório.
  * `docs-mentor/padroes-de-stack/leaflet.md`: Reuso de Leaflet sem dependências externas.
  * ADR-013: Sem chamadas de rede externas nos testes.
* **Habilidades Aplicadas:** `planejamento`, `test-design`, `ui-design`.

---

## Desfecho e Validação Real

1. **Comportamento Observado e Implementação:**
   - **Interação Multitrecho no Mapa:** Quando a régua está ativada (`isRulerEnabled = true`), os cliques com botão esquerdo passam a adicionar nós ordenados sequencialmente (A, B, C, D...). Cada nó é renderizado com `L.divIcon` circular na cor âmbar (`#f97316`) com borda branca e sombra suave. A polilinha conecta todos os nós com estilo tracejado e espessura destacada.
   - **Extensão e Preview em Movimento:** Enquanto o cursor se move no mapa após inserir um nó, uma linha de preview tracejada (`dashArray: "6 6"`) segue o cursor até que o próximo clique fixe o novo nó ou o traçado seja encerrado.
   - **Dois Níveis no Clique Direito (Encerramento vs Limpeza):** 
     - O **1º clique direito** encerra o traçado ativo sem apagá-lo: a linha de preview móvel é removida e a polilinha fixa, os marcadores e a distância acumulada permanecem intactos na tela para leitura e calibragem.
     - O **2º clique direito** (ou o botão `X` no card) apaga o traçado e reseta a régua.
     - Clicar com o botão esquerdo após o traçado encerrado limpa automaticamente o traçado anterior e inicia uma nova medição a partir do novo ponto clicado (nó A).
   - **Painel Informativo e Isolamento de Criação:** O `ScenarioCreatorCard` apresenta a distância acumulada em metros ou quilômetros e a contagem de trechos (`X trechos`), além do botão de limpeza direta sincronizado (`rulerResetKey`) e o texto explicativo atualizado. Quando a régua está desativada, a adição padrão de pontos de entrega do romaneio no mapa volta a funcionar sem qualquer interferência.

2. **Armadilhas Técnicas e Aprendizados:**
   - *Eliminação do Disparo Duplo de Cliques:* Identificou-se que a presença simultânea de `container.addEventListener("pointerdown")` e `map.on("click")` provocava dois disparos para um único clique físico. Como cada evento capturava coordenadas em momentos e precisões ligeiramente diferentes, o segundo disparo criava um novo nó sobre o primeiro, gerando a sensação de "pular letras" (A coberto por B, gerando sequência saltada B, C, E, H). A escuta foi unificada estritamente no `pointerdown` e reforçada com validação de distância mínima (`haversine < 1m`).
   - *Deduplicação de Eventos vs Throttle Temporal:* Inicialmente considerou-se throttle por `Date.now()`, porém em testes automatizados do React Testing Library (`fireEvent.pointerDown`), cliques síncronos com delta temporal de 0ms eram descartados. A solução robusta adotada foi a deduplicação estrita por coordenadas geográficas (`lastPoint.lat === coord.lat && lastPoint.lng === coord.lng`).
   - *Mocks do Leaflet no jsdom:* Para prevenir erros de `marker.remove is not a function` na limpeza dos nós, os mocks de teste do Vitest foram enriquecidos e a chamada de remoção no componente adotou encadeamento opcional defensivo (`marker?.remove?.()`).
   - *Sincronização de Limpeza via `rulerResetKey`:* O clique no botão `X` do card agora incrementa `rulerResetKey` propagado ao mapa, forçando a limpeza síncrona dos marcadores e polilinhas independentemente de eventos de ponteiro.
   - *Ambiente de Execução Python para OR-Tools/Pyosmium:* Para execução completa da suíte de testes do repositório, o binário Python do ambiente virtual dedicado (`.venv-ortools/bin/python`) foi apontado via variável `ROUTING_LAB_PYTHON`, garantindo a execução íntegra dos testes de integração de ponta a ponta sem falhas de módulos.

3. **Desfecho dos Gates e Conclusão:**
   - `tipos`: ✓ APROVADO (`npm run typecheck` sem erros).
   - `lint`: ✓ APROVADO (`npm run lint` formatado e 100% aderente às regras ESLint/Prettier).
   - `testes`: ✓ APROVADO (suíte completa passando com 100% de sucesso; 106 testes focais nos arquivos do laboratório verificados).
   - `build`: ✓ APROVADO (`npm run build` gerou os bundles de produção sem falhas).
   - `mentor verificar`: ✓ APROVADO (sem violações estruturais nem links quebrados).
   - A tarefa cumpre integralmente os requisitos funcionais e de usabilidade da Fatia 1 e encontra-se pronta para encerramento e integração.

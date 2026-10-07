# TASK-BG-025 · Registrar proveniência dos caminhos e estimativas

Plano de referencia: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/b1a-proveniencia.md`

# Plano de Implementação — Fatia B1a (TASK-BG-025)
## Proveniência dos caminhos e das estimativas

> **Fatia:** B1a (1/18 da evolução do laboratório de agrupamento)  
> **Tarefa:** `TASK-BG-025`  
> **Tipo:** `BG` | **Cerimônia:** `Standard` | **Esforço:** Humano P / IA G  
> **Referência Técnica:** `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/b1a-proveniencia.md`  
> **Contratos e Decisões:** `contratos.md`, `08-receitas-formulas-e-avaliacao.md`, `09-caminhada-obrigatoria-e-adaptacao.md`

---

## 1. Descrição do Objetivo e Fronteira

### O Problema Concreto
Atualmente, quando um par de pontos é inacessível na malha viária OSM dirigida (ex.: contrafluxo em via de mão única sem retorno, ilha viária isolada ou falha de projeção), o provedor de rotas viárias (`LocalRoadProvider`) com a opção `fallbackOnUnreachable: true` gera uma estimativa de conexão urbana com distância e duração finitas baseadas na fórmula de Haversine com fator de 1.35x.

Contudo, esse segmento de fallback retorna `isConnected: true` e gera dados numéricos indistinguíveis de um caminho realmente encontrado e percorrido pelo algoritmo A* no grafo viário. Ao ser inserido na `DirectedDistanceMatrix`, esse custo finito é armazenado sem marcação de origem. Consequentemente:
1. Uma rota experimental pode ser declarada "válida e conectada na malha viária" consumindo atalhos físicos inexistentes gerados por fallback.
2. Não é possível separar perfis estritos (que exigem comprovação física na malha) de perfis aproximados/experimentais.
3. Se um mesmo cache de coordenadas for compartilhado entre provedores com perfis incompatíveis (ex.: velocidades médias distintas ou políticas de fallback distintas), o cache de matriz pode reutilizar custos incorretos.

### O que esta fatia entrega
1. **Contrato de Proveniência (`PathEvidence`)**: criação do tipo canônico compartilhado em `core/types.ts` indicando origem (`network`, `synthetic`, `fallback`, `unavailable`, `coincident`), categoria (`network`, `estimated`, `unavailable`), provedor, perfil, motivo e flags booleanas explícitas (`isNetworkProven`, `isCoincident`).
2. **Evidência no Provedor Local (`LocalRoadProvider`)**:
   - Percurso na rede via A* retorna `source: "network"`, `isNetworkProven: true`.
   - Fallback urbano finito retorna `source: "fallback"`, `category: "estimated"`, `isNetworkProven: false` (conserva `isConnected: true` na transição para não quebrar heurísticas aproximadas, mas com evidência explícita).
   - Inexistente sem fallback permanece `source: "unavailable"`, `isConnected: false`, distância/duração infinitas.
   - Coordenadas coincidentes retornam custo zero com `source: "coincident"`, `isCoincident: true`, `isNetworkProven: true` (comprovado geometricamente sem validar falsamente outras pernas).
3. **Evidência no Provedor Sintético (`SyntheticRoadProvider`)**:
   - Pontos distintos retornam `source: "synthetic"`, `category: "estimated"`, `isNetworkProven: false`.
   - Coordenadas coincidentes retornam `source: "coincident"`, `isCoincident: true`, `isNetworkProven: true`.
4. **Propagação e Isolamento de Cache na Matriz (`matrix.ts`)**:
   - `MatrixEntry` armazena e expõe o campo `evidence: PathEvidence`.
   - A chave de cache de coordenadas passa a incorporar a assinatura do perfil do provedor (`providerId:profileId`), impedindo contaminação entre perfis incompatíveis com as mesmas coordenadas.
   - Preserva assimetria dirigida completa (qualidade de A→B independente de B→A).
5. **Propagação Opcional no Avaliador (`evaluate.ts`)**:
   - `RouteLeg` em `core/types.ts` ganha campo opcional `evidence?: PathEvidence` e `evaluate.ts` repassa a evidência da perna se disponível.

### Fronteira do Escopo (O que NÃO fazer nesta fatia)
- **NÃO** alterar regras de elegibilidade ou desclassificar rotas no ranking (escopo estrito da próxima fatia: **B1b / TASK-BG-026**).
- **NÃO** instalar nenhuma dependência externa (npm).
- **NÃO** desativar o provedor sintético nem mudar os fatores matemáticos de fallback (1.35x / 1.25x).

---

## 2. Análise de Mérito Técnico e Alternativas

### Problema Canônico
- **Data Provenance & Edge-Weight Lineage in Directed Graphs**: rastreabilidade da linhagem de dados e confiabilidade de custos em grafos ponderados dirigidos.

### Alternativas Consideradas
1. **Inferir estimativa pelo nome da rua (`streetNames.includes("Conexão Urbana Estimada")`)**:
   - *Por que não:* Frágil, suscetível a i18n/tradução, mistura apresentação textual com contrato de domínio e não suporta serialização segura. Rejeitada.
2. **Sobrescrever `isConnected: false` imediatamente em todo fallback**:
   - *Por que não:* Quebraria prematuramente algoritmos e cenários de teste aproximados que esperam que o fallback permita construir rotas parciais antes da fatia B1b. A separação entre `isConnected: boolean` e `evidence.isNetworkProven: boolean` fornece transição segura e auditável.
3. **Contrato tipado de proveniência (`PathEvidence`) acoplado ao provedor e propagado na matriz (Recomendada)**:
   - *Benefício:* Solução canônica, tipada pelo TypeScript, aditiva e retrocompatível.

### Discordância / Exercício Crítico
- *O que me preocupa neste plano:* se o cache de matriz ficar excessivamente segmentado, o tempo de inicialização de matrizes repetidas pode aumentar. Mitigação: o `profileId` é uma string determinística baseada apenas nos parâmetros que afetam o cálculo (velocidade, fallback, desvio); execuções com os mesmos parâmetros reutilizam 100% do cache.
- *O que existe pronto:* bibliotecas de grafos (ex: Graphology, Graphlib) possuem atributos em arestas, mas nosso `routing-lab` é intencionalmente isolado e leve, e a adição do tipo `PathEvidence` resolve o problema em menos de 100 linhas de código sem dependências externas.

---

## 3. Mudanças Propostas Arquivo por Arquivo

### `__utilidades-back-office__/routing-lab/core/types.ts`
- Declarar os tipos de proveniência:
```typescript
export type PathQualityCategory = "network" | "estimated" | "unavailable";

export type PathEvidenceSource = "network" | "synthetic" | "fallback" | "unavailable" | "coincident";

export interface PathEvidence {
  readonly source: PathEvidenceSource;
  readonly category: PathQualityCategory;
  readonly providerId: string;
  readonly profileId?: string;
  readonly reason?: string;
  readonly isNetworkProven: boolean;
  readonly isCoincident: boolean;
}
```
- Estender `RouteLeg`:
```typescript
export interface RouteLeg {
  // ... campos existentes preservados ...
  readonly evidence?: PathEvidence;
}
```

---

### `__utilidades-back-office__/routing-lab/providers/localRoadProvider.ts`
- Importar `PathEvidence` de `../core/types`.
- Estender `RoadRouteSegment`:
```typescript
export interface RoadRouteSegment {
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly path: readonly Coordinate[];
  readonly streetNames: readonly string[];
  readonly isConnected: boolean;
  readonly evidence: PathEvidence;
}
```
- Estender `RoadRoutingProvider`:
```typescript
export interface RoadRoutingProvider {
  readonly providerId?: string;
  readonly profileId?: string;
  findRoute(from: Coordinate, to: Coordinate): RoadRouteSegment;
}
```
- Em `LocalRoadProvider`:
  - Declarar `public readonly providerId: string = "local-road";`
  - Declarar `public readonly profileId: string;` calculado como:
    `speed=${speedKmH}:fallback=${this.fallbackOnUnreachable}`
  - No caso coincidente (`from.lat === to.lat && from.lng === to.lng`):
    Retornar `evidence: { source: "coincident", category: "network", providerId: this.providerId, profileId: this.profileId, reason: "coincident-coordinates", isNetworkProven: true, isCoincident: true }`.
  - No percurso viário calculado via A*:
    Retornar `evidence: { source: "network", category: "network", providerId: this.providerId, profileId: this.profileId, reason: "osm-graph-astar", isNetworkProven: true, isCoincident: false }`.
  - Em `createFallbackSegment`:
    - Se `!this.fallbackOnUnreachable`:
      `evidence: { source: "unavailable", category: "unavailable", providerId: this.providerId, profileId: this.profileId, reason: "unreachable-no-network-path", isNetworkProven: false, isCoincident: false }` com `isConnected: false`, distância e duração `Infinity`.
    - Se `this.fallbackOnUnreachable`:
      `evidence: { source: "fallback", category: "estimated", providerId: this.providerId, profileId: this.profileId, reason: "unreachable-fallback-urban-estimate", isNetworkProven: false, isCoincident: false }` com `isConnected: true` e distâncias finitas.

---

### `__utilidades-back-office__/routing-lab/providers/syntheticRoadProvider.ts`
- Importar `PathEvidence` de `../core/types`.
- Declarar `public readonly providerId: string = "synthetic-road";`
- Declarar `public readonly profileId: string;` calculado como:
  `speed=${speedKmH}:detour=${this.detourFactor}`
- No caso coincidente:
  Retornar `evidence: { source: "coincident", category: "network", providerId: this.providerId, profileId: this.profileId, reason: "coincident-coordinates", isNetworkProven: true, isCoincident: true }`.
- Para pontos distintos:
  Retornar `evidence: { source: "synthetic", category: "estimated", providerId: this.providerId, profileId: this.profileId, reason: "haversine-detour-estimate", isNetworkProven: false, isCoincident: false }`.

---

### `__utilidades-back-office__/routing-lab/providers/matrix.ts`
- Importar `PathEvidence` de `../core/types`.
- Em `MatrixEntry`:
  Adicionar `readonly evidence: PathEvidence;`.
- Atualizar assinatura de `makeCoordPairKey`:
```typescript
export const makeCoordPairKey = (c1: Coordinate, c2: Coordinate, profileKey?: string): string => {
  const base = `${c1.lat.toFixed(6)},${c1.lng.toFixed(6)}->${c2.lat.toFixed(6)},${c2.lng.toFixed(6)}`;
  return profileKey ? `${profileKey}::${base}` : base;
};
```
- Em `buildDirectedDistanceMatrix`:
  - Extrair a chave do perfil:
    `const providerKey = provider.profileId ? `${provider.providerId ?? "road"}:${provider.profileId}` : provider.providerId;`
  - Na diagonal (`p1.id === p2.id`), criar entrada com:
    `evidence: { source: "coincident", category: "network", providerId: provider.providerId ?? "matrix", profileId: provider.profileId, reason: "coincident-point", isNetworkProven: true, isCoincident: true }`.
  - Nas pernas não-diagonais:
    Consultar `cache.get(coordKey)` com `coordKey = makeCoordPairKey(p1.coordinate, p2.coordinate, providerKey)`.
    Repassar `evidence: segment.evidence` para a `MatrixEntry`. Se um mock sem evidence for fornecido, aplicar fallback seguro.

---

### `__utilidades-back-office__/routing-lab/core/evaluate.ts`
- Em `evaluateRouteSolution`, repassar `evidence: legData.evidence` para a construção de `RouteLeg`.

---

### Testes de Unidade
- `__utilidades-back-office__/routing-lab/providers/localRoadProvider.test.ts`:
  - Adicionar teste: `identifica fallback estimado sem declarar caminho viário` comparando o mesmo par inacessível com `fallbackOnUnreachable: false` (retorna `unavailable`, `isConnected: false`) e `fallbackOnUnreachable: true` (retorna `fallback`, `isNetworkProven: false`, `isConnected: true`).
  - Adicionar asserções de proveniência nos testes existentes de caminho viário real e par coincidente.
- `__utilidades-back-office__/routing-lab/providers/syntheticRoadProvider.test.ts`:
  - Adicionar teste: `mantém origem sintética em resultado finito` garantindo `source: "synthetic"`, `category: "estimated"` e `isNetworkProven: false`.
- `__utilidades-back-office__/routing-lab/providers/matrix.test.ts`:
  - Adicionar teste: `conserva qualidade e direção de cada par` com conectividade assimétrica (A→B na rede, B→A desconectado ou fallback) conferindo `evidence` em cada direção.
  - Adicionar teste: `não reutiliza custo de perfil incompatível` construindo duas matrizes com o mesmo cache compartilhado sob provedores com perfis diferentes (ex.: velocidades diferentes) e conferindo que as durações não foram contaminadas.
  - Adicionar teste: `controle de coordenadas coincidentes: distância zero sem perder a qualidade agregada da solução`.

---

## 4. Plano de Verificação

### Testes Automatizados
Executar suíte do laboratório e gates do projeto:
```bash
# 1. Testes unitários do routing-lab
npm run test:lab

# 2. Gate de tipos
npm run typecheck

# 3. Gate de lint
npm run lint

# 4. Gate de build do laboratório
npm run build:lab
```

### Validação Manual
- Inspecionar via fixture de teste ou script Node os três casos lado a lado:
  1. Caminho viário real (A* com `source: "network"`, `isNetworkProven: true`).
  2. Fallback estimado urbano (`source: "fallback"`, `isNetworkProven: false`).
  3. Desconexão pura (`source: "unavailable"`, `isConnected: false`).
- Confirmar que nenhuma regressão de contrato ocorre nos testes existentes (162 testes de baseline preservados).

---

## Desfecho e Validação Real

### 1. Comportamento Real Observado nos Testes e Validação
- **Suíte de Testes do Laboratório (`npm run test:lab`)**: 33 arquivos de teste executados, 167 testes aprovados (162 de baseline + 5 novos testes de aceitação específicos da Fatia B1a).
- **Suíte Integral do Projeto (`npm run test`)**: 116 arquivos de teste, 1253 testes executados e aprovados sem regressões.
- **Compilação e Tipagem (`npm run typecheck`)**: Compilação TypeScript pura (`tsc -b`) aprovada com zero erros.
- **Estilo e Linter (`npm run lint`)**: Execução do ESLint em todo o repositório aprovada com zero advertências e zero erros.
- **Build de Produção do Laboratório (`npm run build:lab`)**: Chunks gerados com sucesso pelo Vite em modo `laboratory` (7.39s).
- **Inspeção de Proveniência**:
  - Par em malha com A*: retorna `source: "network"`, `category: "network"`, `isNetworkProven: true`.
  - Par inacessível com fallback: retorna distância finita, `isConnected: true`, `source: "fallback"`, `category: "estimated"`, `isNetworkProven: false`.
  - Par desconectado sem fallback: retorna `distanceMeters: Infinity`, `isConnected: false`, `source: "unavailable"`.
  - Coordenadas coincidentes: retorna `distanceMeters: 0`, `durationSeconds: 0`, `source: "coincident"`, `isCoincident: true`, `isNetworkProven: true`.

### 2. Armadilhas Técnicas e Aprendizados da Sessão
- **Isolamento de Cache de Matriz**: Anteriormente, a função `makeCoordPairKey` gerava a chave exclusivamente a partir das coordenadas geográficas (`lat,lng->lat,lng`). Ao compartilhar o mesmo cache entre instâncias de provedores com opções distintas (ex.: velocidades médias de 25 km/h vs. 50 km/h, ou com/sem fallback), pernas calculadas sob um perfil contaminavam o outro. A inclusão da chave de perfil (`providerId:profileId`) no prefixo do cache eliminou essa contaminação e manteve a performance de reutilização determinística.
- **Compatibilidade Aditiva e Mocks de Teste**: Definir `evidence?: PathEvidence` como opcional em `RoadRouteSegment` e `MatrixEntry` garantiu que dezenas de testes unitários anteriores (em `algorithms.test.ts`, `evaluate.test.ts`, `runner.test.ts`, etc.) continuassem compilando perfeitamente sem exigir a reescrita de dezenas de mocks ad-hoc, enquanto `buildDirectedDistanceMatrix` e os provedores reais sempre garantem que `evidence` é emitido.
- **Assimetria Estrita em Grafos Dirigidos**: Testes comprovaram que a proveniência e a conectividade são independentes por sentido (A→B pode ser viário na rede, enquanto B→A é desconectado), impedindo qualquer suposição de simetria viária.

### 3. Desfecho dos Gates e Conclusão
- Bateria oficial executada via `node mentor.mjs task gates TASK-BG-025`:
  - `tipos`: APROVADO (8.0s)
  - `lint`: APROVADO (15.9s)
  - `testes`: APROVADO (165.9s)
  - `build`: APROVADO (34.7s)
- Estado no `mentor doctor`: Todos os gates da tarefa com evidências gravadas e válidas. A tarefa está plenamente implementada, testada e pronta para encerramento após autorização do Portão 2.

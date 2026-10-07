# TASK-RF-068 · Persistir pacotes configurações e resultados versionados do laboratório

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/e1-persistencia.md`

---

## 1. Contexto e Problema de Engenharia

Na evolução do Laboratório de Roteirização (`TASK-RF-059`), as fatias D1 (`TASK-RF-065`), D2a (`TASK-RF-066`) e D2b (`TASK-RF-067`) introduziram o agrupamento pedestre multimodal e os construtores e refinadores dirigidos orientados pelo objetivo efetivo da receita.

Agora, na **Fatia E1 (`TASK-RF-068`)**, o objetivo é estabelecer o **pacote de experimento e persistência versionados (v2)**:
1. **Isolamento de Papéis**: persistir de forma independente o snapshot da receita (`recipeConfig`, com fórmula de objetivo local, termos, ativações e pesos) e a régua comum de comparação da rodada (`formula`), garantindo que nenhuma receita sofra aliasing ou sobrescrita no transporte.
2. **Pacote Canônico v2 (`eu-roteirizo/lab-experiment/v2`)**: salvar e restaurar com integridade total o cenário, paradas agrupadas (membros, âncoras e circuitos pedestres), parâmetros físicos do perfil, métricas completas e diagnóstico de métricas indisponíveis (`null` com motivo).
3. **Validação Estrutural Estrita na Fronteira**: além do checksum SHA-256, validar a cobertura estrita do universo de entregas, integridade de coordenadas e finitude numérica, rejeitando pacotes adulterados mesmo com hash recalculado.
4. **Delegação Segura no Importador Geral**: em `scenarioImport.ts`, delegar qualquer pacote de experimento ao validador canônico `importExperimentPackage`, fechando a brecha de contorno de validação.
5. **Retrocompatibilidade com v1 no Armazenamento**: ler pacotes v1 conservando sua fórmula como avaliação comparativa legada, sem fabricar retrospectivamente objetivos locais de busca inexistentes, mantendo resiliência em estouro de quota (`QuotaExceededError`) via fallback em memória.

**Nome Canônico:** *Versioned Offline Experiment Package & Isolated Multi-modal Storage*.

---

## 2. Alternativas Profissionais Analisadas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| **A. Manter pacote v1 com campos livres e sem schema de versão** | Menos código imediato | Perda de distinção entre objetivo local e régua comum; contorno de validação de integridade | **Rejeitada** |
| **B. Migração destrutiva do IndexedDB reescrevendo rodadas antigas** | Código único de leitura | Destrói dados históricos originais de experimentos já realizados | **Rejeitada** |
| **C. Formato Canônico v2 com leitor dual v1/v2, assinaturas semânticas e validação na fronteira** | Preserva integridade histórica; suporta agrupamentos e objetivos locais; impede falsificação de dados | Exige adaptadores de leitura e testes de round-trip para ambos os formatos | **Recomendada e Adotada** |

---

## 3. Arquitetura e Contratos

```mermaid
flowchart TD
    RunResult["Resultados da Rodada (Manifest, Scenario, Receitas)"] --> Export["exportExperimentPackage (v2)"]
    Export --> PackageJSON["JSON do Pacote v2 (com Checksum e Metadados)"]

    PackageJSON --> Import["importExperimentPackage"]
    Import --> ChecksumValidation["Validação SHA-256"]
    ChecksumValidation --> StructuralValidation["Validação Estrutural (Cobertura, Finitude)"]
    StructuralValidation --> ValidatedResult["Manifesto e Cenário Reconstruídos"]

    ScenarioImport["scenarioImport.ts (Importador Geral)"] -->|Detecta Pacote| Import

    ValidatedResult --> Storage["storage.ts (IndexedDB Isolado)"]
    Storage --> ReadV1["Leitor V1 (Avaliação Legada)"]
    Storage --> ReadV2["Leitor V2 (Objetivos Próprios + Avaliação Comum)"]
    Storage --> MemoryFallback["Fallback em Memória (Quota Exceeded)"]
```

### 3.1. `core/manifest.ts`
- Introduzir `MANIFEST_SCHEMA_VERSION = 2`.
- Função de canonicalização JSON determinística (`canonicalJsonStringify`) para garantir que ordenação arbitrária de chaves em objetos JSON produza o mesmo fingerprint SHA-256.
- Assinaturas de integridade:
  - `computeScenarioFingerprint`: mantém invariância à ordem de entregas e inclui paradas quando presentes.
  - `computeEndpointsFingerprint`: serialização canônica de extremos.
  - `computeStopsFingerprint`: assinatura estável de membros e âncoras viárias.
- Extensão de `LabRunAttempt`:
  - `recipeConfig?: SerializableRecipeConfig`: snapshot completo da receita (id, nome, versão, estratégia, `objectiveFormula`, termos, pesos e ativações).
  - Preservação de métricas e status com suporte a valores nulos para variáveis indisponíveis.

### 3.2. `browser/importExport.ts`
- Constantes:
  - `LAB_EXPERIMENT_PACKAGE_V1_FORMAT = "eu-roteirizo/lab-experiment/v1"`
  - `LAB_EXPERIMENT_PACKAGE_V2_FORMAT = "eu-roteirizo/lab-experiment/v2"`
- Interface `LabExperimentPackageV2`:
  - `format`: `"eu-roteirizo/lab-experiment/v2"`
  - `exportedAt`: string ISO
  - `scenario`: Scenario
  - `manifest`: LabRunManifest
  - `checksum`: string SHA-256
  - `metadata`: `{ version: 2, generator: "eu-roteirizo-routing-lab", ... }`
- Função `exportExperimentPackage(manifest, scenario, options)`:
  - Gera pacote v2 por padrão.
- Função `importExperimentPackage(jsonString)`:
  - Aceita v1 e v2.
  - Valida o checksum SHA-256.
  - Em v2, executa validação estrutural obrigatória:
    - Cobertura estrita: todas as entregas do cenário devem ter IDs únicos e estar referenciadas sem duplicações nas tentativas completas válidas.
    - Valores numéricos finitos em coordenadas e métricas.
    - Estrutura íntegra de fórmulas e termos.
  - Se corrompido ou adulterado (mesmo com checksum forjado), lança erro descritivo.

### 3.3. `browser/storage.ts`
- Leitura compatível:
  - Ao carregar uma rodada gravada em v1, preserva a fórmula como régua legada de comparação, sem sintetizar que a receita realizou busca pelo objetivo próprio (`optimizesObjective: false`).
  - Ao carregar v2, preserva o snapshot da receita e a régua comum separadamente.
- Fallback em memória:
  - Em caso de `QuotaExceededError`, mantém a rodada salva em memória (`inMemoryFallbackRuns`) e aciona a flag `isStorageQuotaExceeded()`, sem reportar falsamente sucesso no disco.

### 3.4. `browser/scenarioImport.ts`
- No switch/if de detecção de formato:
  - Ao identificar `LAB_EXPERIMENT_PACKAGE_FORMAT` (v1 ou v2), invocar obrigatoriamente `importExperimentPackage(jsonString)`.
  - Impede que um pacote adulterado seja lido diretamente contornando a checagem de checksum e integridade.

---

## 4. Critérios de Aceite e Verificação Técnica

1. **`importExport.test.ts > round-trip preserva objetivos distintos e avaliação comum sem alias entre receitas`**
   - Testa que uma rodada com receitas tendo fórmulas próprias conflitantes (ex: foco em veículo vs foco em caminhada) e uma régua comum mantém os 3 objetos completamente isolados após exportação e reimportação.
2. **`storage.test.ts > v1 conserva fórmula como avaliação legada sem alegar otimização por ela`**
   - Testa que manifestos salvos na versão 1 são recuperados marcando a fórmula como avaliação histórica, sem inventar que as receitas otimizaram por ela.
3. **`importExport.test.ts > v2 preserva grupos parâmetros e métricas indisponíveis`**
   - Testa round-trip de cenários com paradas agrupadas (D1), parâmetros do perfil operacional e métricas indisponíveis serializadas como `null` com diagnóstico explicativo.
4. **`importExport.test.ts > rejeita pacote adulterado estruturalmente mesmo com checksum recalculado`**
   - Testa que um arquivo JSON com checksum recalculado mas com omissão de entregas ou duplicação de paradas é sumariamente rejeitado na validação estrutural.
5. **`storage.test.ts > lê v1 sem inventar evidência e mantém resultado após falha de gravação`**
   - Testa leitura resiliente de registros históricos v1 e retenção correta em memória quando o IndexedDB simula quota excedida.
6. **`manifest.test.ts > mudanças semânticas invalidam assinatura e ordem de chaves não a altera`**
   - Testa que alternar a ordem de chaves JSON preserva o fingerprint canônico, mas alterar qualquer dado semântico gera outro hash.
7. **`scenarioImport.test.ts > pacote não contorna validação extraindo apenas scenario`**
   - Testa que passar um pacote corrompido para `parseScenarioJson` falha com erro de validação em vez de ler o cenário silenciosamente.
8. **`importExport.test.ts > round-trip conserva ativação peso e métrica registrada adicional`**
   - Testa que termos desativados preservam seus pesos originais e métricas adicionais registradas sobrevivem ao ciclo de importação/exportação.

---

## 5. Proporcionalidade e Riscos

- **Proporcionalidade:**
  - *Pediram:* Persistir pacotes configurações e resultados versionados do laboratório.
  - *Proponho:* Estender os módulos existentes `core/manifest.ts`, `browser/importExport.ts`, `browser/storage.ts` e `browser/scenarioImport.ts` em TypeScript nativo puro, sem qualquer dependência externa ou alteração em bancos do produto.
- **Riscos e Mitigações:**
  - *Risco:* Quebra de pacotes históricos ou rodadas salvas em navegadores de usuários.
  - *Mitigação:* Compatibilidade bidirecional com v1 no leitor e preservação de schema v1 no IndexedDB.
  - *Risco:* Injeção de código ou funções através de arquivos importados.
  - *Mitigação:* Serialização estrita de dados puros (JSON); nenhum código ou função é desserializado.

---

## 6. Arquivos a Criar e Modificar

1. `__utilidades-back-office__/routing-lab/core/manifest.ts` *(MODIFICAR)*
2. `__utilidades-back-office__/routing-lab/core/manifest.test.ts` *(MODIFICAR)*
3. `__utilidades-back-office__/routing-lab/browser/importExport.ts` *(MODIFICAR)*
4. `__utilidades-back-office__/routing-lab/browser/importExport.test.ts` *(MODIFICAR)*
5. `__utilidades-back-office__/routing-lab/browser/storage.ts` *(MODIFICAR)*
6. `__utilidades-back-office__/routing-lab/browser/storage.test.ts` *(MODIFICAR)*
7. `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts` *(MODIFICAR)*
8. `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts` *(MODIFICAR)*

---

## 7. Desfecho e Validação Real

### 7.1. Comportamento Real Observado
- **Formato Canônico v2 e Isolamento de Objetivos (`browser/importExport.ts`)**:
  - Implementado o formato oficial `eu-roteirizo/lab-experiment/v2`, acompanhado de retrocompatibilidade total com pacotes legados v1 (`eu-roteirizo/lab-experiment/v1`).
  - No round-trip completo (exportação -> JSON -> importação), os snapshots de receita (`recipeSnapshot`) preservam suas fórmulas de objetivo próprias (termos, pesos, métricas e ativações) completamente isoladas da fórmula de avaliação comum da rodada (`manifest.formula`), sem qualquer aliasing em memória entre receitas distintas.
  - Termos desativados (`enabled: false`) preservam seus pesos originais sem serem perdidos ou reativados indevidamente; métricas adicionais registradas mantêm seus identificadores e pesos.
- **Preservação de Paradas Agrupadas e Métricas Indisponíveis**:
  - O pacote v2 transporta a partição completa de paradas (`stops`), membros (`deliveryIds`), coordenadas de âncoras viárias e parâmetros operacionais do perfil. Métricas indisponíveis permanecem serializadas como nulas ou acompanhadas de diagnósticos explicativos (`diagnostics`), nunca mascaradas como zero.
- **Validação Estrutural Estrita na Fronteira**:
  - Introduzida a função `validateStructuralIntegrity` em `importExport.ts`: além da integridade criptográfica SHA-256, o sistema confere se todas as entregas do cenário possuem coordenadas finitas e IDs únicos, e se as rotas de tentativas declaradas como válidas cobrem estritamente o universo planejado de paradas/entregas sem omissões nem duplicações. Pacotes com rotas adulteradas são rejeitados mesmo quando o checksum for recalculado sobre o payload forjado.
- **Delegação Segura no Importador Geral (`browser/scenarioImport.ts`)**:
  - Ao identificar o cabeçalho de pacote de experimento, o `scenarioImport.ts` agora delega obrigatoriamente para `importExperimentPackage(jsonString)`. Pacotes corrompidos não conseguem mais contornar a validação de integridade.
- **Leitor Dual e Resiliência em Armazenamento (`browser/storage.ts`)**:
  - Ao recuperar rodadas legadas v1, a fórmula global é conservada como avaliação histórica, sem que o sistema invente retrospectivamente que as receitas realizaram busca orientada por ela.
  - O fallback em memória retém a rodada íntegra sob estouro de quota (`QuotaExceededError`) e aciona a sinalização `isStorageQuotaExceeded()`, garantindo que os experimentos da sessão não sejam perdidos.

### 7.2. Armadilhas Técnicas e Aprendizados da Sessão
1. **Canonicalização Determinística de Chaves (`canonicalJsonStringify`)**: No ecossistema JavaScript/TypeScript, `JSON.stringify` não garante a ordem de propriedades nos objetos. Para assinaturas SHA-256 determinísticas em v2, a função `canonicalJsonStringify` ordena as chaves alfabeticamente de forma recursiva, tornando o hash 100% reproduzível entre browsers e Node.js.
2. **Checksum vs Integridade Estrutural**: Um hash criptográfico valida autenticidade de transporte, mas não valida consistência de domínio. A inclusão da validação de cobertura estrita na fronteira garante que dados corrompidos na origem sejam barrados antes de ingressar no estado da aplicação.
3. **Alinhamento Estrito de Interfaces**: A interface canônica `FormulaTerm` utiliza `metric` (e não `termId`/`metricId`) e `FormulaDefinition` define `unit: FormulaUnit`. O alinhamento rigoroso dos testes e serializadores com as tipagens de `core/types.ts` e `formulas/definition.ts` evitou castings inseguros e assegurou zero erros no compilador TypeScript.

### 7.3. Desfecho dos Gates e Conclusão
A bateria de gates automáticos do Mentor CLI foi executada com 100% de aprovação:
- **Tipos (`npm run typecheck`)**: APROVADO (zero erros de tipagem TypeScript).
- **Lint (`npm run lint`)**: APROVADO (zero violações ESLint).
- **Testes (`npm run test:run`)**: APROVADO (suíte completa 100% verde em 191.0s).
- **Build (`npm run build`)**: APROVADO (geração de bundle Vite de produção sem erros em 39.7s).
- **Validação Manual**: Dispensada com base no perfil enxuto do projeto (módulo analítico de laboratório).

Todos os 8 critérios de aceite foram evidenciados com código 0 no Mentor CLI e a fatia E1 cumpre integralmente os requisitos para encerramento.

---
name: contratos-de-api
description: Metodologia de contratos tipados para APIs e fronteiras internas, com validação adequada ao contexto e mocks determinísticos quando úteis.
---

# Habilidade · Contratos de API e Fronteiras de Módulos

Esta habilidade orienta como transformar requisitos em contratos explícitos entre partes de um sistema. Para APIs HTTP, use as seções de API Design-First e desenvolvimento paralelo. Para aplicações sem servidor, escolha as fronteiras internas que precisam de contrato; não crie uma API artificial.

---

## 1. O Princípio do Contrato Primeiro (API Design-First)

Quando um requisito funcional envolve interface e servidor, a primeira fatia de entrega deve ser o **Contrato Compartilhado**, nunca a implementação completa de uma das pontas.

```
                  ┌───────────────────────────────┐
                  │ Requisito Funcional (ex: RF-1)│
                  └───────────────┬───────────────┘
                                  ▼
                  ┌───────────────────────────────┐
                  │   Fatia 1: Contrato Tipado    │
                  │ (Schemas Zod / Types / DTOs)  │
                  └───────┬───────────────┬───────┘
                          │               │
            ┌─────────────┴─────┐   ┌─────┴─────────────┐
            ▼                   ▼   ▼                   ▼
    ┌───────────────┐   ┌────────────────┐      ┌───────────────┐
    │ Frontend      │   │ Mock Service / │      │ Backend       │
    │ (Telas/Hooks) │   │ Fake Adapter   │      │ (Rotas/Banco) │
    └───────────────┘   └────────────────┘      └───────────────┘
```

---

## 2. Estrutura do Contrato Compartilhado

Defina as entradas (Request), saídas (Response), parâmetros e erros em um módulo isolado compartilhado:

```typescript
// src/contratos/relatorios.ts (ou packages/contratos)
import { z } from 'zod'

// 1. Schema de Entrada (Request)
export const ExportarRelatorioQuerySchema = z.object({
  data_inicio: z.string().datetime(),
  data_fim: z.string().datetime(),
  formato: z.enum(['csv', 'xlsx', 'pdf']).default('csv'),
  incluir_cancelados: z.boolean().default(false),
})
export type ExportarRelatorioQuery = z.infer<typeof ExportarRelatorioQuerySchema>

// 2. Schema de Saida (Response de Sucesso)
export const RelatorioGeradoResponseSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['processando', 'concluido', 'falhou']),
  url_download: z.string().url().nullable(),
  total_registros: z.number().int().nonnegative(),
  gerado_em: z.string().datetime(),
})
export type RelatorioGeradoResponse = z.infer<typeof RelatorioGeradoResponseSchema>
```

---

## 3. Padronização de Erros (RFC 7807 · Problem Details)

Toda API deve responder erros seguindo uma estrutura previsível, com tipos literais para que o Frontend possa tratar mensagens específicas sem inspecionar strings livres:

```typescript
export const ErroPadraoSchema = z.object({
  type: z.string().url().default('about:blank'),
  title: z.string(),
  status: z.number().int(),
  detail: z.string(),
  instance: z.string().optional(),
  code: z.string(), // ex: "USUARIO_NAO_ENCONTRADO", "SALDO_INSUFICIENTE"
  invalid_params: z.array(z.object({
    name: z.string(),
    reason: z.string(),
  })).optional(),
})
export type ErroPadrao = z.infer<typeof ErroPadraoSchema>
```

---

## 4. Desenvolvimento de Frontend com Mocks Determinísticos

O Frontend consome uma interface de cliente de API (`ApiClient`) que possui duas implementações:
1. `HttpApiClient`: chama os endpoints reais via fetch/axios.
2. `MockApiClient`: responde dados falsos determinísticos sem necessidade de backend rodando.

```typescript
// Exemplo de Mock Handler para testes e desenvolvimento do Frontend
export const mockRelatorioResponse: RelatorioGeradoResponse = {
  id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  status: 'concluido',
  url_download: 'https://storage.exemplo.com/relatorios/2026-09-02.csv',
  total_registros: 142,
  gerado_em: '2026-09-02T14:00:00Z',
}
```

---

## 5. Roteiro de Execução de Tarefas em Paralelo

1. **Fatia 1 (Contrato)**: Criar os schemas Zod/TypeScript e os mocks em `src/contratos/`.
2. **Fatia 2 (Frontend)**: Construir a tela e o hook integrados ao `MockApiClient`, cobrindo os 4 estados de UI.
3. **Fatia 3 (Backend)**: Construir o controller, validação com Zod e persistência real no banco de dados.
4. **Fatia 4 (Integração)**: Apontar o Frontend para o `HttpApiClient` e rodar testes de ponta a ponta (E2E/Smoke).

---

## 6. Contratos em Fronteiras Internas

Use esta seção quando a mudança atravessar módulos ou processos mesmo que não exista API ou backend.

1. **Localize a fronteira real.** Exemplos incluem UI→domínio, domínio→serviço/repositório, aplicação→persistência, mensagens para worker e importação/exportação de arquivos. Defina entradas, saídas, erros, invariantes e quem é dono do contrato somente onde essa separação reduz acoplamento ou protege compatibilidade.
2. **Escolha o nível de verificação.** Tipos estáticos podem bastar entre módulos compilados juntos. Dados importados, persistidos por versões anteriores, vindos de rede ou atravessando um limite de execução precisam de validação em tempo de execução adequada ao risco. Versione mensagens e formatos persistidos quando produtores e consumidores puderem evoluir em tempos diferentes.
3. **Mantenha uma fonte de verdade.** Compartilhe tipos/schema quando há consumidores independentes; evite duplicar DTOs ou criar camadas de contrato sem necessidade. Teste o comportamento público na fronteira e use fakes determinísticos para dependências quando isso simplificar o teste.
4. **Não imponha ferramenta por padrão.** Zod, OpenAPI, mocks HTTP e DTOs de servidor são opções para contextos que os justificam. Um projeto sem backend não precisa adicionar essas ferramentas para ter contratos úteis entre seus módulos.

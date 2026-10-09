# TypeScript          Tipos do app e ferramentas · ~5.9.3

## Decidido
- `tsconfig.json` é o projeto raiz e referencia `tsconfig.app.json` e `tsconfig.node.json`; ambos usam `strict` e `noEmit`. O Vite compila o app.
- O app usa `jsx: react-jsx`, `moduleResolution: bundler` e aliases `@/`, `@assets/`, `@components/`, `@utils/` e `@shell-optional-features` em `tsconfig.app.json`.
- Com `verbatimModuleSyntax`, imports usados só como tipo são escritos com `import type`.
- A convenção flexível observada e aprovada é `interface` para formatos de objeto e `type` para uniões, aliases e tipos derivados. Exceções cabem quando a composição do tipo justificar.
- Contratos compartilhados ficam em `src/types/`; lógica de domínio permanece em `src/utils/` ou hooks/services segundo seu papel. Identificadores e comentários em inglês; textos de UI em português via `UI_LABELS` (ADR-001).
- `unknown` aparece em fronteiras de validação e erros. Não encontrei tipos `any` em `src/`. Há assertions em leituras do IndexedDB e em partes do parse de JSON; assertion não verifica dados em runtime.

## Por quê
- Os project references separam as opções do código browser das ferramentas Node/Vite sem emitir JavaScript pelo `tsc`.
- A distinção entre `interface` e `type` acompanha a forma atual dos contratos (`src/types/routing.ts`, `src/types/routeExport.ts`) e permanece flexível para tipos derivados.

## Não usamos
- `any` não faz parte do padrão atual do app. Quando o valor começa sem forma confiável, preserve `unknown` e valide antes de usá-lo.
- Emissão do app pelo TypeScript: `noEmit` está ativo; Vite faz o build.

## Exemplo curto
```ts
export interface LatLng { lat: number; lng: number }
export type ParseResult = { ok: true; point: LatLng } | { ok: false; error: string };
```

## Revisar quando
- TypeScript mudar de versão principal, os project references/aliases forem reorganizados, ou ADR-001 mudar a fronteira entre idioma do código e textos de UI.

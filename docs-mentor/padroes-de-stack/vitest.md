# Vitest + Testing Library          Testes do app · Vitest ^4.1.11 / Testing Library ^16.3.0

## Decidido
- `vite.config.ts` define `globals: true`, ambiente padrão `jsdom`, `NODE_ENV: test`, `src/setupTests.ts` e nomes estáveis para CSS Modules.
- Os testes do app ficam em `src/__tests__/`, espelhando `src/`, com nomes `.test.ts` ou `.test.tsx`. `npm test` executa `vitest run`.
- Componentes usam `@testing-library/react` e `@testing-library/jest-dom`; `setupTests.ts` limpa o DOM após cada teste e fornece polyfills mínimos de APIs que jsdom não implementa (crypto, File/Blob, matchMedia e object URLs).
- Testes que exercitam IndexedDB importam `fake-indexeddb/auto` no próprio arquivo; não é carregado globalmente pelo setup.
- Testes de componentes que importam Leaflet substituem `leaflet` e seus CSS por mocks locais quando a API real do mapa não é o objeto do teste.
- `fireEvent` aparece como forma de interação. `@testing-library/user-event` não está instalado; `react-select-event` está declarado, mas não encontrei importações nos testes do app. Nenhum dos dois é requisito do padrão atual.

## Por quê
- `jsdom` permite renderizar e consultar o DOM no ambiente Vitest; o setup cobre apenas as APIs do navegador que faltam e são exercitadas pelos testes.
- O fake de IndexedDB é ativado apenas nos testes de persistência, sem impor configuração de banco aos demais testes.

## Não usamos
- Ambiente `node` como padrão dos testes do app: a configuração vigente usa `jsdom` e não há anotação por arquivo encontrada.
- `user-event` ou `react-select-event` como convenção obrigatória; a presença de uma dependência não prova uso nos testes atuais.

## Exemplo curto
```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, vi } from "vitest";

const save = vi.fn();
render(<button onClick={save}>Salvar</button>);
fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
expect(save).toHaveBeenCalledOnce();
```

## Revisar quando
- Vitest/Testing Library mudar de versão principal, `vite.config.ts` mudar o ambiente/setup, ou os testes passarem a depender de APIs de browser diferentes.

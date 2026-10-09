# React          Interface do produto · ^18.2.0

## Decidido
- A entrada usa `createRoot` e `StrictMode` em `src/main.tsx`; `App` compõe provider, rotas e shells (`src/App.tsx`, ADR-003).
- Componentes funcionais e hooks são a forma usada no app. Estado de tela fica perto da página/componente; lógica de domínio fica em hooks de feature ou funções puras quando aplicável.
- O estado compartilhado atual entre telas usa Context e hook próprio (`DeliverySettingsContext`/`useDeliverySettings`). Não presumir que toda preferência exige Context.
- O fluxo complexo do Meu roteiro usa `useReducer` por meio de `useRouteBuilder`, com reducer de domínio separado (`routeBuilderReducer`).
- `useEffect` conecta componentes a sistemas externos; quando instala mapa, listener ou timer, o cleanup remove esses recursos (ex.: `RouteMap`).
- Elementos de listas recebem `key`; listas de domínio usam chaves como `manifest.id`, `route.name` ou `addressKey`. Dados posicionais ainda usam índice onde o código atual o faz.
- Textos de interface ficam em `src/constants/uiLabels.ts` (`UI_LABELS`), em português (ADR-001).
- A composição visual usa shadcn/ui e Tailwind conforme ADR-004 e `docs-mentor/padroes-de-stack/tailwind.md`.
- `useMemo` e `useCallback` aparecem em cálculos derivados e callbacks; `React.memo` não aparece no código atual. Isso descreve o uso existente, não uma regra para memoizar todo componente ou valor.

## Por quê
- `DeliverySettingsContext` compartilha a mesma preferência entre o cabeçalho e telas distantes; os demais estados permanecem locais às features observadas.
- As ADRs resolvem idioma e composição visual; este arquivo não duplica as regras de shadcn/Tailwind.

## Não usamos
- Nenhuma biblioteca de estado global está adotada no app atual. Não adicionar uma como padrão sem avaliar a necessidade e registrar a decisão.
- `React.memo` não é convenção vigente; adotar apenas quando houver motivo medido ou decisão específica.

## Exemplo curto
```tsx
const value = useMemo(() => ({ settings, updateSettings }), [settings, updateSettings]);
return <DeliverySettingsContext.Provider value={value}>{children}</DeliverySettingsContext.Provider>;
```

## Revisar quando
- React mudar de versão principal, ADR-001/003/004 mudar, ou o app adotar outro modelo de estado/composição.

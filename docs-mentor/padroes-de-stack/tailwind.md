# Tailwind CSS          Estilo de toda a UI, com shadcn/Radix (ADR-004) · v4

## Decidido
- Não existe `tailwind.config.js`. O tema mora em `@theme` em `src/styles/global.css`; os valores dos tokens (HSL) seguem em `src/styles/theme.css`.
- Integração pelo plugin `@tailwindcss/vite` em `vite.config.ts`. Não há `postcss.config.js` nem `autoprefixer`.
- `@import 'tailwindcss' source(none)` com `@source` explícito para `src/`, `index.html` e `__utilidades-back-office__/`. Pasta nova com classes Tailwind entra num `@source`.
- Classe própria do projeto é `@utility` em `src/styles/components.css`, importado sem `layer()`.
- Animações de componentes (`animate-in`, `fade-in-0`...) vêm de `tw-animate-css`.
- Tema escuro por `[data-theme="dark"]` no ancestral (`@custom-variant dark`).
- Botões mantêm `cursor: pointer` por um trecho de compatibilidade em `global.css`.
- Espaço entre irmãos com margem própria: `flex`/`grid` + `gap-*`, não `space-y/x-*`.

## Por quê
- Nomes de escala mudaram do v3 para o v4. Escreva o nome do v4: `shadow-xs` (era `shadow-sm`), `shadow-sm` (era `shadow`), `rounded-xs`, `blur-sm` (era `blur`), `outline-hidden` (era `outline-none`), `ring-3` (era `ring`), `shrink-0`/`grow`, `z-400` em vez de `z-[400]`, `wrap-break-word`.
- `space-y-*` agora põe margem embaixo de cada filho, menos o último. Filho com `mt-*`/`mb-*` próprio soma ou briga com ela; no v3 o `space` anulava a margem do filho. Por isso `gap`.
- CSS sem camada (`leaflet.css`, `markerIcon.css`) vence qualquer utilitário. Ficou assim de propósito: no v3 o CSS do Leaflet já vencia, por carregar depois. Para um utilitário mandar num elemento do Leaflet, use `!` (`bg-red-500!`).
- `text-xs`/`text-sm` definem altura de linha como proporção; filho com `text-[11px]` herda a proporção, não os px. Diferença de 1 a 2px em relação ao v3, aceita.
- `hover:` só reage em aparelho com ponteiro (`@media (hover: hover)`): no celular o hover não fica preso depois do toque.
- Precisa de Chrome 111+, Safari 16.4+ e Firefox 128+.

## Não usamos
- `tailwind.config.js` com `@config`: modo de compatibilidade, reintroduz o idioma do v3.
- `@tailwindcss/postcss`: o build é todo Vite.
- `tailwindcss-animate`: plugin JS do v3; o shadcn indica `tw-animate-css`.
- Detecção automática de fontes: varreria `.mentor-saidas/` e `romaneios/`.

## Exemplo curto
```css
@utility app-frame {
  max-inline-size: var(--app-frame-max-w);
  margin-inline: auto;
}
```
```tsx
<div className="flex flex-col gap-1">  {/* não: space-y-1 com filho mb-1 */}
```

## Revisar quando
- shadcn mudar os tokens para `oklch` ou o projeto adotar o `@theme inline` do guia v4 do shadcn.
- Sair uma versão maior do Tailwind, ou o Leaflet ganhar CSS em camada.

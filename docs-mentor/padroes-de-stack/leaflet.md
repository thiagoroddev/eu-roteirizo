# Leaflet          Mapa interativo · ^1.9.4

## Decidido
- O app integra Leaflet diretamente, sem wrapper React: `RouteMap` cria `L.map` em `useEffect`, guarda mapa e camadas em refs, e remove o mapa e limpa as refs do mapa e do overlay no cleanup.
- O mapa usa `L.tileLayer`, grupos de camadas para marcadores e overlays, `L.marker` para pontos e `L.polyline`/camadas vetoriais para traçados. Caminhos usam `preferCanvas`; `divIcon` continua sendo DOM.
- Eventos registrados com `map.on` são removidos com o mesmo handler em `map.off` no cleanup do efeito.
- Marcadores do produto são SVG embrulhados por `L.divIcon` em `src/utils/markers/markerIcon.ts`; a camada CSS própria neutraliza o fundo/borda padrão do Leaflet. Semântica visual segue ADR-008.
- `leaflet/dist/leaflet.css` é importado no componente do mapa; CSS específico dos ícones fica junto ao módulo de marcadores, sem camada Tailwind (ver `tailwind.md`).
- `react-leaflet` ^4.2.1 permanece instalado, mas não encontrei import nem uso no app. O mapa principal usa Leaflet diretamente; esta observação não remove nem altera a dependência.

## Por quê
- O mapa é controlado pela página e redesenha camadas a partir do estado/props; a integração imperativa e seu cleanup ficam concentrados em `RouteMap`.
- ADR-008 decide semântica dos marcadores e `L.divIcon`; não decide adoção de `react-leaflet`.

## Não usamos
- `react-leaflet` não é usado pelo código atual, apesar de estar declarado como dependência. Não introduzir `MapContainer`/hooks do wrapper sem decisão e revisão do ciclo de vida com o mapa existente.

## Exemplo curto
```tsx
useEffect(() => {
  const map = L.map(container, options);
  const markers = L.layerGroup().addTo(map);
  return () => map.remove();
}, []);
```

## Revisar quando
- Leaflet mudar de versão principal, o mapa migrar para `react-leaflet`, ou ADR-008/estratégia de tiles mudar.

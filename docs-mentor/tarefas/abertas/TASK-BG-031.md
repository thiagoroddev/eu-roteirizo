# TASK-BG-031 · Exportar no JSON do roteiro os tempos de entrega ativos da preferência global

## Pedido

O mantenedor quer que o laboratório carregue automaticamente, do JSON exportado pelo app normal, os parâmetros usados no roteiro, e pediu que o JSON passe a trazer o que o app configura e ainda não vai no arquivo. "O laboratório não pode ser limitado pelo app": parâmetros só do laboratório continuam do laboratório.

## Diagnóstico baseado no código

- O app deixa o usuário configurar só dois parâmetros, na engrenagem global (RF-007.2): tempo base de entrega e tempo por pacote adicional (`src/services/deliverySettings.ts`, `DeliverySettings = Pick<RoutingConfig, "deliveryBaseSeconds" | "deliveryPerPackageSeconds">`). Velocidades de caminhada e de veículo e o raio automático são padrões do código (`DEFAULT_ROUTING_CONFIG`, `src/types/routing.ts`).
- A tela estima com `estimateConfig = { ...builderState.config, ...deliverySettings }` (`src/pages/MapPage.tsx:183`).
- A exportação grava `toPlannedRoute(builderState)` (`MapPage.tsx:1223`), cuja `config` é a do roteiro, **sem** a preferência global. Se o usuário mudou a engrenagem, o JSON leva os valores antigos ou os padrões.
- Os seis JSONs do corpus (`__utilidades-back-office__/romaneios/**`) trazem exatamente os padrões do código; pelo arquivo não é possível saber se a engrenagem estava diferente.
- Contraria o critério do RF-36: "Exportar gera JSON versionado com dados suficientes para reconstruir o roteiro".
- Registrado como achado classe 4 na TASK-BG-030.

## Plano

- `[MODIFY] src/services/routeExport.ts`: helper puro que devolve o `PlannedRoute` de exportação com a preferência global sobreposta à `config` (mesma regra da tela), reutilizado pela exportação.
- `[MODIFY] src/types/routeExport.ts`: campo opcional `configSource?: "active-settings"` em `ExportedRouteMeta`, para o laboratório distinguir exportação nova (tempos ativos comprovados) de arquivo antigo (config do roteiro, possivelmente desatualizada).
- `[MODIFY] src/pages/MapPage.tsx`: `handleExportRoute` usa o helper com `deliverySettings` e grava o marcador no `meta`.
- `[MODIFY] src/__tests__/services/routeExport.test.ts`: helper sobrepõe só os dois tempos; marcador preservado no payload; payload antigo sem marcador continua válido em `parseAndValidateRouteJson`; round-trip de importação no app inalterado.

Critérios, riscos e proporcionalidade estão no JSON da tarefa.

## O que não entra

- Nenhuma mudança de schema (`schema`/`version` continuam v1), de banco ou de cálculo no app.
- Não se exporta resultado de estimativa do app: o laboratório reavalia o roteiro com o motor dele (decisão de 28/09 na TASK-BG-028).
- O mapeamento desses parâmetros para a bancada do laboratório pertence às filhas da TASK-BG-028.

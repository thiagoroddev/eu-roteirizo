/**
 * Leitura da rota pronta: ruas que voltam e paradas que o traço cruza sem parar.
 * O botão copia o mesmo Markdown que entra no dossiê.
 */
import React, { useMemo, useState } from "react";
import { Copy, Check } from "lucide-react";
import type { LabRunAttempt } from "../../core/manifest";
import type { Scenario } from "../../core/types";
import { resolveOperatorRouteAnchorsParameters } from "../../algorithms/operatorRouteAnchors";
import { buildRouteReadingFromAttempt, DEFAULT_DOOR_PASS_METERS, formatDelta, formatRouteReading, mergeStoredDeltas, type RouteReading } from "../../core/routeReading";
import { copyToClipboard } from "../exportUtils";

export interface RouteReadingPanelProps {
  readonly scenario: Scenario;
  readonly attempt: LabRunAttempt;
  readonly className?: string;
}

const readingOf = (attempt: LabRunAttempt, scenario: Scenario): RouteReading | null => {
  const doorMeters = attempt.recipeId === "operator-route-anchors-v1"
    ? resolveOperatorRouteAnchorsParameters(attempt.recipeSnapshot?.parameters).maxWalkFromStopMeters
    : DEFAULT_DOOR_PASS_METERS;
  const rebuilt = buildRouteReadingFromAttempt(attempt, scenario, { doorMeters });
  if (!rebuilt) return attempt.routeReading ?? null;
  return mergeStoredDeltas(rebuilt, attempt.routeReading);
};

export const RouteReadingPanel: React.FC<RouteReadingPanelProps> = ({ scenario, attempt, className = "" }) => {
  const [copied, setCopied] = useState(false);
  const reading = useMemo(() => readingOf(attempt, scenario), [attempt, scenario]);
  if (!reading) return null;

  const deltaClass = (seconds: number | null): string => {
    if (seconds === null || !Number.isFinite(seconds)) return "text-muted-foreground";
    if (seconds < -0.5) return "text-emerald-700 dark:text-emerald-400 font-medium";
    if (seconds > 0.5) return "text-amber-700 dark:text-amber-400";
    return "text-foreground";
  };

  return (
    <section className={`rounded-lg border border-border bg-card ${className}`}>
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border">
        <div>
          <h3 className="text-xs font-semibold text-foreground">Leitura da rota</h3>
          <p className="text-[11px] text-muted-foreground">
            Porta até {reading.doorMeters} m; âncora até {reading.anchorMeters} m. Antecipar uma parada que já existe mexe só no tempo de veículo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void copyToClipboard(formatRouteReading(reading)).then((ok) => {
              if (!ok) return;
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            });
          }}
          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer shrink-0"
          title="Copiar a leitura da rota em Markdown"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
          <span>{copied ? "Copiado!" : "Copiar leitura"}</span>
        </button>
      </div>

      <div className="max-h-[440px] overflow-y-auto p-3 space-y-3 text-xs">
        <div>
          <h4 className="font-medium text-foreground mb-1">Limite da busca</h4>
          {reading.searchLines.length === 0 ? (
            <p className="text-muted-foreground">A receita não registrou avaliações, melhorias nem teto.</p>
          ) : (
            <ul className="space-y-0.5 text-foreground">
              {reading.searchLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h4 className="font-medium text-foreground mb-1">Ruas que reaparecem</h4>
          {reading.streets.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma rua aparece em mais de um trecho.</p>
          ) : (
            <table className="w-full text-left">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="font-medium pr-2">Rua</th>
                  <th className="font-medium pr-2">Trechos</th>
                  <th className="font-medium pr-2 text-right">Continua</th>
                  <th className="font-medium text-right">Volta</th>
                </tr>
              </thead>
              <tbody>
                {reading.streets.map((street) => (
                  <tr key={street.name} className="border-t border-border/60">
                    <td className="py-0.5 pr-2">{street.name}</td>
                    <td className="py-0.5 pr-2 font-mono">{street.legs.join(", ")}</td>
                    <td className="py-0.5 pr-2 text-right font-mono">{street.continuations}</td>
                    <td className={`py-0.5 text-right font-mono ${street.returns > 0 ? "text-amber-700 dark:text-amber-400 font-medium" : ""}`}>{street.returns}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-1 text-[11px] text-muted-foreground">Continuação é a rua no trecho seguinte. Retorno é a rua que some e volta. O retorno é o indício.</p>
        </div>

        <div>
          <h4 className="font-medium text-foreground mb-1">Passou sem parar</h4>
          {reading.geometry === "ausente" ? (
            <p className="text-muted-foreground">Sem polilinha nos trechos: não deu para medir passagem.</p>
          ) : reading.passes.length === 0 ? (
            <p className="text-muted-foreground">
              Nenhuma parada ainda não atendida fica perto do traçado.
              {reading.closestPendingDoorMeters !== null && Number.isFinite(reading.closestPendingDoorMeters)
                ? ` A porta mais próxima ficou a ${Math.round(reading.closestPendingDoorMeters)} m.`
                : ""}
            </p>
          ) : (
            <table className="w-full text-left">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="font-medium pr-2">Trecho</th>
                  <th className="font-medium pr-2">Parada</th>
                  <th className="font-medium pr-2 text-right">Porta</th>
                  <th className="font-medium pr-2 text-right">Âncora</th>
                  <th className="font-medium text-right">Se antecipar</th>
                </tr>
              </thead>
              <tbody>
                {reading.passes.map((pass) => (
                  <tr key={`${pass.leg}-${pass.stopId}`} className="border-t border-border/60">
                    <td className="py-0.5 pr-2 font-mono">{pass.leg}</td>
                    <td className="py-0.5 pr-2">
                      {pass.label}
                      <span className="text-muted-foreground"> {pass.byDoor ? "porta" : ""}{pass.byDoor && pass.byAnchor ? " e " : ""}{pass.byAnchor ? "âncora" : ""}</span>
                    </td>
                    <td className="py-0.5 pr-2 text-right font-mono">{pass.doorMeters === null ? "—" : `${Math.round(pass.doorMeters)} m`}</td>
                    <td className="py-0.5 pr-2 text-right font-mono">{Number.isFinite(pass.anchorMeters) ? `${Math.round(pass.anchorMeters)} m` : "—"}</td>
                    <td className={`py-0.5 text-right font-mono ${deltaClass(pass.vehicleDeltaSeconds)}`}>{formatDelta(pass.vehicleDeltaSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div>
          <h4 className="font-medium text-foreground mb-1">Grupo na primeira passagem</h4>
          {reading.geometry === "ausente" ? (
            <p className="text-muted-foreground">Sem polilinha nos trechos: não deu para medir o grupo.</p>
          ) : (reading.clusters ?? []).length === 0 ? (
            <p className="text-muted-foreground">Nenhum trecho cobre duas âncoras ainda não atendidas.</p>
          ) : (
            <>
              <table className="w-full text-left">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="font-medium pr-2">Trecho</th>
                    <th className="font-medium pr-2">Paradas</th>
                    <th className="font-medium text-right">Delta do grupo</th>
                  </tr>
                </thead>
                <tbody>
                  {(reading.clusters ?? []).map((cluster) => (
                    <tr key={`${cluster.leg}-${cluster.stopIds.join("-")}`} className="border-t border-border/60">
                      <td className="py-0.5 pr-2 font-mono align-top">{cluster.leg}</td>
                      <td className="py-0.5 pr-2">{cluster.labels.join("; ")}</td>
                      <td className={`py-0.5 text-right font-mono align-top ${deltaClass(cluster.vehicleDeltaSeconds)}`}>{formatDelta(cluster.vehicleDeltaSeconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[11px] text-muted-foreground">Uma parada sozinha pode dar 0 s e o grupo ainda assim economizar: a volta à rua some só quando todas saem de lá.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

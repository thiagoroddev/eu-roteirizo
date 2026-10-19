import type { LabRunAttempt } from "../../core/manifest";
import { formatObservedTravelSeconds, summarizeObservedTravelCalibration } from "../../core/observedTravelComparison";
import type { ObservedTravelPath } from "../../core/types";

export interface ObservedTravelCalibrationProps {
  readonly attempts: readonly LabRunAttempt[];
  readonly observedTravelPaths?: readonly ObservedTravelPath[];
}

const formatContext = (value: string | undefined): string => (value === undefined ? "Não informado" : value.length === 0 ? "Em branco" : value);
const formatPercent = (value: number): string => `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value)}%`;

export const ObservedTravelCalibration = ({ attempts, observedTravelPaths = [] }: ObservedTravelCalibrationProps) => {
  const summary = summarizeObservedTravelCalibration(attempts, observedTravelPaths);
  const measurementCount = observedTravelPaths.reduce((count, path) => count + path.samples.length, 0);

  return (
    <section aria-label="Calibração com tempos observados" className="rounded-lg border border-sky-500/30 bg-card p-4 space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Calibração com tempos observados</h3>
        <p className="mt-1 text-xs text-muted-foreground">Comparação descritiva por tentativa, fora do ranking operacional. As anotações de perfil e condições são manuais e não comprovam GPS.</p>
      </div>

      {measurementCount === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhum tempo observado registrado para comparar.</p>
      ) : summary.attempts.length === 0 ? (
        <p className="text-xs text-muted-foreground">Há medições, mas nenhuma tentativa de solver concluída para comparar.</p>
      ) : summary.attempts.every((attempt) => attempt.matchedLegCount === 0) ? (
        <p className="text-xs text-muted-foreground">Nenhuma geometria da tentativa coincide com um trecho observado e comprovado pela rede.</p>
      ) : (
        <div className="space-y-3">
          {summary.attempts.map((attempt) => (
            <article key={attempt.attemptId} className="rounded-md border border-border/70 bg-muted/20 p-3 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-xs font-semibold text-foreground">{attempt.recipeName}</h4>
                <span className="text-[11px] text-muted-foreground">
                  {attempt.matchedLegCount} / {attempt.totalLegCount} trechos com correspondência
                </span>
              </div>

              {attempt.matchedLegCount === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma geometria da tentativa coincide com um trecho observado e comprovado pela rede.</p>
              ) : (
                <div className="space-y-2">
                  {attempt.cohorts.map((cohort) => (
                    <div key={JSON.stringify([cohort.vehicleProfile ?? null, cohort.conditionsNotes ?? null])} className="rounded border border-border/60 bg-background/60 p-2 text-xs">
                      <p className="font-medium text-foreground">
                        Perfil: {formatContext(cohort.vehicleProfile)} · Condições: {formatContext(cohort.conditionsNotes)}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        {cohort.geometryCount} geometrias distintas · {cohort.sampleCount} medições · de {new Date(cohort.earliestObservedAt).toLocaleDateString("pt-BR")} a{" "}
                        {new Date(cohort.latestObservedAt).toLocaleDateString("pt-BR")}
                      </p>
                      {cohort.meanAbsoluteErrorSeconds === null || cohort.meanAbsolutePercentageError === null ? (
                        <p className="mt-1 text-amber-700 dark:text-amber-300">Amostra insuficiente para MAE/MAPE: são necessárias 2 geometrias distintas na mesma coorte.</p>
                      ) : (
                        <p className="mt-1 font-medium text-foreground">
                          MAE: {formatObservedTravelSeconds(cohort.meanAbsoluteErrorSeconds)} · MAPE: {formatPercent(cohort.meanAbsolutePercentageError)}
                        </p>
                      )}
                    </div>
                  ))}
                  <details className="text-[11px] text-muted-foreground">
                    <summary className="cursor-pointer">Geometrias correspondentes ({attempt.matchedFingerprints.length})</summary>
                    <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto pl-4">
                      {attempt.matchedFingerprints.map((fingerprint) => (
                        <li key={fingerprint} className="break-all font-mono">
                          {fingerprint}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

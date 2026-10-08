/**
 * core/formatDuration.ts - Formatador de duração único do laboratório (TASK-BG-066, fatia A do épico BG-062).
 *
 * Ponto de verdade único, consumido pelo dossiê (exportReport), pelo card (ComparisonTable) e pelas views
 * (StepNavigator, LegInspector, labMapPopups). Antes havia 5 cópias divergentes: umas mostravam só minutos
 * ("3 min"), outras minuto+segundo ("2min 44s") com arredondamento quebrado ("2min 60s" / "3h 60min").
 *
 * Arredonda a partir de segundos inteiros, então o segundo nunca vira 60 e a hora nunca vira 60 min.
 * Abaixo de 1 h mostra segundos ("2min 44s"); a partir de 1 h arredonda para o minuto ("4h 0min").
 */
export function formatDuration(seconds?: number | null): string {
  if (seconds === undefined || seconds === null || Number.isNaN(seconds) || !Number.isFinite(seconds)) return "—";

  const total = Math.round(seconds);
  if (total < 60) return `${total} s`;

  if (total < 3600) {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return s > 0 ? `${m}min ${s}s` : `${m} min`;
  }

  const totalMinutes = Math.round(total / 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${m}min`;
}

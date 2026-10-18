/**
 * browser/components/TimeCostsPanel.tsx - Custos do A* por tempo em Ajustes do Motor (TASK-RF-101).
 *
 * Um controle (faixa e número) por valor do catálogo `providers/timeCostSettings.ts`, em grupos. O grupo
 * Avançado (forma da curva, ângulos e proteções) começa recolhido. O painel trabalha só com os parciais:
 * valor igual ao padrão sai das premissas.
 */

import { useState } from "react";
import { ChevronDown, ChevronRight, HelpCircle, TriangleAlert } from "lucide-react";
import { DEFAULT_TIME_COSTS } from "../../providers/timeAwareAStar";
import {
  TIME_COST_GROUP_LABELS,
  TIME_COST_SETTINGS,
  getTimeCostValue,
  resolveTimeCosts,
  setTimeCostValue,
  type TimeCostGroup,
  type TimeCostSetting,
  type TimeCostsInput,
} from "../../providers/timeCostSettings";

export interface TimeCostsPanelProps {
  readonly value: TimeCostsInput | undefined;
  readonly onChange: (next: TimeCostsInput | undefined) => void;
}

const MAIN_GROUPS: readonly TimeCostGroup[] = ["speed", "turn", "uTurn", "signal"];

const unitSuffix = (unit: TimeCostSetting["unit"]): string => (unit === "" ? "" : unit === "°" ? "°" : ` ${unit}`);
const format = (value: number, unit: TimeCostSetting["unit"]): string => `${Number(value.toFixed(3))}${unitSuffix(unit)}`;

function TimeCostRow({ setting, value, onChange }: { readonly setting: TimeCostSetting; readonly value: number; readonly onChange: (value: number) => void }) {
  const id = `time-cost-${setting.key.replace(".", "-")}`;
  const changed = value !== setting.defaultValue;
  // Rascunho do campo numérico: limitar a cada tecla transformaria o "1" de "120" no mínimo (90).
  const [draft, setDraft] = useState<string | null>(null);
  const parse = (raw: string): number | null => (raw.trim() === "" || !Number.isFinite(Number(raw)) ? null : Number(raw));
  const clamp = (n: number) => Math.min(setting.max, Math.max(setting.min, n));
  const typeValue = (raw: string) => {
    setDraft(raw);
    const n = parse(raw);
    if (n !== null && n >= setting.min && n <= setting.max) onChange(n);
  };
  const leaveField = () => {
    if (draft === null) return;
    const n = parse(draft);
    if (n !== null) onChange(clamp(n));
    setDraft(null);
  };
  return (
    <div data-testid={`time-cost-${setting.key}`} className="space-y-1 rounded-md border border-border/70 bg-card/60 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <label htmlFor={id} className="truncate text-xs font-semibold text-foreground">
            {setting.label}
          </label>
          {setting.osmTag && <code className="shrink-0 rounded bg-muted px-1 text-[10px] text-muted-foreground">{setting.osmTag}</code>}
          <span title={setting.help} className="shrink-0 cursor-help text-muted-foreground">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">{setting.help}</span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {changed && <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">alterado · padrão {format(setting.defaultValue, setting.unit)}</span>}
          <input
            type="number"
            aria-label={`${setting.label} (valor)`}
            min={setting.min}
            max={setting.max}
            step={setting.step}
            value={draft ?? value}
            onChange={(e) => typeValue(e.target.value)}
            onBlur={leaveField}
            className="w-20 rounded border border-input bg-background px-1.5 py-0.5 text-right text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
          />
          <span className="w-8 text-[11px] text-muted-foreground">{setting.unit}</span>
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={setting.min}
        max={setting.max}
        step={setting.step}
        value={value}
        onChange={(e) => {
          setDraft(null);
          onChange(clamp(Number(e.target.value)));
        }}
        className="w-full accent-primary"
      />
    </div>
  );
}

export function TimeCostsPanel({ value, onChange }: TimeCostsPanelProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const costs = resolveTimeCosts(value);
  const group = (g: TimeCostGroup) => TIME_COST_SETTINGS.filter((s) => s.group === g);
  const row = (setting: TimeCostSetting) => (
    <TimeCostRow key={setting.key} setting={setting} value={getTimeCostValue(costs, setting.key)} onChange={(v) => onChange(setTimeCostValue(value, setting.key, v))} />
  );

  return (
    <div className="space-y-3" data-testid="time-costs-panel">
      {MAIN_GROUPS.map((g) => (
        <section key={g} className="space-y-1.5" aria-label={TIME_COST_GROUP_LABELS[g]}>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{TIME_COST_GROUP_LABELS[g]}</h3>
          {g === "speed" && (
            <p className="text-[11px] text-muted-foreground">
              Velocidade de cada tipo de via do OSM (padrão residencial {DEFAULT_TIME_COSTS.classSpeedsKmH.residential} km/h). Conversões e semáforos somam à parte.
            </p>
          )}
          {group(g).map(row)}
        </section>
      ))}

      <section className="space-y-1.5" aria-label={TIME_COST_GROUP_LABELS.advanced}>
        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen(!advancedOpen)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
        >
          {advancedOpen ? <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
          {TIME_COST_GROUP_LABELS.advanced}
        </button>
        {advancedOpen && (
          <>
            <p className="flex items-start gap-1.5 rounded-md border border-border bg-muted/40 p-2 text-[11px] text-muted-foreground">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              Forma da curva de conversão, ângulos e proteções. Proteção com peso baixo deixa a busca preferir retorno proibido não mapeado ou via fechada para carro.
            </p>
            {group("advanced").map(row)}
          </>
        )}
      </section>
    </div>
  );
}

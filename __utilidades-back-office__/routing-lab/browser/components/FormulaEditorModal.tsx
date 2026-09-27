/**
 * browser/components/FormulaEditorModal.tsx - Modal de inspeção e edição de fórmula de score.
 */

import { useId, useState, type ReactNode } from "react";
import type { FormulaDefinition } from "../../formulas/definition";
import { PRESET_VEHICLE_DISTANCE, PRESET_TOTAL_DISTANCE, PRESET_MODELED_TIME, PRESET_BALANCED_TIME, PRESET_SPIKE003_HYPOTHESIS } from "../../formulas/presets";
import { validateFormula } from "../../formulas/validate";
import type { OperationalAssumptions } from "../../core/types";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "../../core/types";
import { Sliders, AlertTriangle, Check, CircleHelp, Settings2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FORMULA_METRIC_HELP, FORMULA_METRIC_LABELS, LAB_LABELS, formulaCoefficientUnitLabel, formulaPresetHelp, formulaUnitLabel, localizeFormulaMessage } from "../labels";

function FormulaHelp({ label, buttonText = "Entenda o cálculo", children }: { readonly label: string; readonly buttonText?: string; readonly children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded(!expanded)}
        className="inline-flex min-h-9 items-center gap-2 rounded-md px-1 text-xs font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CircleHelp className="h-4 w-4 shrink-0" aria-hidden="true" />
        {buttonText}
      </button>
      {expanded && (
        <div id={contentId} className="space-y-2 rounded-lg bg-muted p-3 text-xs leading-relaxed text-foreground">
          {children}
        </div>
      )}
    </div>
  );
}

export interface FormulaEditorModalProps {
  readonly isOpen: boolean;
  readonly formula: FormulaDefinition;
  readonly assumptions?: OperationalAssumptions;
  readonly onClose: () => void;
  readonly onSave: (formula: FormulaDefinition, assumptions?: OperationalAssumptions) => void;
}

export const FormulaEditorModal = ({ isOpen, formula, assumptions: initialAssumptions, onClose, onSave }: FormulaEditorModalProps) => {
  const [currentFormula, setCurrentFormula] = useState<FormulaDefinition>(formula);
  const [assumptions, setAssumptions] = useState<OperationalAssumptions>(() => initialAssumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS);
  const [walkingSpeedKmH, setWalkingSpeedKmH] = useState<string>(() => (assumptions.walkingSpeedMps * 3.6).toFixed(1));

  if (!isOpen) return null;

  const validation = validateFormula(currentFormula);
  const labels = LAB_LABELS.FORMULA_EDITOR;

  const handleApplyPreset = (preset: FormulaDefinition) => {
    setCurrentFormula(preset);
  };

  const handleWeightChange = (index: number, newWeight: number) => {
    const updatedTerms = currentFormula.terms.map((t, i) => (i === index ? { ...t, weight: newWeight } : t));
    setCurrentFormula({
      ...currentFormula,
      terms: updatedTerms,
      revision: currentFormula.revision + 1,
    });
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex h-dvh max-h-dvh w-full max-w-3xl flex-col gap-0 rounded-none bg-card p-0 sm:rounded-none">
        <div className="shrink-0 border-b border-border px-6 py-5">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-primary" aria-hidden="true" />
            <DialogTitle className="pr-6 text-base font-bold text-foreground">{labels.TITLE}</DialogTitle>
          </div>
        </div>
        <DialogDescription className="sr-only">Ajuste os pesos dos termos usados para avaliar os resultados.</DialogDescription>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Presets Rápidos */}
          <div>
            <p className="block text-xs font-medium text-foreground mb-1.5">{labels.PRESETS}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleApplyPreset(PRESET_VEHICLE_DISTANCE)}
                className={`px-2.5 py-1 text-xs rounded-md border ${
                  currentFormula.id === PRESET_VEHICLE_DISTANCE.id ? "border-primary bg-primary/10 font-semibold text-primary" : "border-input bg-background hover:bg-muted text-foreground"
                }`}
              >
                Distância Veicular (m)
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset(PRESET_TOTAL_DISTANCE)}
                className={`px-2.5 py-1 text-xs rounded-md border ${
                  currentFormula.id === PRESET_TOTAL_DISTANCE.id ? "border-primary bg-primary/10 font-semibold text-primary" : "border-input bg-background hover:bg-muted text-foreground"
                }`}
              >
                Distância Total: Carro + A Pé (m)
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset(PRESET_MODELED_TIME)}
                className={`px-2.5 py-1 text-xs rounded-md border ${
                  currentFormula.id === PRESET_MODELED_TIME.id ? "border-primary bg-primary/10 font-semibold text-primary" : "border-input bg-background hover:bg-muted text-foreground"
                }`}
              >
                Tempo Modelado (s)
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset(PRESET_BALANCED_TIME)}
                className={`px-2.5 py-1 text-xs rounded-md border ${
                  currentFormula.id === PRESET_BALANCED_TIME.id ? "border-primary bg-primary/10 font-semibold text-primary" : "border-input bg-background hover:bg-muted text-foreground"
                }`}
              >
                Tempo Balanceado (s)
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset(PRESET_SPIKE003_HYPOTHESIS)}
                className={`px-2.5 py-1 text-xs rounded-md border ${
                  currentFormula.id === PRESET_SPIKE003_HYPOTHESIS.id ? "border-primary bg-primary/10 font-semibold text-primary" : "border-input bg-background hover:bg-muted text-foreground"
                }`}
              >
                Hipótese SPIKE-003
              </button>
            </div>
          </div>

          {/* Metadados da Fórmula */}
          <div className="rounded-md bg-muted/40 p-3 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.NAME}</span>
              <span className="font-medium text-foreground">{currentFormula.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.UNIT}</span>
              <span className="font-medium text-foreground">{formulaUnitLabel(currentFormula)}</span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm text-foreground">Os campos são pesos: 1× mantém o valor calculado; 2× dobra sua contribuição. Eles não configuram segundos por entrega ou velocidade.</p>
            <p className="text-xs text-muted-foreground">
              Esta avaliação é compartilhada pelas receitas da rodada: o peso de cada métrica é aplicado ao resultado de cada uma. Este painel não edita uma receita individual.
            </p>
            <FormulaHelp label="Como funciona esta fórmula" buttonText="Como funciona esta fórmula">
              <p>{formulaPresetHelp(currentFormula)}</p>
              <p>Score = soma de (valor calculado de cada métrica × peso) + constante, quando houver. Menor score é melhor dentro da mesma fórmula e de condições comparáveis.</p>
              <p>Não há conversão automática de segundos em metros. O modelo calcula os tempos; a fórmula apenas pondera e soma as parcelas escolhidas.</p>
              <p>
                As receitas atuais que fazem busca escolhem a sequência por distância (a referência histórica usa distância euclidiana). A ordem de importação apenas preserva a sequência de entrada,
                respeitando os extremos. A fórmula avalia a rota depois da busca; trocar para Tempo Modelado ainda não faz essas receitas procurarem a rota mais rápida.
              </p>
              <p>
                Com velocidade constante e as outras parcelas iguais entre rotas, distância e tempo podem dar a mesma ordem de preferência. Com velocidades diferentes, esperas ou agrupamentos, essa
                equivalência deixa de ser garantida.
              </p>
              <p>
                Os padrões descritos nos termos pertencem ao avaliador atual do laboratório. Parâmetros de atendimento configurados no app ainda não são aplicados automaticamente aqui. Tempo modelado
                como objetivo padrão e configuração desses parâmetros estão planejados para as próximas fatias.
              </p>
            </FormulaHelp>
          </div>

          {/* Termos e Coeficientes */}
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-foreground">{labels.TERMS}</h3>
            <div className="space-y-3">
              {currentFormula.terms.map((term, index) => (
                <div key={term.metric} className="space-y-2 rounded-lg border border-input bg-background p-3 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-foreground">{(FORMULA_METRIC_LABELS as Record<string, { label: string; unit: string } | undefined>)[term.metric]?.label ?? term.metric}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {labels.METRIC_UNIT} {(FORMULA_METRIC_LABELS as Record<string, { label: string; unit: string } | undefined>)[term.metric]?.unit ?? formulaUnitLabel(currentFormula)}
                      </div>
                      <details className="text-[11px] text-muted-foreground">
                        <summary className="cursor-pointer">{labels.TECHNICAL_KEY}</summary>
                        <code className="break-all">{term.metric}</code>
                        {term.unitLabel && (
                          <p>
                            {labels.COEFFICIENT_UNIT} {formulaCoefficientUnitLabel(term.unitLabel)}. Este metadado não define a unidade do peso nem configura o modelo físico.
                          </p>
                        )}
                      </details>
                    </div>
                    <div className="shrink-0 space-y-1">
                      <span className="block text-[11px] text-muted-foreground">Peso (×)</span>
                      <label htmlFor={`term-weight-${index}`} className="sr-only">
                        {labels.WEIGHT} {(FORMULA_METRIC_LABELS as Record<string, { label: string; unit: string } | undefined>)[term.metric]?.label ?? term.metric}
                      </label>
                      <input
                        id={`term-weight-${index}`}
                        type="number"
                        step="0.1"
                        min="0"
                        value={Number.isFinite(term.weight) ? term.weight : ""}
                        aria-invalid={!Number.isFinite(term.weight) || term.weight < 0}
                        aria-describedby={!validation.isValid ? "formula-validation-errors" : undefined}
                        onChange={(e) => handleWeightChange(index, e.target.value.trim() === "" ? NaN : Number(e.target.value))}
                        className="w-20 rounded border border-input bg-background px-2 py-1 text-right font-mono text-xs text-foreground focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  </div>
                  <FormulaHelp label={`Sobre ${(FORMULA_METRIC_LABELS as Record<string, { label: string; unit: string } | undefined>)[term.metric]?.label ?? term.metric}`}>
                    {(
                      (FORMULA_METRIC_HELP as Record<string, readonly string[] | undefined>)[term.metric] ?? [
                        "Métrica sem explicação cadastrada. Consulte o modelo que produz este valor antes de interpretar seu peso.",
                      ]
                    ).map((paragraph: string) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </FormulaHelp>
                </div>
              ))}
            </div>
          </div>

          {/* Premissas Operacionais da Vida Real (Calibração do Tempo) */}
          <details className="rounded-lg border border-border bg-muted/20 p-3 space-y-3 group">
            <summary className="font-semibold text-foreground text-xs cursor-pointer flex items-center justify-between list-none">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Premissas Operacionais da Vida Real (Calibração do Tempo)</span>
              </div>
              <span className="text-[10px] text-primary group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Estes parâmetros físicos calibram a simulação do tempo gasto no mundo real (condução, caminhada, manobras e atendimento). Ao calibrar estes valores, o tempo total estimado espelhará a
              sua velocidade e ritmo de entregas.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor="assumption-veh-speed" className="block text-[11px] font-medium text-foreground mb-1">
                  Velocidade Média do Carro (km/h):
                </label>
                <input
                  id="assumption-veh-speed"
                  type="number"
                  min="5"
                  max="120"
                  value={assumptions.vehicleSpeedKmH ?? 25}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val > 0) setAssumptions((prev) => ({ ...prev, vehicleSpeedKmH: val }));
                  }}
                  className="w-full rounded border border-input bg-background px-2.5 py-1 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label htmlFor="assumption-walk-speed" className="block text-[11px] font-medium text-foreground mb-1">
                  Velocidade da Caminhada a Pé (km/h):
                </label>
                <input
                  id="assumption-walk-speed"
                  type="number"
                  step="0.1"
                  min="1"
                  max="15"
                  value={walkingSpeedKmH}
                  onChange={(e) => {
                    setWalkingSpeedKmH(e.target.value);
                    const val = Number(e.target.value);
                    if (val > 0) setAssumptions((prev) => ({ ...prev, walkingSpeedMps: Number((val / 3.6).toFixed(2)) }));
                  }}
                  className="w-full rounded border border-input bg-background px-2.5 py-1 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label htmlFor="assumption-base-delivery" className="block text-[11px] font-medium text-foreground mb-1">
                  Tempo Base da 1ª Entrega (segundos):
                </label>
                <input
                  id="assumption-base-delivery"
                  type="number"
                  min="10"
                  max="1800"
                  value={assumptions.baseDeliverySeconds}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val > 0) setAssumptions((prev) => ({ ...prev, baseDeliverySeconds: val }));
                  }}
                  className="w-full rounded border border-input bg-background px-2.5 py-1 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label htmlFor="assumption-extra-package" className="block text-[11px] font-medium text-foreground mb-1">
                  Tempo Extra por Pacote no Mesmo Ponto (segundos):
                </label>
                <input
                  id="assumption-extra-package"
                  type="number"
                  min="0"
                  max="600"
                  value={assumptions.additionalPackageSeconds}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val >= 0) setAssumptions((prev) => ({ ...prev, additionalPackageSeconds: val }));
                  }}
                  className="w-full rounded border border-input bg-background px-2.5 py-1 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="assumption-stop-overhead" className="block text-[11px] font-medium text-foreground mb-1">
                  Tempo de Manobra e Estacionamento por Parada (segundos):
                </label>
                <input
                  id="assumption-stop-overhead"
                  type="number"
                  min="0"
                  max="600"
                  value={assumptions.stopOverheadSeconds}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val >= 0) setAssumptions((prev) => ({ ...prev, stopOverheadSeconds: val }));
                  }}
                  className="w-full rounded border border-input bg-background px-2.5 py-1 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          </details>

          {/* Avisos de Validação */}
          {!validation.isValid && (
            <div id="formula-validation-errors" role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              <ul className="list-disc list-inside space-y-1">
                {validation.errors.map((error) => (
                  <li key={error}>{localizeFormulaMessage(error)}</li>
                ))}
              </ul>
            </div>
          )}
          {validation.warnings.length > 0 && (
            <div className="rounded-md bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <ul className="list-disc list-inside space-y-0.5">
                {validation.warnings.map((w) => (
                  <li key={w}>{localizeFormulaMessage(w)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Ações */}
        <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-card px-6 py-4">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors">
            {labels.CANCEL}
          </button>
          <button
            type="button"
            disabled={!validation.isValid}
            onClick={() => {
              if (!validation.isValid) return;
              onSave(currentFormula, assumptions);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {labels.APPLY}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

/**
 * browser/components/FormulaEditorModal.tsx - Modal de inspeção e edição de fórmula de score.
 */

import { useState } from "react";
import type { FormulaDefinition } from "../../formulas/definition";
import { PRESET_VEHICLE_DISTANCE, PRESET_MODELED_TIME, PRESET_SPIKE003_HYPOTHESIS } from "../../formulas/presets";
import { validateFormula } from "../../formulas/validate";
import { Sliders, X, AlertTriangle, Check } from "lucide-react";

export interface FormulaEditorModalProps {
  readonly isOpen: boolean;
  readonly formula: FormulaDefinition;
  readonly onClose: () => void;
  readonly onSave: (formula: FormulaDefinition) => void;
}

export const FormulaEditorModal = ({ isOpen, formula, onClose, onSave }: FormulaEditorModalProps) => {
  const [currentFormula, setCurrentFormula] = useState<FormulaDefinition>(formula);

  if (!isOpen) return null;

  const validation = validateFormula(currentFormula);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">Editor de Fórmula de Avaliação</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted transition-colors">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Presets Rápidos */}
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">Carregar Preset Canônico:</label>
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
              onClick={() => handleApplyPreset(PRESET_MODELED_TIME)}
              className={`px-2.5 py-1 text-xs rounded-md border ${
                currentFormula.id === PRESET_MODELED_TIME.id ? "border-primary bg-primary/10 font-semibold text-primary" : "border-input bg-background hover:bg-muted text-foreground"
              }`}
            >
              Tempo Modelado (s)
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
            <span className="text-muted-foreground">Nome:</span>
            <span className="font-medium text-foreground">{currentFormula.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Unidade de Medida:</span>
            <span className="font-mono font-medium text-foreground">{currentFormula.unit}</span>
          </div>
        </div>

        {/* Termos e Coeficientes */}
        <div className="space-y-2">
          <h3 className="text-xs font-medium text-foreground">Termos Ponderados (Coeficientes):</h3>
          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
            {currentFormula.terms.map((term, index) => (
              <div key={term.metric} className="flex items-center justify-between gap-3 p-2 rounded-md border border-input bg-background text-xs">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground truncate">{term.metric}</div>
                  <div className="text-[11px] text-muted-foreground">Unidade: {term.unitLabel ?? currentFormula.unit}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <label htmlFor={`term-weight-${index}`} className="sr-only">
                    Peso do termo {term.metric}
                  </label>
                  <input
                    id={`term-weight-${index}`}
                    type="number"
                    step="0.1"
                    min="0"
                    value={term.weight}
                    onChange={(e) => handleWeightChange(index, parseFloat(e.target.value) || 0)}
                    className="w-20 rounded border border-input px-2 py-1 text-right font-mono text-xs focus:ring-1 focus:ring-primary"
                  />
                  <span className="text-[11px] text-muted-foreground w-6">x</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Avisos de Validação */}
        {validation.warnings.length > 0 && (
          <div className="rounded-md bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <ul className="list-disc list-inside space-y-0.5">
              {validation.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Ações */}
        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-medium rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(currentFormula);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Aplicar Fórmula
          </button>
        </div>
      </div>
    </div>
  );
};

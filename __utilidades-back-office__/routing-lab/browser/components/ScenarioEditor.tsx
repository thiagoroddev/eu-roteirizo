/**
 * browser/components/ScenarioEditor.tsx - Editor e seletor rápido de cenários.
 */

import type { Scenario } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { generateSyntheticScenario } from "../syntheticScenarios";
import { parseScenarioJson } from "../scenarioImport";
import { MapPin, FileUp, Sparkles } from "lucide-react";

export interface ScenarioEditorProps {
  readonly currentScenario: Scenario;
  readonly onSelectScenario: (scenario: Scenario) => void;
  readonly disabled?: boolean;
}

export const ScenarioEditor = ({ currentScenario, onSelectScenario, disabled = false }: ScenarioEditorProps) => {
  const currentPresetValue =
    currentScenario.id === "scenario-synthetic-tiny" ? "tiny" : currentScenario.id === "scenario-synthetic-medium" ? "medium" : currentScenario.id === "scenario-synthetic-large" ? "large" : "custom";

  const totalPackages = currentScenario.deliveries.reduce((acc, d) => acc + d.packages.length, 0);

  const handlePresetChange = (preset: string) => {
    if (preset === "tiny") {
      onSelectScenario(generateSyntheticScenario(5, "Cenário Pequeno (5 entregas)"));
    } else if (preset === "medium") {
      onSelectScenario(generateSyntheticScenario(15, "Cenário Médio (15 entregas)"));
    } else if (preset === "large") {
      onSelectScenario(generateSyntheticScenario(30, "Cenário Grande (30 entregas)"));
    }
  };

  const handleJsonUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const result = parseScenarioJson(text, file.name);
        onSelectScenario(result.scenario);
        console.info(`[routing-lab] Cenário carregado com sucesso via "${file.name}":`, result.description);
        alert(result.description);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[routing-lab] Erro ao carregar arquivo de cenário "${file.name}":`, msg);
        alert(`Erro ao importar cenário: ${msg}`);
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  return (
    <div className="p-4 rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">{LAB_LABELS.SECTIONS.SCENARIO}</h3>
        </div>
        <span className="text-xs text-muted-foreground font-medium">
          {currentScenario.deliveries.length} entregas · {totalPackages} pacotes
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Presets Sintéticos */}
        <div>
          <label htmlFor="scenario-preset-select" className="block text-xs font-medium text-foreground mb-1">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              Cenários Sintéticos Rápidos
            </span>
          </label>
          <select
            id="scenario-preset-select"
            disabled={disabled}
            value={currentPresetValue}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="w-full text-xs rounded-md border border-input bg-background px-3 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="tiny">{LAB_LABELS.SCENARIO_PRESETS.TINY}</option>
            <option value="medium">{LAB_LABELS.SCENARIO_PRESETS.MEDIUM}</option>
            <option value="large">{LAB_LABELS.SCENARIO_PRESETS.LARGE}</option>
            {currentPresetValue === "custom" && (
              <option value="custom">
                {currentScenario.title} ({currentScenario.deliveries.length} entregas)
              </option>
            )}
          </select>
        </div>

        {/* Upload de JSON em memória */}
        <div>
          <label htmlFor="scenario-json-upload" className="block text-xs font-medium text-foreground mb-1">
            <span className="inline-flex items-center gap-1">
              <FileUp className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              Carregar Cenário JSON
            </span>
          </label>
          <input
            id="scenario-json-upload"
            type="file"
            accept=".json"
            disabled={disabled}
            onChange={handleJsonUpload}
            className="w-full text-xs text-muted-foreground file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-muted file:text-foreground hover:file:bg-muted/80 cursor-pointer"
          />
        </div>
      </div>

      {/* Cartão de Cenário Ativo */}
      <div className="mt-3 text-xs bg-muted/40 p-2 rounded border border-border flex items-center justify-between">
        <div className="truncate pr-2">
          <span className="text-muted-foreground">Cenário ativo:</span> <strong className="text-foreground">{currentScenario.title}</strong>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground flex-shrink-0">{currentPresetValue === "custom" ? "Importado do Usuário" : "Sintético Gerado"}</div>
      </div>
    </div>
  );
};

import { GENERATED_SCENARIO_FORMAT, parseGeneratedArtifact } from "../core/scenarioGenerator";
/**
 * node/corpusAdapter.ts - Adaptador de cenários e romaneios para o ambiente CLI em Node.js.
 *
 * Permite ler e escrever arquivos de cenário em disco sem dependência de File do browser,
 * e gerar cenários sintéticos controlados para testes de carga e benchmarks.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { createIndividualScenario, type RawDeliveryInput } from "../core/scenario";
import type { Scenario } from "../core/types";

export function loadScenarioFromJson(filePath: string): Scenario {
  const content = readFileSync(filePath, "utf8");
  const parsed = JSON.parse(content);
  if (parsed?.format === GENERATED_SCENARIO_FORMAT) return parseGeneratedArtifact(parsed).scenario;
  if (typeof parsed?.format === "string" && parsed.format.startsWith("eu-roteirizo/lab-generated/")) throw new Error("Versão de cenário gerado não suportada.");
  return parsed as Scenario;
}

export function saveScenarioToJson(scenario: Scenario, filePath: string): void {
  writeFileSync(filePath, JSON.stringify(scenario, null, 2), "utf8");
}

/**
 * Cria um cenário sintético determinístico com N pontos distribuídos em malha regular.
 */
export function createSyntheticScenario(pointCount: number, options?: { id?: string; title?: string }): Scenario {
  const deliveries: RawDeliveryInput[] = [];
  const baseLat = -22.95;
  const baseLng = -43.19;

  for (let i = 0; i < pointCount; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    deliveries.push({
      pointId: `syn_pt_${String(i + 1).padStart(3, "0")}`,
      coordinate: {
        lat: baseLat - row * 0.005,
        lng: baseLng + col * 0.005,
      },
      packages: [{ id: `pkg_${i + 1}`, sequence: i + 1 }],
      importedSequence: i + 1,
    });
  }

  return createIndividualScenario({
    id: options?.id ?? `synthetic_${pointCount}_points`,
    title: options?.title ?? `Cenário Sintético (${pointCount} entregas)`,
    deliveries,
  });
}

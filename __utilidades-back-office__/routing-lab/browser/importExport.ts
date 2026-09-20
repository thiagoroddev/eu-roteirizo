/**
 * browser/importExport.ts - Serialização e desserialização de pacotes de experimento para transporte offline.
 *
 * Formato oficial canônico: 'eu-roteirizo/lab-experiment/v1'
 * Garante validação de integridade por checksum SHA-256 e detecção de dados corrompidos.
 */

import { sha256, type LabRunManifest } from "../core/manifest";
import type { Scenario } from "../core/types";

export const LAB_EXPERIMENT_PACKAGE_FORMAT = "eu-roteirizo/lab-experiment/v1";

export interface LabExperimentPackageV1 {
  readonly format: typeof LAB_EXPERIMENT_PACKAGE_FORMAT;
  readonly exportedAt: string;
  readonly scenario: Scenario;
  readonly manifest: LabRunManifest;
  readonly checksum: string;
}

export function exportExperimentPackage(manifest: LabRunManifest, scenario: Scenario): string {
  const payloadToHash = JSON.stringify({ scenario, manifest });
  const checksum = sha256(payloadToHash);

  const pkg: LabExperimentPackageV1 = {
    format: LAB_EXPERIMENT_PACKAGE_FORMAT,
    exportedAt: new Date().toISOString(),
    scenario,
    manifest,
    checksum,
  };

  return JSON.stringify(pkg, null, 2);
}

export function importExperimentPackage(jsonString: string): {
  manifest: LabRunManifest;
  scenario: Scenario;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch (err) {
    throw new Error(`Falha ao decodificar JSON do pacote: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Pacote de experimento inválido (não é um objeto JSON).");
  }

  const pkg = parsed as Partial<LabExperimentPackageV1>;

  if (pkg.format !== LAB_EXPERIMENT_PACKAGE_FORMAT) {
    throw new Error(`Formato de pacote de experimento desconhecido ou incompatível: "${String(pkg.format)}". Esperado: "${LAB_EXPERIMENT_PACKAGE_FORMAT}".`);
  }

  if (!pkg.scenario || !pkg.manifest || !pkg.checksum) {
    throw new Error("Pacote de experimento incompleto (faltam campos obrigatórios 'scenario', 'manifest' ou 'checksum').");
  }

  // Validação de integridade por checksum
  const expectedPayload = JSON.stringify({ scenario: pkg.scenario, manifest: pkg.manifest });
  const computedChecksum = sha256(expectedPayload);

  if (computedChecksum !== pkg.checksum) {
    throw new Error(`Checksum inválido: o pacote de experimento foi corrompido ou adulterado. (esperado: ${pkg.checksum.slice(0, 8)}..., calculado: ${computedChecksum.slice(0, 8)}...).`);
  }

  return {
    manifest: pkg.manifest,
    scenario: pkg.scenario,
  };
}

/**
 * browser/importExport.ts - Serialização e desserialização de pacotes de experimento para transporte offline.
 *
 * Suporta:
 * - v1: 'eu-roteirizo/lab-experiment/v1' (formato legado com fórmula de avaliação global)
 * - v2: 'eu-roteirizo/lab-experiment/v2' (formato oficial com snapshots de objetivo próprio por receita,
 *       régua comum separada, suporte a paradas agrupadas e validação estrutural estrita).
 */

import { canonicalJsonStringify, sha256, type LabRunManifest } from "../core/manifest";
import type { LabStop, Scenario } from "../core/types";
import { validateObservedTravelPaths } from "../core/observedTravelTime";

export const LAB_EXPERIMENT_PACKAGE_V1_FORMAT = "eu-roteirizo/lab-experiment/v1" as const;
export const LAB_EXPERIMENT_PACKAGE_V2_FORMAT = "eu-roteirizo/lab-experiment/v2" as const;
export const LAB_EXPERIMENT_PACKAGE_FORMAT = LAB_EXPERIMENT_PACKAGE_V2_FORMAT;

export interface LabExperimentPackageV1 {
  readonly format: typeof LAB_EXPERIMENT_PACKAGE_V1_FORMAT;
  readonly exportedAt: string;
  readonly scenario: Scenario;
  readonly manifest: LabRunManifest;
  readonly checksum: string;
}

export interface LabExperimentPackageV2 {
  readonly format: typeof LAB_EXPERIMENT_PACKAGE_V2_FORMAT;
  readonly exportedAt: string;
  readonly scenario: Scenario;
  readonly manifest: LabRunManifest;
  readonly checksum: string;
  readonly metadata?: {
    readonly schemaVersion: 2;
    readonly generator: string;
    readonly isGrouped?: boolean;
  };
}

export type AnyLabExperimentPackage = LabExperimentPackageV1 | LabExperimentPackageV2;

export interface ExportPackageOptions {
  readonly format?: typeof LAB_EXPERIMENT_PACKAGE_V1_FORMAT | typeof LAB_EXPERIMENT_PACKAGE_V2_FORMAT;
}

/**
 * Valida a integridade estrutural e matemática profunda do pacote.
 * Rejeita pacotes com coordenadas inválidas, contagens inconsistentes ou rotas adulteradas,
 * mesmo se o checksum SHA-256 tiver sido recalculado.
 */
function validateStructuralIntegrity(manifest: LabRunManifest, scenario: Scenario): void {
  // 1. Validação do cenário e entregas
  if (!scenario.deliveries || !Array.isArray(scenario.deliveries) || scenario.deliveries.length === 0) {
    throw new Error("Estrutura inválida no pacote: o cenário não contém entregas válidas.");
  }

  const deliveryPointIds = new Set<string>();
  for (const d of scenario.deliveries) {
    if (!d.pointId || typeof d.pointId !== "string") {
      throw new Error("Estrutura inválida no pacote: entrega com pointId ausente ou inválido.");
    }
    if (deliveryPointIds.has(d.pointId)) {
      throw new Error(`Estrutura inválida no pacote: pointId duplicado "${d.pointId}" no cenário.`);
    }
    deliveryPointIds.add(d.pointId);

    if (!d.coordinate || !Number.isFinite(d.coordinate.lat) || !Number.isFinite(d.coordinate.lng)) {
      throw new Error(`Estrutura inválida no pacote: coordenadas geográficas inválidas ou não finitas na entrega "${d.pointId}".`);
    }
  }

  // 2. Validação de paradas agrupadas (se presentes)
  if (scenario.stops && Array.isArray(scenario.stops)) {
    const stopIds = new Set<string>();
    for (const stop of scenario.stops) {
      if (!stop.id || typeof stop.id !== "string") {
        throw new Error("Estrutura inválida no pacote: parada com ID ausente ou inválido.");
      }
      if (stopIds.has(stop.id)) {
        throw new Error(`Estrutura inválida no pacote: stopId duplicado "${stop.id}" no cenário.`);
      }
      stopIds.add(stop.id);

      if (!stop.anchor || !Number.isFinite(stop.anchor.position.lat) || !Number.isFinite(stop.anchor.position.lng)) {
        throw new Error(`Estrutura inválida no pacote: coordenadas da âncora da parada "${stop.id}" são inválidas.`);
      }
      if (!stop.deliveryIds || !Array.isArray(stop.deliveryIds) || stop.deliveryIds.length === 0) {
        throw new Error(`Estrutura inválida no pacote: parada "${stop.id}" não contém membros de entrega.`);
      }
    }
  }

  // 3. Validação das tentativas no manifesto
  if (manifest.attempts && Array.isArray(manifest.attempts)) {
    const universe = new Set(scenario.deliveries.map((d) => d.id));
    for (const attempt of manifest.attempts) {
      if (attempt.status === "completed" && attempt.validity === "valid" && attempt.routeSequence) {
        const seq: readonly string[] = attempt.routeSequence;
        const seqSet = new Set(seq);
        const corrupted = new Error(`Estrutura inválida no pacote: tentativa "${attempt.recipeId}" possui rota com cobertura corrompida ou entregas duplicadas/ausentes.`);
        if (seqSet.size !== seq.length) {
          throw corrupted;
        }

        // Tentativa agrupada traz a própria partição (automática ou do roteiro humano): valida contra ela.
        const ownStops: readonly LabStop[] | undefined = attempt.stops;
        if (ownStops && ownStops.length > 0) {
          const stopIds = new Set(ownStops.map((s) => s.id));
          const members = ownStops.flatMap((s) => s.deliveryIds ?? []);
          const brokenPartition =
            stopIds.size !== ownStops.length ||
            seq.length !== ownStops.length ||
            seq.some((id) => !stopIds.has(id)) ||
            ownStops.some((s) => !s.deliveryIds?.length) ||
            new Set(members).size !== members.length ||
            members.some((id) => !universe.has(id)) ||
            members.length !== universe.size;
          if (brokenPartition) {
            throw corrupted;
          }
          continue;
        }

        // Se o cenário tem paradas e a rota referencia paradas:
        if (scenario.stops && scenario.stops.length > 0 && scenario.stops.some((s) => s.id === seq[0])) {
          if (seq.length !== scenario.stops.length) {
            throw new Error(`Estrutura inválida no pacote: tentativa "${attempt.recipeId}" possui rota com cobertura corrompida ou entregas duplicadas/ausentes.`);
          }
        } else {
          // Rota referenciando entregas diretas:
          if (seq.length !== scenario.deliveries.length) {
            throw new Error(`Estrutura inválida no pacote: tentativa "${attempt.recipeId}" possui rota com cobertura corrompida ou entregas duplicadas/ausentes.`);
          }
        }
      }
    }
  }

  validateObservedTravelPaths(scenario);
}

/**
 * Exporta um pacote completo de experimento. Por padrão utiliza o formato canônico v2.
 */
export function exportExperimentPackage(manifest: LabRunManifest, scenario: Scenario, options?: ExportPackageOptions): string {
  const targetFormat = options?.format ?? LAB_EXPERIMENT_PACKAGE_V2_FORMAT;

  if (targetFormat === LAB_EXPERIMENT_PACKAGE_V1_FORMAT) {
    const payloadToHash = JSON.stringify({ scenario, manifest });
    const checksum = sha256(payloadToHash);

    const pkg: LabExperimentPackageV1 = {
      format: LAB_EXPERIMENT_PACKAGE_V1_FORMAT,
      exportedAt: new Date().toISOString(),
      scenario,
      manifest,
      checksum,
    };
    return JSON.stringify(pkg, null, 2);
  }

  // Formato v2 canônico
  const payloadToHash = canonicalJsonStringify({ scenario, manifest });
  const checksum = sha256(payloadToHash);

  const pkg: LabExperimentPackageV2 = {
    format: LAB_EXPERIMENT_PACKAGE_V2_FORMAT,
    exportedAt: new Date().toISOString(),
    scenario,
    manifest,
    checksum,
    metadata: {
      schemaVersion: 2,
      generator: "eu-roteirizo-routing-lab",
      isGrouped: Boolean(scenario.stops && scenario.stops.length > 0),
    },
  };

  return JSON.stringify(pkg, null, 2);
}

/**
 * Importa e valida um pacote de experimento (v1 ou v2), garantindo autenticidade por checksum
 * e integridade matemática estrutural profunda na fronteira.
 */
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

  const pkg = parsed as Partial<AnyLabExperimentPackage>;

  if (pkg.format !== LAB_EXPERIMENT_PACKAGE_V1_FORMAT && pkg.format !== LAB_EXPERIMENT_PACKAGE_V2_FORMAT) {
    throw new Error(
      `Formato de pacote de experimento desconhecido ou incompatível: "${String(pkg.format)}". Esperado: "${LAB_EXPERIMENT_PACKAGE_V2_FORMAT}" ou "${LAB_EXPERIMENT_PACKAGE_V1_FORMAT}".`
    );
  }

  if (!pkg.scenario || !pkg.manifest || !pkg.checksum) {
    throw new Error("Pacote de experimento incompleto (faltam campos obrigatórios 'scenario', 'manifest' ou 'checksum').");
  }

  // Validação de integridade por checksum SHA-256
  let checksumValid = false;
  if (pkg.format === LAB_EXPERIMENT_PACKAGE_V2_FORMAT) {
    const canonicalPayload = canonicalJsonStringify({ scenario: pkg.scenario, manifest: pkg.manifest });
    if (sha256(canonicalPayload) === pkg.checksum) {
      checksumValid = true;
    } else {
      // Tolerância a exportações formatadas via JSON.stringify padrão
      const standardPayload = JSON.stringify({ scenario: pkg.scenario, manifest: pkg.manifest });
      if (sha256(standardPayload) === pkg.checksum) {
        checksumValid = true;
      }
    }
  } else {
    // V1 usa JSON.stringify direto
    const v1Payload = JSON.stringify({ scenario: pkg.scenario, manifest: pkg.manifest });
    if (sha256(v1Payload) === pkg.checksum) {
      checksumValid = true;
    }
  }

  if (!checksumValid) {
    throw new Error(`Checksum inválido: o pacote de experimento foi corrompido ou adulterado. (esperado: ${pkg.checksum.slice(0, 8)}...).`);
  }

  // Validação estrutural de integridade (rejeita dados corrompidos mesmo com checksum recalculado)
  validateStructuralIntegrity(pkg.manifest, pkg.scenario);

  return {
    manifest: pkg.manifest,
    scenario: pkg.scenario,
  };
}

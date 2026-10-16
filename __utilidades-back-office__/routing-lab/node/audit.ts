/** Offline evidence audit. Shape checks at the file boundary, independent invariants inside. */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ScenarioEndpoints, EndpointPolicy } from "../core/types";
import { enumerateMinimum, expectedArcs, isClosed, sumRouteCost, type OracleMatrixEntry } from "./oracles";

type Classification = "contract-violation" | "quality" | "measurement-limit" | "environment" | "insufficient-evidence";
export interface AuditFinding {
  readonly code: string;
  readonly classification: Classification;
  readonly message: string;
  readonly attemptId?: string;
  readonly expected?: unknown;
  readonly observed?: unknown;
}
export interface AuditReport {
  readonly schemaVersion: 1;
  readonly runId: string;
  readonly exitCode: 0 | 1 | 2;
  readonly findings: readonly AuditFinding[];
  readonly coverage: readonly { scope: string; status: "checked" | "inconclusive" | "not-applicable"; attemptId?: string }[];
  readonly limitations: readonly string[];
  readonly inputs?: readonly { path: string; sha256: string; bytes: number }[];
}
export interface AuditEvidence {
  readonly matrix?: unknown;
  readonly exportedScenario?: unknown;
}
interface PackageIdentity {
  id: string;
  trackingNumber?: string;
}
interface Delivery {
  id: string;
  packages: PackageIdentity[];
}
interface AuditScenario {
  deliveries: Delivery[];
  endpoints: ScenarioEndpoints;
}
interface Stop {
  id: string;
  deliveryIds: string[];
  packageCount: unknown;
}
interface Leg {
  fromDeliveryId: string | null;
  toDeliveryId: string | null;
  vehicleDistanceMeters: unknown;
  vehicleDurationSeconds: unknown;
  walkDistanceMeters: unknown;
  status: string;
  evidence?: Record<string, unknown>;
  timeBreakdown?: Record<string, unknown>;
}
interface Attempt {
  attemptId: string;
  recipeId: string;
  status: string;
  comparisonRole?: string;
  executionMode?: string;
  validity?: string;
  routeSequence?: string[];
  metrics?: Record<string, unknown>;
  legs?: Leg[];
  stops?: Stop[];
  comparisonContext?: Record<string, unknown>;
  eligibility?: Record<string, unknown>;
}
interface EvidenceEntry extends OracleMatrixEntry {
  evidence?: Record<string, unknown>;
  timeBreakdown?: unknown;
}

const SECONDS_TOLERANCE = 0.001;
const METERS_TOLERANCE = 0.02;
const METRICS = [
  "vehicleDistanceMeters",
  "vehicleTravelSeconds",
  "walkStreetMeters",
  "estimatedAccessMeters",
  "walkingSeconds",
  "serviceSeconds",
  "stopOverheadSeconds",
  "stopCount",
  "deliveryCount",
  "packageCount",
  "waitSeconds",
  "totalModeledTimeSeconds",
] as const;
const TIME_PARCELS = ["vehicleTravelSeconds", "walkingSeconds", "serviceSeconds", "stopOverheadSeconds", "waitSeconds"] as const;

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label}: objeto esperado.`);
  return value as Record<string, unknown>;
}
function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${label}: lista esperada.`);
  return value;
}
function string(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label}: identificador esperado.`);
  return value;
}
function strings(value: unknown, label: string): string[] {
  return array(value, label).map((v) => string(v, label));
}
function optionalObject(value: unknown, label: string): Record<string, unknown> | undefined {
  return value === undefined ? undefined : object(value, label);
}
function optionalString(value: unknown, label: string): string | undefined {
  return value === undefined ? undefined : string(value, label);
}
function endpoint(value: unknown, position: "start" | "end"): EndpointPolicy {
  const data = object(value, `endpoints.${position}`);
  if (data.kind === "free") return { kind: "free" };
  if (data.kind === "returnToOrigin" && position === "end") return { kind: "returnToOrigin" };
  if (data.kind === "fixedDelivery") return { kind: "fixedDelivery", deliveryId: string(data.deliveryId, "endpoint.deliveryId") };
  if (data.kind === "externalCoordinate") {
    const coord = object(data.externalCoordinate, "endpoint.externalCoordinate");
    if (typeof coord.lat !== "number" || !Number.isFinite(coord.lat) || Math.abs(coord.lat) > 90 || typeof coord.lng !== "number" || !Number.isFinite(coord.lng) || Math.abs(coord.lng) > 180)
      throw new Error("Coordenada externa inválida.");
    return { kind: "externalCoordinate", externalCoordinate: { lat: coord.lat, lng: coord.lng } };
  }
  throw new Error("Política de extremo desconhecida.");
}
function endpoints(value: unknown): ScenarioEndpoints {
  const data = object(value, "endpoints");
  return { start: endpoint(data.start, "start"), end: endpoint(data.end, "end") };
}
function scenario(value: unknown): AuditScenario {
  const data = object(value, "scenario");
  const deliveries = array(data.deliveries, "scenario.deliveries").map((item): Delivery => {
    const delivery = object(item, "delivery");
    return {
      id: string(delivery.id, "delivery.id"),
      packages: array(delivery.packages, "delivery.packages").map((item): PackageIdentity => {
        const pkg = object(item, "package");
        return { id: string(pkg.id, "package.id"), trackingNumber: pkg.trackingNumber === "" ? undefined : optionalString(pkg.trackingNumber, "package.trackingNumber") };
      }),
    };
  });
  return { deliveries, endpoints: endpoints(data.endpoints) };
}
function leg(value: unknown): Leg {
  const data = object(value, "leg");
  return {
    fromDeliveryId: data.fromDeliveryId === null ? null : string(data.fromDeliveryId, "leg.fromDeliveryId"),
    toDeliveryId: data.toDeliveryId === null ? null : string(data.toDeliveryId, "leg.toDeliveryId"),
    vehicleDistanceMeters: data.vehicleDistanceMeters,
    vehicleDurationSeconds: data.vehicleDurationSeconds,
    walkDistanceMeters: data.walkDistanceMeters,
    status: string(data.status, "leg.status"),
    evidence: optionalObject(data.evidence, "leg.evidence"),
    timeBreakdown: optionalObject(data.timeBreakdown, "leg.timeBreakdown"),
  };
}
function attempt(value: unknown): Attempt {
  const data = object(value, "attempt");
  const status = string(data.status, "attempt.status");
  if (!["completed", "failed", "cancelled", "incompatible", "budget-exhausted"].includes(status)) throw new Error("Status de tentativa desconhecido.");
  return {
    attemptId: string(data.attemptId, "attempt.attemptId"),
    recipeId: string(data.recipeId, "attempt.recipeId"),
    status,
    comparisonRole: optionalString(data.comparisonRole, "attempt.comparisonRole"),
    executionMode: optionalString(data.executionMode, "attempt.executionMode"),
    validity: optionalString(data.validity, "attempt.validity"),
    routeSequence: data.routeSequence === undefined ? undefined : strings(data.routeSequence, "attempt.routeSequence"),
    metrics: optionalObject(data.metrics, "attempt.metrics"),
    legs: data.legs === undefined ? undefined : array(data.legs, "attempt.legs").map(leg),
    stops:
      data.stops === undefined
        ? undefined
        : array(data.stops, "attempt.stops").map((item): Stop => {
            const stop = object(item, "stop");
            return { id: string(stop.id, "stop.id"), deliveryIds: strings(stop.deliveryIds, "stop.deliveryIds"), packageCount: stop.packageCount };
          }),
    comparisonContext: optionalObject(data.comparisonContext, "attempt.comparisonContext"),
    eligibility: optionalObject(data.eligibility, "attempt.eligibility"),
  };
}
function numberEvidence(value: unknown): number {
  if (typeof value === "number") return value;
  // These explicit tags are used by the scientific captures to preserve JSON's non-finite values.
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const data = value as Record<string, unknown>;
    if (Object.keys(data).length === 1 && data.nonFinite === "Infinity") return Infinity;
  }
  return NaN;
}
function matrixEntries(value: unknown): EvidenceEntry[] {
  const entries = array(value, "matrix").map((item): EvidenceEntry => {
    const data = object(item, "matrix.entry");
    if (typeof data.isConnected !== "boolean") throw new Error("matrix.entry.isConnected: booleano esperado.");
    return {
      fromId: string(data.fromId, "matrix.fromId"),
      toId: string(data.toId, "matrix.toId"),
      distanceMeters: numberEvidence(data.distanceMeters),
      durationSeconds: numberEvidence(data.durationSeconds),
      isConnected: data.isConnected,
      evidence: optionalObject(data.evidence, "matrix.evidence"),
      timeBreakdown: data.timeBreakdown,
    };
  });
  if (new Set(entries.map((entry) => JSON.stringify([entry.fromId, entry.toId]))).size !== entries.length) throw new Error("Matriz contém pares duplicados.");
  return entries;
}
function numeric(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function equalMultiset(a: readonly string[], b: readonly string[]): boolean {
  return JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
}
function countPackages(data: AuditScenario): number {
  return data.deliveries.reduce((sum, d) => sum + d.packages.length, 0);
}

export function auditArtifact(input: unknown, evidence: AuditEvidence = {}): AuditReport {
  const envelope = object(input, "artifact");
  const manifest = envelope.manifest === undefined ? envelope : object(envelope.manifest, "manifest");
  const runId = string(manifest.runId, "manifest.runId");
  if (manifest.schemaVersion !== undefined && manifest.schemaVersion !== 2) throw new Error("Versão de manifesto não suportada; não reinterpretar silenciosamente.");
  const source = scenario(envelope.scenario ?? manifest.scenario);
  const activeEndpoints = manifest.endpoints === undefined ? source.endpoints : endpoints(manifest.endpoints);
  const attempts = array(manifest.attempts, "manifest.attempts").map(attempt);
  const matrix = evidence.matrix === undefined ? undefined : matrixEntries(evidence.matrix);
  const findings: AuditFinding[] = [];
  const coverage: AuditReport["coverage"][number][] = [];
  const add = (code: string, classification: Classification, message: string, attemptId?: string, expected?: unknown, observed?: unknown): void => {
    findings.push({ code, classification, message, attemptId, expected, observed });
  };
  const cover = (scope: string, status: AuditReport["coverage"][number]["status"], attemptId?: string): void => {
    coverage.push({ scope, status, attemptId });
  };
  const expectedIds = source.deliveries.map((d) => d.id);
  const packageIds = source.deliveries.flatMap((d) => d.packages.map((p) => p.id));
  const expectedPackages = countPackages(source);
  if (new Set(expectedIds).size !== expectedIds.length || new Set(packageIds).size !== packageIds.length)
    add("source-identity-duplicate", "contract-violation", "IDs canônicos duplicados no cenário de origem.");
  cover("source-identity", "checked");
  if (new Set(attempts.map((a) => a.attemptId)).size !== attempts.length) add("attempt-identity-duplicate", "contract-violation", "IDs de tentativa duplicados impedem rastreabilidade.");
  for (const [field, expected] of [
    ["deliveryCount", expectedIds.length],
    ["packageCount", expectedPackages],
  ] as const) {
    if (manifest[field] !== expected) add("manifest-count-mismatch", "contract-violation", `Contagem ${field} não corresponde ao cenário executado.`, undefined, expected, manifest[field]);
  }
  if (manifest.schemaVersion === undefined) add("legacy-manifest", "measurement-limit", "Manifesto legado: somente os campos disponíveis foram aferidos.");
  if (evidence.exportedScenario !== undefined) {
    const exported = scenario(evidence.exportedScenario);
    const originalPackages = source.deliveries.flatMap((d) => d.packages);
    const exportedPackages = exported.deliveries.flatMap((d) => d.packages);
    if (originalPackages.every((pkg) => pkg.trackingNumber) && exportedPackages.every((pkg) => pkg.trackingNumber)) {
      const expected = originalPackages.map((pkg) => pkg.trackingNumber!);
      const observed = exportedPackages.map((pkg) => pkg.trackingNumber!);
      if (!equalMultiset(expected, observed))
        add(
          "export-package-identity-mismatch",
          "contract-violation",
          "A exportação não preserva o multiconjunto dos rastreios; agrupar pontos não permite eliminar pacotes.",
          undefined,
          expected,
          observed
        );
      cover("export-package-identity", "checked");
    } else {
      add("export-identity-unproven", "insufficient-evidence", "Faltam rastreios estáveis para comparar identidades entre formatos; não inferir perda só pela contagem de marcadores.");
      cover("export-package-identity", "inconclusive");
    }
  }

  for (const a of attempts) {
    const id = a.attemptId;
    if (a.comparisonRole === "reference") {
      cover("candidate-contract", "not-applicable", id);
      continue;
    }
    if (a.comparisonRole !== "candidate" || !["individual", "grouped"].includes(a.executionMode ?? "")) {
      add("candidate-role-unproven", "insufficient-evidence", "Papel/modalidade não comprovados; não aplicar contrato individual a referência ou sequência agrupada.", id);
      continue;
    }
    if (["failed", "cancelled", "incompatible"].includes(a.status) || ["invalid", "incomplete", "unsupported"].includes(a.validity ?? "")) {
      if (a.eligibility?.isEligible === true || manifest.winningAttemptId === id)
        add("invalid-attempt-ranked", "contract-violation", "Tentativa inválida ou interrompida aparece elegível/vencedora.", id);
      add("attempt-not-completed", "environment", "Tentativa sem resultado completo válido: causa exige evidência adicional; status isolado não prova bug do algoritmo.", id);
      cover("candidate-contract", "inconclusive", id);
      continue;
    }
    if (!a.routeSequence || !a.metrics || !a.legs) {
      add("attempt-evidence-missing", "insufficient-evidence", "Sequência, métricas ou pernas ausentes.", id);
      continue;
    }
    const sequence = a.routeSequence;
    const grouped = a.executionMode === "grouped";
    const stops = a.stops ?? [];
    const visitedStops = sequence.map((stopId) => stops.find((stop) => stop.id === stopId));
    const visited = grouped ? visitedStops.flatMap((stop) => stop?.deliveryIds ?? []) : sequence;
    if (!equalMultiset(visited, expectedIds))
      add("delivery-coverage-mismatch", "contract-violation", "Visitas não preservam exatamente o universo de endereços, incluindo multiplicidade.", id, expectedIds, visited);
    if (
      grouped &&
      (!equalMultiset(
        sequence,
        stops.map((stop) => stop.id)
      ) ||
        new Set(sequence).size !== sequence.length ||
        new Set(stops.map((stop) => stop.id)).size !== stops.length)
    )
      add("stop-coverage-mismatch", "contract-violation", "Sequência não cobre exatamente as paradas fornecidas.", id);
    if (grouped)
      for (const stop of stops) {
        const packages = stop.deliveryIds.reduce((sum, deliveryId) => sum + (source.deliveries.find((d) => d.id === deliveryId)?.packages.length ?? 0), 0);
        if (!stop.deliveryIds.length || stop.packageCount !== packages)
          add("stop-package-count-mismatch", "contract-violation", "Parada vazia ou contagem de pacotes inconsistente com seus membros.", id);
      }
    cover("delivery-coverage", "checked", id);
    const startMembers = grouped ? (visitedStops[0]?.deliveryIds ?? []) : sequence.slice(0, 1);
    const endMembers = grouped ? (visitedStops.at(-1)?.deliveryIds ?? []) : sequence.slice(-1);
    if (
      (activeEndpoints.start.kind === "fixedDelivery" && !startMembers.includes(activeEndpoints.start.deliveryId!)) ||
      (activeEndpoints.end.kind === "fixedDelivery" && !isClosed(activeEndpoints) && !endMembers.includes(activeEndpoints.end.deliveryId!))
    )
      add("endpoint-mismatch", "contract-violation", "A sequência não respeita entrega inicial/final fixa.", id);
    const arcs = expectedArcs(sequence, activeEndpoints);
    const representative = (stopId: string | null): string | null => (stopId === null ? null : (stops.find((stop) => stop.id === stopId)?.deliveryIds[0] ?? stopId));
    const expectedLegs = arcs.map((arc) => [grouped ? representative(arc.fromId) : arc.fromId, grouped ? representative(arc.toId) : arc.toId]);
    const actualLegs = a.legs.map((leg) => [leg.fromDeliveryId, leg.toDeliveryId]);
    if (JSON.stringify(expectedLegs) !== JSON.stringify(actualLegs))
      add("leg-sequence-mismatch", "contract-violation", "Pernas ausentes, extras, invertidas ou descontínuas em relação à sequência e aos extremos.", id, expectedLegs, actualLegs);
    cover("leg-continuity", "checked", id);

    const m = a.metrics;
    const badMetrics = METRICS.filter((field) => !numeric(m[field]));
    if (badMetrics.length) add("invalid-metric", "contract-violation", "Parcelas ausentes, negativas ou não finitas não equivalem a zero.", id, "números finitos não negativos", badMetrics);
    const counts = { deliveryCount: expectedIds.length, packageCount: expectedPackages, stopCount: grouped ? sequence.length : expectedIds.length };
    for (const [field, value] of Object.entries(counts))
      if (m[field] !== value) add("metric-count-mismatch", "contract-violation", `Contagem ${field} não corresponde à unidade de domínio.`, id, value, m[field]);
    if (TIME_PARCELS.every((field) => numeric(m[field])) && numeric(m.totalModeledTimeSeconds)) {
      const sum = TIME_PARCELS.reduce((total, field) => total + (m[field] as number), 0);
      if (Math.abs(sum - m.totalModeledTimeSeconds) > SECONDS_TOLERANCE)
        add("total-cost-mismatch", "contract-violation", "Tempo total não corresponde às parcelas operacionais.", id, sum, m.totalModeledTimeSeconds);
    }
    const invalidLegs = a.legs.some(
      (leg) => !["connected", "estimatedAccess"].includes(leg.status) || !numeric(leg.vehicleDistanceMeters) || !numeric(leg.vehicleDurationSeconds) || !numeric(leg.walkDistanceMeters)
    );
    if (invalidLegs) add("invalid-leg", "contract-violation", "Tentativa válida contém perna indisponível, negativa ou não finita.", id);
    else {
      const distance = a.legs.reduce((sum, leg) => sum + (leg.vehicleDistanceMeters as number), 0);
      const seconds = a.legs.reduce((sum, leg) => sum + (leg.vehicleDurationSeconds as number), 0);
      if (
        numeric(m.vehicleDistanceMeters) &&
        numeric(m.vehicleTravelSeconds) &&
        (Math.abs(distance - m.vehicleDistanceMeters) > METERS_TOLERANCE || Math.abs(seconds - m.vehicleTravelSeconds) > SECONDS_TOLERANCE)
      )
        add(
          "vehicle-cost-mismatch",
          "contract-violation",
          "Custo veicular não fecha com o conjunto completo de pernas, incluindo retorno.",
          id,
          { distance, seconds },
          { distance: m.vehicleDistanceMeters, seconds: m.vehicleTravelSeconds }
        );
    }
    cover("operational-parcels", "checked", id);
    if (a.comparisonContext?.deliveries !== undefined) {
      const universe = array(a.comparisonContext.deliveries, "comparisonContext.deliveries").map((value) => {
        const d = object(value, "comparisonContext.delivery");
        return { id: string(d.id, "comparisonContext.delivery.id"), packageIds: strings(d.packageIds, "comparisonContext.packageIds") };
      });
      if (
        !equalMultiset(
          universe.map((d) => d.id),
          expectedIds
        ) ||
        source.deliveries.some(
          (d) =>
            !equalMultiset(
              d.packages.map((p) => p.id),
              universe.find((u) => u.id === d.id)?.packageIds ?? []
            )
        )
      )
        add("comparison-universe-mismatch", "contract-violation", "O protocolo de comparação perdeu/trocou identidade de endereços ou pacotes do cenário executado.", id);
    } else add("comparison-universe-unproven", "insufficient-evidence", "Não há universo de comparação com identidade dos pacotes.", id);

    a.legs.forEach((leg) => {
      if (leg.timeBreakdown?.source === "valhalla") {
        add("valhalla-parcels-source", "measurement-limit", "Parcelas do /route e duração arredondada da matriz são fontes distintas; não exigir igualdade entre elas.", id);
      } else if (leg.timeBreakdown) {
        const components = ["travel", "straight", "rightTurns", "leftTurns", "uTurns", "signals"].map((field) => optionalObject(leg.timeBreakdown![field], `timeBreakdown.${field}`)?.seconds);
        if (
          components.some((value) => !numeric(value)) ||
          (numeric(leg.vehicleDurationSeconds) && Math.abs(components.reduce<number>((sum, value) => sum + (value as number), 0) - leg.vehicleDurationSeconds) > SECONDS_TOLERANCE)
        )
          add("time-parcels-mismatch", "contract-violation", "Parcelas temporais do mesmo motor não fecham; proteções de busca ficam fora do tempo físico.", id);
      }
    });

    if (!matrix) {
      add("matrix-evidence-missing", "insufficient-evidence", "Sem matriz de origem não é possível conferir custos por par nem qualidade de ordenação.", id);
      cover("matrix-cost", "inconclusive", id);
      continue;
    }
    const cost = sumRouteCost(arcs, matrix);
    if (cost.status === "missing") {
      add("matrix-domain-missing", "insufficient-evidence", "Matriz não cobre as âncoras/extremos desta tentativa; não substituir custo agrupado pelo custo de entrega individual.", id);
      cover("matrix-cost", "inconclusive", id);
      continue;
    }
    if (cost.status !== "complete") {
      add("matrix-route-invalid", "contract-violation", "Rota declarada válida usa par desconectado ou inválido na matriz fornecida.", id);
      continue;
    }
    const entries = arcs.map((arc) => matrix.find((entry) => entry.fromId === arc.costFromId && entry.toId === arc.costToId));
    const sameProfiles = entries.every(
      (entry, i) => !entry?.evidence || !a.legs![i]?.evidence || (entry.evidence.providerId === a.legs![i].evidence!.providerId && entry.evidence.profileId === a.legs![i].evidence!.profileId)
    );
    if (!sameProfiles) {
      add("matrix-provenance-mismatch", "insufficient-evidence", "Matriz e pernas declaram motor/perfil diferentes; não comparar como uma única medição.", id);
      cover("matrix-cost", "inconclusive", id);
      continue;
    }
    if (
      numeric(m.vehicleDistanceMeters) &&
      numeric(m.vehicleTravelSeconds) &&
      (Math.abs(cost.distanceMeters! - m.vehicleDistanceMeters) > METERS_TOLERANCE || Math.abs(cost.durationSeconds! - m.vehicleTravelSeconds) > SECONDS_TOLERANCE)
    )
      add("vehicle-cost-mismatch", "contract-violation", "Métrica veicular diverge da soma independente dos arcos da matriz fornecida.", id, cost, {
        distanceMeters: m.vehicleDistanceMeters,
        durationSeconds: m.vehicleTravelSeconds,
      });
    entries.forEach((entry, i) => {
      const recorded = a.legs![i];
      if (
        entry &&
        recorded &&
        numeric(recorded.vehicleDistanceMeters) &&
        numeric(recorded.vehicleDurationSeconds) &&
        (Math.abs(entry.distanceMeters - recorded.vehicleDistanceMeters) > METERS_TOLERANCE || Math.abs(entry.durationSeconds - recorded.vehicleDurationSeconds) > SECONDS_TOLERANCE)
      )
        add(
          "leg-matrix-cost-mismatch",
          "contract-violation",
          "Custo da perna diverge de seu par na matriz, mesmo que os erros se compensem no total.",
          id,
          { from: entry.fromId, to: entry.toId, meters: entry.distanceMeters, seconds: entry.durationSeconds },
          { meters: recorded.vehicleDistanceMeters, seconds: recorded.vehicleDurationSeconds }
        );
      if (entry?.timeBreakdown !== undefined && a.legs![i] && !a.legs![i].timeBreakdown)
        add("time-breakdown-missing", "contract-violation", "Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.", id);
    });
    cover("matrix-cost", "checked", id);
    // Grouped fixed deliveries require a stop-domain endpoint mapping; do not fabricate a bound.
    if (grouped) {
      cover("exact-sequence", "not-applicable", id);
      continue;
    }
    const minimum = enumerateMinimum(expectedIds, activeEndpoints, matrix);
    if (minimum.status === "optimal" && numeric(m.vehicleTravelSeconds)) {
      const gap = m.vehicleTravelSeconds - minimum.cost!;
      if (gap > SECONDS_TOLERANCE)
        add(
          "exact-sequence-gap",
          "quality",
          "Diferença para o mínimo de tempo veicular desta matriz; heurística subótima não é automaticamente defeito e isto não prova ótimo operacional/global.",
          id,
          minimum.cost,
          { vehicleSeconds: m.vehicleTravelSeconds, gapSeconds: gap }
        );
      if (gap < -SECONDS_TOLERANCE) add("below-exact-minimum", "contract-violation", "Custo informado está abaixo do mínimo exato da matriz; custo ou protocolo é inconsistente.", id);
      cover("exact-sequence", "checked", id);
    } else {
      add(
        "exact-bound-unproven",
        "insufficient-evidence",
        "Não há ótimo exato comprovado: matriz incompleta, inválida, inviável ou acima do limite de enumeração.",
        id,
        "até oito entregas",
        minimum.status
      );
      cover("exact-sequence", "inconclusive", id);
    }
  }
  if (!attempts.length) add("attempts-missing", "insufficient-evidence", "Nenhuma tentativa disponível para auditoria.");
  const exitCode = findings.some((f) => f.classification === "contract-violation")
    ? 1
    : findings.some((f) => f.classification === "environment" || f.classification === "insufficient-evidence")
      ? 2
      : 0;
  return {
    schemaVersion: 1,
    runId,
    exitCode,
    findings,
    coverage,
    limitations: [
      "Enumeração limitada a oito entregas; certifica apenas tempo veicular da matriz fornecida.",
      "Sem evidência geográfica independente, não certifica legalidade do OSM, map matching, atendimento real ou desempenho.",
      "Identidade entre formatos usa multiconjunto de rastreios estáveis; quantidade de pontos não precisa coincidir com quantidade de pacotes.",
      "Somas conferem conservação e custos por par; não recalculam serviço/caminhada a partir de regras de campo.",
      "Tolerâncias: 0,001 s e 0,02 m. Código 0 indica ausência de violação somente nos escopos aferidos.",
    ],
  };
}

export interface AuditCliOptions {
  file: string;
  scenario?: string;
  matrix?: string;
  exportedScenario?: string;
  outputDir?: string;
}
export function parseAuditArgs(args: readonly string[]): AuditCliOptions {
  const names: Record<string, keyof AuditCliOptions> = { "--file": "file", "--scenario": "scenario", "--matrix": "matrix", "--exported-scenario": "exportedScenario", "--out-dir": "outputDir" };
  const options: Partial<AuditCliOptions> = {};
  for (let i = 0; i < args.length; i++) {
    const name = names[args[i]];
    if (!name || options[name] !== undefined || !args[i + 1] || args[i + 1].startsWith("--")) throw new Error("Opção desconhecida, repetida ou sem valor.");
    options[name] = args[++i];
  }
  if (!options.file) throw new Error("Informe --file com manifesto ou pacote experimental.");
  return { ...options, file: options.file };
}
function renderReport(report: AuditReport): string {
  return [
    `# Auditoria offline · ${report.runId}`,
    "",
    `Código de saída: ${report.exitCode}. 0: sem violação aferida; 1: contrato violado; 2: evidência/ambiente insuficiente.`,
    "",
    "## Escopo",
    "",
    ...report.coverage.map((item) => `- ${item.scope}: ${item.status}${item.attemptId ? ` · ${item.attemptId}` : ""}`),
    "",
    "## Achados",
    "",
    ...report.findings.map((finding) => `- ${finding.classification} · ${finding.code}${finding.attemptId ? ` · ${finding.attemptId}` : ""}: ${finding.message}`),
    "",
    "## Limites",
    "",
    ...report.limitations.map((limit) => `- ${limit}`),
    "",
  ].join("\n");
}
export function auditCli(args: readonly string[]): { exitCode: 0 | 1 | 2; report?: AuditReport; outputDir?: string; error?: string } {
  try {
    const options = parseAuditArgs(args);
    const inputs: { path: string; sha256: string; bytes: number }[] = [];
    const read = (file: string): unknown => {
      const path = resolve(file);
      if (statSync(path).size > 64 * 1024 * 1024) throw new Error("Entrada excede limite de 64 MiB por arquivo.");
      const bytes = readFileSync(path);
      inputs.push({ path, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length });
      try {
        return JSON.parse(bytes.toString("utf8"));
      } catch {
        throw new Error(`Arquivo JSON inválido: ${path}`);
      }
    };
    const artifact = object(read(options.file), "artifact");
    const input = options.scenario ? { ...artifact, manifest: artifact.manifest ?? artifact, scenario: read(options.scenario) } : artifact;
    const report = {
      ...auditArtifact(input, { matrix: options.matrix ? read(options.matrix) : undefined, exportedScenario: options.exportedScenario ? read(options.exportedScenario) : undefined }),
      inputs,
    };
    const outputDir = resolve(options.outputDir ?? `.mentor-saidas/routing-lab/audit_${new Date().toISOString().replace(/[:.]/g, "-")}`);
    if (existsSync(outputDir) && readdirSync(outputDir).length) throw new Error("Diretório de saída não está vazio; preservar a evidência existente.");
    mkdirSync(outputDir, { recursive: true });
    writeFileSync(
      join(outputDir, "findings.json"),
      JSON.stringify(report, (_key, value: unknown) => (typeof value === "number" && !Number.isFinite(value) ? { nonFinite: String(value) } : value), 2) + "\n",
      { flag: "wx" }
    );
    writeFileSync(join(outputDir, "report.md"), renderReport(report), { flag: "wx" });
    return { exitCode: report.exitCode, report, outputDir };
  } catch (error) {
    return { exitCode: 2, error: error instanceof Error ? error.message : "Falha na leitura/configuração da auditoria." };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = auditCli(process.argv.slice(2));
  console.log(JSON.stringify({ exitCode: result.exitCode, outputDir: result.outputDir, findings: result.report?.findings.length, error: result.error }));
  process.exitCode = result.exitCode;
}

/**
 * browser/historyHelpers.ts - Utilitários de apresentação e extração de metadados para o histórico de experimentos.
 */

import type { LabRunManifest } from "../core/manifest";

/** Ordena uma cópia das rodadas, mantendo datas válidas antes das inválidas. */
export function sortRunsNewestFirst(runs: readonly LabRunManifest[]): LabRunManifest[] {
  return [...runs].sort((a, b) => {
    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    const validA = Number.isFinite(timeA);
    const validB = Number.isFinite(timeB);

    if (validA && validB && timeA !== timeB) return timeB - timeA;
    if (validA !== validB) return validA ? -1 : 1;
    return a.runId.localeCompare(b.runId);
  });
}

/** Identifica apenas formatos de fingerprint cujo motor é conhecido com segurança. */
export function getRoutingEngineLabel(fingerprint: string | undefined): string {
  if (fingerprint === "valhalla:local") return "Valhalla (Local)";
  if (fingerprint === "synthetic_geodesic_v1") return "Geodésico (Sintético)";
  if (fingerprint && /^[a-f\d]{64}$/i.test(fingerprint)) return "Local (A*)";
  if (fingerprint && /^[a-f\d]{64}:time$/i.test(fingerprint)) return "A* por tempo (protótipo)";
  return "não identificado";
}

/**
 * Detecta se a rodada foi executada sobre um romaneio editado/podado.
 */
export function isManifestEdited(run: LabRunManifest): boolean {
  const scen = run.scenario;
  if (!scen) {
    return run.scenarioName.toLowerCase().includes("editado") || run.runId.includes("edited");
  }
  return (
    Boolean(scen.parentScenarioId) ||
    scen.id.includes("edited") ||
    scen.id.includes("scen_edited_") ||
    scen.title.toLowerCase().includes("editado") ||
    run.scenarioName.toLowerCase().includes("editado") ||
    scen.comparisonScope?.mode === "reference_subset"
  );
}

/**
 * Limpa o nome do cenário removendo menções redundantes/antigas de contagens de paradas e tags repetidas.
 */
export function formatScenarioDisplayName(scenarioName: string): string {
  const cleaned = scenarioName
    .replace(/\s*\(\d+\s*paradas?[^)]*\)/gi, "")
    .replace(/\s*\(\d+\s*pacotes?[^)]*\)/gi, "")
    .replace(/\s*\(Editado[^)]*\)/gi, "")
    .replace(/\s*\[Recorte[^\]]*\]/gi, "")
    .replace(/,\s*\d+\s*pacotes?\)/gi, ")")
    .replace(/^Romaneio:\s*/i, "")
    .replace(/^Roteiro:\s*/i, "")
    .trim();

  return cleaned || scenarioName;
}

/**
 * Extrai os últimos 4 caracteres do código AT associado ao manifesto ou cenário.
 */
export function extractShortAtCode(run: LabRunManifest): { shortAt?: string; fullAt?: string } {
  // 1. Diretamente de atCodes
  const atList = (run as { atCodes?: readonly string[] }).atCodes ?? run.scenario?.atCodes;
  if (atList && atList.length > 0) {
    const fullAt = atList[0].trim();
    const clean = fullAt.replace(/[^A-Za-z0-9]/g, "");
    if (clean.length >= 4) {
      return { shortAt: clean.slice(-4).toUpperCase(), fullAt };
    }
    return { shortAt: clean.toUpperCase(), fullAt };
  }

  // 2. Do referenceRoute (se veio de rota do app)
  const routeName = run.scenario?.referenceRoute?.routeName;
  if (routeName && /^[A-Z0-9]{4}$/i.test(routeName.trim())) {
    return { shortAt: routeName.trim().toUpperCase(), fullAt: routeName.trim() };
  }

  // 3. De regex no título, nome do arquivo ou notas das entregas
  const textCandidates = [run.scenarioName, run.scenario?.title, run.scenario?.sourceFileName].filter(Boolean) as string[];

  for (const text of textCandidates) {
    const match = text.match(/\bAT[-_]?([A-Za-z0-9]{4})\b/i) ?? text.match(/\[([A-Za-z0-9]{4})\]/i);
    if (match?.[1]) {
      return { shortAt: match[1].toUpperCase(), fullAt: match[0] };
    }
  }

  // 4. Inspeciona pacotes
  if (run.scenario?.deliveries) {
    for (const d of run.scenario.deliveries) {
      for (const p of d.packages) {
        const raw = (p as { rawData?: Record<string, unknown> }).rawData;
        if (raw) {
          for (const [k, v] of Object.entries(raw)) {
            if (/at/i.test(k) && typeof v === "string" && v.trim()) {
              const fullAt = v.trim();
              const clean = fullAt.replace(/[^A-Za-z0-9]/g, "");
              if (clean.length >= 4) {
                return { shortAt: clean.slice(-4).toUpperCase(), fullAt };
              }
            }
          }
        }
      }
    }
  }

  return {};
}

/**
 * Extrai o bairro predominante do cenário ou manifesto a partir de lista autônoma de bairros do Rio de Janeiro.
 */
export function extractManifestNeighborhood(run: LabRunManifest): string | undefined {
  const KNOWN_NEIGHBORHOODS = [
    "Copacabana",
    "Ipanema",
    "Leblon",
    "Lagoa",
    "Botafogo",
    "Flamengo",
    "Leme",
    "Gávea",
    "Humaitá",
    "Laranjeiras",
    "Catete",
    "Glória",
    "Centro",
    "São Conrado",
    "Barra da Tijuca",
    "Recreio dos Bandeirantes",
    "Tijuca",
    "Vila Isabel",
    "Grajaú",
    "Maracanã",
    "Urca",
    "Jardim Botânico",
    "Ilha do Governador",
    "Santa Teresa",
    "Méier",
    "Madureira",
    "Bangu",
    "Campo Grande",
  ];

  // 1. Tenta extrair das notas ou endereços das entregas
  const deliveries = run.scenario?.deliveries;
  if (deliveries && deliveries.length > 0) {
    const neighborhoodCounts: Record<string, number> = {};

    for (const d of deliveries) {
      const candidates = [d.notes, ...d.packages.map((p) => p.addressRaw)].filter(Boolean) as string[];
      for (const text of candidates) {
        const lower = text.toLowerCase();
        for (const neigh of KNOWN_NEIGHBORHOODS) {
          const regex = new RegExp(`(^|[^a-z0-9])${neigh.toLowerCase()}([^a-z0-9]|$)`, "i");
          if (regex.test(lower)) {
            neighborhoodCounts[neigh] = (neighborhoodCounts[neigh] || 0) + 1;
            break;
          }
        }
      }
    }

    const sorted = Object.entries(neighborhoodCounts).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) {
      return sorted[0][0];
    }
  }

  // 2. Busca no título do cenário ou no nome do arquivo
  const textCandidates = [run.scenarioName, run.scenario?.title, run.scenario?.sourceFileName].filter(Boolean) as string[];

  for (const text of textCandidates) {
    const lower = text.toLowerCase();
    for (const neigh of KNOWN_NEIGHBORHOODS) {
      const regex = new RegExp(`(^|[^a-z0-9])${neigh.toLowerCase()}([^a-z0-9]|$)`, "i");
      if (regex.test(lower)) {
        return neigh;
      }
    }
  }

  return undefined;
}

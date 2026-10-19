/**
 * browser/components/labMapPopups.ts - Módulo desacoplado de popups, marcadores e tratamento
 * de endereços para o mapa do laboratório de roteirização (TASK-RF-088).
 *
 * Centraliza e padroniza a formatação de tooltips e popups para Leaflet, garantindo paridade
 * de informações entre paradas individuais e agrupadas, desmembramento de tempo de atendimento
 * e sanitização de IDs crus.
 */

import L from "leaflet";
import type { NormalizedDelivery, OperationalAssumptions } from "../../core/types";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "../../core/types";
import { escapeHtml } from "../../../../src/utils/escapeHtml";
import { formatDuration } from "../../core/formatDuration";

// Reexporta o formatador único do laboratório (TASK-BG-066) para os consumidores deste módulo.
export { formatDuration };

export interface WalkTotalsLike {
  readonly totalMeters: number;
  readonly networkMeters: number;
  readonly finalLegMeters: number;
  readonly walkingSeconds: number;
}

export interface DeliveryServiceBreakdown {
  readonly serviceSeconds: number;
  readonly baseSeconds: number;
  readonly extraPackageSeconds: number;
  readonly extraPackagesCount: number;
  readonly unitCount?: number;
}

export interface AnchorTooltipParams {
  readonly seqNumber: number;
  readonly isGrouped: boolean;
  readonly addressCount: number;
  readonly packageCount: number;
  readonly walkHtml?: string;
  readonly serviceTimeHtml: string;
  readonly overheadSeconds: number;
  readonly totalStopSeconds: number;
  readonly radiusMeters?: number;
  readonly radiusLabel?: string;
  /** Maior linha aérea âncora -> endereço da parada (confere o raio). */
  readonly maxDistAnchorMeters?: number;
  /** Maior caminhada âncora -> endereço pela rede + trecho final (confere o limite a pé), quando a rodada mediu. */
  readonly maxWalkFromAnchorMeters?: number;
  readonly walkLimitMeters?: number;
  /** Receita que forma as próprias paradas com o card desligado: o limite dela no lugar do raio do card (TASK-BG-092). */
  readonly ownStopsWalkLimitMeters?: number;
  readonly isCollapsible?: boolean;
}

/** Distância de um endereço até a âncora (ou o veículo, no modo individual), nas duas leituras (TASK-BG-070). */
export interface AnchorDistanceParams {
  /** Rede até o ponto em frente ao endereço + trecho final até o pino: o que a conta e o limite a pé usam. */
  readonly walk?: WalkTotalsLike & { readonly networkProven?: boolean };
  /** Linha aérea única âncora -> pino: o que o raio da âncora confere. */
  readonly airMeters?: number;
  readonly target?: "âncora" | "veículo";
  readonly walkLimitMeters?: number;
  readonly radiusMeters?: number;
}

const NO_NETWORK_MEASURE = `<span style="color: #64748b;">sem medida pela rede nesta rodada</span>`;

/** Limite a pé ao lado da caminhada, com aviso quando estoura. */
const walkLimitSuffix = (meters: number, limit: number | undefined): string =>
  limit === undefined ? "" : meters > limit ? ` · ⚠️ acima do limite a pé de ${formatDist(limit)}` : ` · limite a pé ${formatDist(limit)}`;

/**
 * As duas leituras da distância até a âncora, cada uma com o seu rótulo (TASK-BG-070): a pé (soma das duas linhas,
 * pino -> meio-fio e meio-fio -> âncora pela rede), que confere o limite de caminhada, e a linha aérea, que confere
 * o raio. Sem medida pela rede, diz que não há medida em vez de mostrar outra distância no lugar.
 */
export const buildAnchorDistanceHtml = (params: AnchorDistanceParams): string => {
  const to = params.target === "veículo" ? "o veículo" : "a âncora";
  const walk = params.walk;
  let html = `🚶 A pé até ${to}: `;
  if (!walk) html += NO_NETWORK_MEASURE;
  else if (!Number.isFinite(walk.totalMeters)) html += `<span style="color: #64748b;">sem caminho pela rede até o endereço</span>`;
  else
    html +=
      `<strong>${formatDist(walk.totalMeters)}</strong> (rede ${formatDist(walk.networkMeters)} + trecho final ${formatDist(walk.finalLegMeters)}) · ⏱️ <strong>${formatDuration(walk.walkingSeconds)}</strong>` +
      `${walk.networkProven === false ? " · estimado (sem prova de rede)" : ""}${walkLimitSuffix(walk.totalMeters, params.walkLimitMeters)}`;
  html += "<br/>";
  if (params.airMeters !== undefined) {
    const radius =
      params.radiusMeters === undefined ? "" : params.airMeters > params.radiusMeters ? ` · ⚠️ fora do raio de ${formatDist(params.radiusMeters)}` : ` · raio ${formatDist(params.radiusMeters)}`;
    html += `📏 Linha aérea até ${to}: <strong>${formatDist(params.airMeters)}</strong>${radius}<br/>`;
  }
  return html;
};

/** O endereço mais distante da âncora nas duas leituras: a pé (limite de caminhada) e linha aérea (raio). */
export const buildFarthestFromAnchorHtml = (params: { readonly maxWalkMeters?: number; readonly maxAirMeters?: number; readonly walkLimitMeters?: number }): string => {
  let html =
    params.maxWalkMeters === undefined
      ? `🚶 Endereço mais distante a pé da âncora: ${NO_NETWORK_MEASURE}<br/>`
      : `🚶 Endereço mais distante a pé da âncora (rede + trecho final): <strong>${formatDist(params.maxWalkMeters)}</strong>${walkLimitSuffix(params.maxWalkMeters, params.walkLimitMeters)}<br/>`;
  if (params.maxAirMeters !== undefined) {
    html += `📏 Endereço mais distante em linha aérea da âncora: <strong>${formatDist(params.maxAirMeters)}</strong><br/>`;
  }
  return html;
};

/**
 * Limite de caminhada da receita que forma as próprias paradas, no lugar do raio e do limite do card desligado
 * (TASK-BG-092). Ela mede até a frente do endereço, sem o trecho final; a medida do popup inclui o trecho final,
 * então não há comparação ⚠️, que daria aviso falso.
 */
export const buildOwnStopsWalkLimitHtml = (maxWalkFromStopMeters: number): string =>
  `🎯 Distância Máxima a Pé desde a Parada (receita): <strong>${formatDist(maxWalkFromStopMeters)}</strong> pela rede até a frente do endereço, sem o trecho final<br/>`;

export interface AnchorIconOptions {
  readonly seqNumber?: number;
  readonly isGrouped?: boolean;
  readonly size?: number;
  readonly title?: string;
}

const LOWERCASE_WORDS = new Set(["de", "da", "do", "das", "dos", "e"]);

const toTitleCase = (text: string): string => {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && LOWERCASE_WORDS.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
};

/**
 * Formata distância em metros ou quilômetros de maneira legível.
 */
export const formatDist = (meters?: number): string => {
  if (meters === undefined || isNaN(meters)) return "—";
  // Distância infinita é o trecho que a malha não alcança (TASK-BG-094), não um número.
  if (!Number.isFinite(meters)) return "sem caminho";
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
};

/**
 * Gera HTML padrão com totais de caminhada (rede + trecho final).
 */
export const walkTotalsHtml = (walk: WalkTotalsLike): string =>
  `🚶 Caminhada total (rede + trecho final): <strong>${formatDist(walk.totalMeters)}</strong><br/>` +
  `&nbsp;&nbsp;&nbsp;Pela rede: <strong>${formatDist(walk.networkMeters)}</strong> · Trecho final (pino ↔ rua): <strong>${formatDist(walk.finalLegMeters)}</strong><br/>` +
  `⏱️ Tempo a pé: <strong>${formatDuration(walk.walkingSeconds)}</strong><br/>`;

/**
 * Sanitiza identificadores e notas de endereços brutos gerados durante importação
 * (como `addr?:...`, `stop_addr?:...`, `addr:...|...`, `addr!:...`),
 * convertendo para uma apresentação limpa e legível.
 */
export const formatFriendlyAddress = (rawAddressOrId?: string | null): string => {
  if (!rawAddressOrId || !rawAddressOrId.trim()) return "—";

  const trimmed = rawAddressOrId.trim();

  // Remove prefixo stop_ se presente para análise
  const withoutStop = trimmed.startsWith("stop_") ? trimmed.slice(5) : trimmed;

  // 1. Não confirmado: addr?:<texto>@<coord> ou addr?:<texto>
  if (withoutStop.startsWith("addr?:")) {
    const afterPrefix = withoutStop.slice(6);
    const atIdx = afterPrefix.indexOf("@");
    const addressText = atIdx >= 0 ? afterPrefix.slice(0, atIdx) : afterPrefix;
    return toTitleCase(addressText.trim());
  }

  // 2. Confirmado: addr:<logradouro>|<numero>
  if (withoutStop.startsWith("addr:")) {
    const pipeIdx = withoutStop.indexOf("|");
    if (pipeIdx >= 0) {
      const street = withoutStop.slice(5, pipeIdx).trim();
      const number = withoutStop.slice(pipeIdx + 1).trim();
      return `${toTitleCase(street)}, ${number}`;
    }
  }

  // 3. Não identificado: addr!:<indice>
  if (withoutStop.startsWith("addr!:")) {
    const index = withoutStop.slice(6).trim();
    return `Endereço #${index}`;
  }

  return trimmed;
};

/**
 * Calcula o detalhamento do tempo de serviço (base + pacotes adicionais).
 */
export const computeDeliveryServiceBreakdown = (delivery: NormalizedDelivery, assumptions?: OperationalAssumptions): DeliveryServiceBreakdown => {
  const effectiveAssumptions = assumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;
  const packages = delivery.packages ?? [];
  const pkgCount = Math.max(1, packages.length);

  if (effectiveAssumptions.serviceTimeModel === "legacy_constant") {
    return {
      serviceSeconds: effectiveAssumptions.baseDeliverySeconds,
      baseSeconds: effectiveAssumptions.baseDeliverySeconds,
      extraPackageSeconds: 0,
      extraPackagesCount: 0,
      unitCount: 1,
    };
  }

  if (effectiveAssumptions.serviceTimeModel === "per_point_and_package") {
    const extraPackageSeconds = packages.length * effectiveAssumptions.additionalPackageSeconds;
    return {
      serviceSeconds: effectiveAssumptions.baseDeliverySeconds + extraPackageSeconds,
      baseSeconds: effectiveAssumptions.baseDeliverySeconds,
      extraPackageSeconds,
      extraPackagesCount: packages.length,
      unitCount: 1,
    };
  }

  const unitKeys = new Set<string>();
  for (const pkg of packages) {
    if (pkg.deliveryUnitKey) {
      unitKeys.add(pkg.deliveryUnitKey);
    }
  }

  const unitCount = unitKeys.size > 0 ? unitKeys.size : 1;
  const extraPackagesCount = Math.max(0, pkgCount - unitCount);
  const baseSeconds = unitCount * effectiveAssumptions.baseDeliverySeconds;
  const extraPackageSeconds = extraPackagesCount * effectiveAssumptions.additionalPackageSeconds;
  const serviceSeconds = baseSeconds + extraPackageSeconds;

  return {
    serviceSeconds,
    baseSeconds,
    extraPackageSeconds,
    extraPackagesCount,
    unitCount,
  };
};

/**
 * Calcula o detalhamento consolidado para múltiplas entregas (ex: parada agrupada).
 */
export const computeDeliveriesServiceBreakdown = (deliveries: readonly NormalizedDelivery[], assumptions?: OperationalAssumptions): DeliveryServiceBreakdown => {
  let totalService = 0;
  let totalBase = 0;
  let totalExtraSeconds = 0;
  let totalExtraCount = 0;
  let totalUnits = 0;

  for (const delivery of deliveries) {
    const bd = computeDeliveryServiceBreakdown(delivery, assumptions);
    totalService += bd.serviceSeconds;
    totalBase += bd.baseSeconds;
    totalExtraSeconds += bd.extraPackageSeconds;
    totalExtraCount += bd.extraPackagesCount;
    totalUnits += bd.unitCount ?? 1;
  }

  return {
    serviceSeconds: totalService,
    baseSeconds: totalBase,
    extraPackageSeconds: totalExtraSeconds,
    extraPackagesCount: totalExtraCount,
    unitCount: totalUnits,
  };
};

/**
 * Renderiza o HTML do tempo de entrega com detalhamento de base e adicionais por pacotes.
 */
export const renderDeliveryServiceTimeHtml = (target: NormalizedDelivery | readonly NormalizedDelivery[] | DeliveryServiceBreakdown, assumptions?: OperationalAssumptions): string => {
  const breakdown: DeliveryServiceBreakdown = Array.isArray(target)
    ? computeDeliveriesServiceBreakdown(target, assumptions)
    : "serviceSeconds" in target && "baseSeconds" in target
      ? (target as DeliveryServiceBreakdown)
      : computeDeliveryServiceBreakdown(target as NormalizedDelivery, assumptions);

  const totalStr = formatDuration(breakdown.serviceSeconds);
  const baseStr = formatDuration(breakdown.baseSeconds);

  if (breakdown.extraPackagesCount > 0 && breakdown.extraPackageSeconds > 0) {
    const extraLabel = breakdown.extraPackagesCount === 1 ? "1 pacote adicional" : `${breakdown.extraPackagesCount} pacotes adicionais`;
    const extraTimeStr = formatDuration(breakdown.extraPackageSeconds);
    return `⏱️ Tempo de entrega: <strong>${totalStr}</strong> (base: ${baseStr} + ${extraLabel}: ${extraTimeStr})`;
  }

  return `⏱️ Tempo de entrega: <strong>${totalStr}</strong> (base: ${baseStr})`;
};

/**
 * Constrói o HTML padronizado para tooltips de âncoras viárias (veículo estacionado).
 * Mantém paridade de detalhe entre paradas individuais e agrupadas.
 */
export const buildAnchorTooltipHtml = (params: AnchorTooltipParams): string => {
  const badgeColor = params.isGrouped ? "#ea580c" : "#3b82f6";
  const badgeLabel = params.isGrouped ? "AGRUPADA" : "INDIVIDUAL";
  const addressLabel = params.addressCount === 1 ? "1 endereço" : `${params.addressCount} endereços`;
  const packageLabel = params.packageCount === 1 ? "1 pacote" : `${params.packageCount} pacotes`;
  const overheadStr = formatDuration(params.overheadSeconds);
  const totalStr = formatDuration(params.totalStopSeconds);

  let html = `<strong>🚗 Âncora Viária #${escapeHtml(String(params.seqNumber))}</strong> <span style="background: ${badgeColor}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 10px; font-weight: bold;">${badgeLabel}</span><br/>`;
  html += `Veículo estacionado na via · <strong>${addressLabel} a pé</strong> (📦 ${packageLabel})<br/>`;

  if (params.walkHtml) {
    html += params.walkHtml;
  }

  html += `${params.serviceTimeHtml}<br/>`;
  html += `🛑 Tempo de parada (veículo): <strong>${overheadStr}</strong><br/>`;
  html += `⏳ Tempo total na parada: <strong>${totalStr}</strong><br/>`;

  if (params.ownStopsWalkLimitMeters !== undefined) {
    html += buildOwnStopsWalkLimitHtml(params.ownStopsWalkLimitMeters);
  } else if (params.radiusMeters !== undefined) {
    const rLabel = params.radiusLabel ?? "Raio de agrupamento";
    html += `🎯 ${escapeHtml(rLabel)}: <strong>${params.radiusMeters} m</strong><br/>`;
  }

  html += buildFarthestFromAnchorHtml({ maxWalkMeters: params.maxWalkFromAnchorMeters, maxAirMeters: params.maxDistAnchorMeters, walkLimitMeters: params.walkLimitMeters });

  if (params.isCollapsible) {
    html += `<span style="color: #ea580c; font-size: 10px; font-weight: 600;">👆 Duplo-clique para recolher parada</span>`;
  } else {
    html += `<span style="color: #64748b; font-size: 10px;">Âncora do veículo na via pública</span>`;
  }

  return html;
};

/**
 * Cria o ícone padronizado para âncoras viárias no Leaflet (círculo com emoji de carro).
 */
export const createAnchorIcon = (options?: AnchorIconOptions): L.DivIcon => {
  const size = options?.size ?? 24;
  const half = Math.round(size / 2);
  const titleAttr = options?.title ? ` title="${escapeHtml(options.title)}"` : options?.seqNumber !== undefined ? ` title="Âncora do veículo da Parada #${escapeHtml(String(options.seqNumber))}"` : "";

  const fontSize = size >= 28 ? "13px" : size >= 24 ? "12px" : "10px";

  const html = `<div style="background-color: #ea580c; color: #ffffff; width: ${size}px; height: ${size}px; border-radius: 50%; border: 2px solid #ffffff; box-shadow: 0 0 0 2px #ea580c, 0 2px 6px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; font-size: ${fontSize}; cursor: pointer;"${titleAttr}>🚗</div>`;

  return L.divIcon({
    className: "routing-lab-stop-anchor-pin",
    html,
    iconSize: [size, size],
    iconAnchor: [half, half],
  });
};

export interface AddressPinTooltipParams {
  readonly seqNumber: number;
  readonly isGrouped: boolean;
  readonly memberIndex?: number;
  readonly memberTotal?: number;
  readonly locationTypeLabel: string;
  readonly locationTypeColor: string;
  readonly formattedAddress: string;
  readonly notes?: string;
  readonly packagesHtml: string;
  readonly serviceTimeHtml: string;
  /** Até a âncora (ou o veículo): a pé pela rede + trecho final e linha aérea (TASK-BG-070). */
  readonly anchorDistance?: AnchorDistanceParams;
  readonly isFocused?: boolean;
}

/**
 * Constrói o HTML padronizado para tooltips de pinos de endereços (focado no ponto de entrega).
 * Não inclui métricas da parada do veículo para eliminar a inversão conceitual.
 */
export const buildAddressPinTooltipHtml = (params: AddressPinTooltipParams): string => {
  const memberLabel =
    params.isGrouped && params.memberIndex !== undefined && params.memberTotal !== undefined
      ? `Endereço ${params.memberIndex + 1}/${params.memberTotal} · Parada #${escapeHtml(String(params.seqNumber))}`
      : `Endereço · Parada #${escapeHtml(String(params.seqNumber))}`;

  let html = `<strong>📍 ${memberLabel}</strong> <span style="background: ${params.locationTypeColor}; color: white; padding: 1px 4px; border-radius: 3px; font-size: 9px; font-weight: bold;">${escapeHtml(params.locationTypeLabel.toUpperCase())}</span><br/>`;

  html += `<strong>${escapeHtml(params.formattedAddress)}</strong><br/>`;

  if (params.notes && params.notes.trim() && params.notes.trim() !== params.formattedAddress.trim() && !params.notes.includes("addr?:") && !params.notes.includes("addr:")) {
    html += `<span style="color: #64748b; font-size: 11px;">Notas: ${escapeHtml(params.notes.trim())}</span><br/>`;
  }

  html += `${params.packagesHtml}<br/>`;
  html += `${params.serviceTimeHtml}<br/>`;

  if (params.anchorDistance) {
    html += buildAnchorDistanceHtml(params.anchorDistance);
  }

  html += `<span style="color: #ea580c; font-size: 10px; font-weight: 600;">👆 Clique para inspecionar no painel</span>`;

  return html;
};

export interface WalkLegTooltipParams {
  readonly legIndex: number;
  readonly totalLegs: number;
  readonly fromLabel: string;
  readonly toLabel: string;
  readonly totalMeters: number;
  readonly totalSeconds: number;
  readonly networkMeters: number;
  readonly networkSeconds: number;
  readonly finalLegFromMeters?: number;
  readonly finalLegFromSeconds?: number;
  readonly finalLegToMeters?: number;
  readonly finalLegToSeconds?: number;
  readonly isNetwork?: boolean;
  readonly streetNames?: readonly string[];
  readonly stopSeqNumber: number;
  readonly stopTotalMeters?: number;
  readonly stopTotalSeconds?: number;
}

/**
 * Constrói o HTML padronizado para tooltips e popups de trechos de caminhada a pé (perna de IDA).
 * Unifica e padroniza a exibição entre o traço da rua e os traços de acesso (pino ↔ rua),
 * garantindo consistência com o card de inspeção (LegInspector).
 */
export const buildWalkLegTooltipHtml = (params: WalkLegTooltipParams): string => {
  const distTotalStr = formatDist(params.totalMeters);
  const timeTotalStr = formatDuration(params.totalSeconds);
  const networkDistStr = formatDist(params.networkMeters);
  const networkTimeStr = formatDuration(params.networkSeconds);

  let html = `<strong>🚶 Caminhada a Pé · Trecho ${params.legIndex + 1}/${params.totalLegs} (IDA)</strong><br/>`;
  html += `De: ${escapeHtml(params.fromLabel)}<br/>`;
  html += `Para: ${escapeHtml(params.toLabel)}<br/>`;
  html += `Distância total do trecho: <strong>${distTotalStr}</strong><br/>`;
  html += `Tempo total do trecho: <strong>${timeTotalStr}</strong><br/>`;

  html += `<div style="font-size: 11px; margin-top: 4px; padding-top: 4px; border-top: 1px solid rgba(0,0,0,0.15);">`;
  if (params.finalLegFromMeters && params.finalLegFromMeters > 0) {
    const fromDistStr = formatDist(params.finalLegFromMeters);
    const fromTimeStr = formatDuration(params.finalLegFromSeconds ?? 0);
    html += `• Saída (pino ➔ rua): <strong>${fromDistStr}</strong> (${fromTimeStr})<br/>`;
  }
  html += `• Pela rede${params.isNetwork ? "" : " (estimada)"}: <strong>${networkDistStr}</strong> (${networkTimeStr})<br/>`;
  if (params.finalLegToMeters && params.finalLegToMeters > 0) {
    const toDistStr = formatDist(params.finalLegToMeters);
    const toTimeStr = formatDuration(params.finalLegToSeconds ?? 0);
    html += `• Chegada (rua ➔ pino): <strong>${toDistStr}</strong> (${toTimeStr})<br/>`;
  }
  html += `</div>`;

  if (params.streetNames && params.streetNames.length > 0) {
    html += `🛣️ Vias a pé: <strong>${escapeHtml(params.streetNames.join(" ➔ "))}</strong><br/>`;
  }

  if (params.stopTotalMeters !== undefined && params.stopTotalSeconds !== undefined) {
    const stopDistStr = formatDist(params.stopTotalMeters);
    const stopTimeStr = formatDuration(params.stopTotalSeconds);
    html += `<span style="color: #64748b; font-size: 10px;">Parada #${escapeHtml(String(params.stopSeqNumber))} · Total circular: ${stopDistStr} (${stopTimeStr}) no ícone da âncora</span>`;
  }

  return html;
};

export interface AccessLineTooltipParams {
  readonly addressLabel: string;
  readonly stopSeqNumber: number;
  readonly accessMeters: number;
  readonly accessSeconds: number;
}

/**
 * Constrói o HTML para o traço de acesso isolado no circuito completo quando inativo.
 */
export const buildAccessLineTooltipHtml = (params: AccessLineTooltipParams): string => {
  const distStr = formatDist(params.accessMeters);
  const timeStr = formatDuration(params.accessSeconds);

  let html = `<strong>Trecho final a pé (meio-fio ➔ endereço)</strong><br/>`;
  html += `${escapeHtml(params.addressLabel)} · Parada #${escapeHtml(String(params.stopSeqNumber))}<br/>`;
  html += `Distância (linha reta): <strong>${distStr}</strong> · Tempo: <strong>${timeStr}</strong><br/>`;
  html += `<span style="color: #ea580c; font-size: 10px; font-weight: 600;">👆 Clique para inspecionar o trecho a pé</span>`;

  return html;
};

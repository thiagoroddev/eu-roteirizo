import { describe, it, expect } from "vitest";
import L from "leaflet";
import type { NormalizedDelivery, OperationalAssumptions } from "../../core/types";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "../../core/types";
import {
  formatFriendlyAddress,
  renderDeliveryServiceTimeHtml,
  buildAnchorTooltipHtml,
  buildAddressPinTooltipHtml,
  buildAnchorDistanceHtml,
  buildOwnStopsWalkLimitHtml,
  buildWalkLegTooltipHtml,
  buildAccessLineTooltipHtml,
  createAnchorIcon,
  formatDist,
  formatDuration,
} from "./labMapPopups";

describe("labMapPopups", () => {
  describe("formatDist", () => {
    it("formats meters below 1000 without km", () => {
      expect(formatDist(45.2)).toBe("45 m");
      expect(formatDist(0)).toBe("0 m");
    });

    it("formatDist sem caminho (TASK-BG-094): distância infinita não sai Infinity km", () => {
      expect(formatDist(Infinity)).toBe("sem caminho");
    });

    it("formats meters above or equal to 1000 in km with two decimals", () => {
      expect(formatDist(1250)).toBe("1.25 km");
      expect(formatDist(1000)).toBe("1.00 km");
    });

    it("handles undefined or NaN", () => {
      expect(formatDist(undefined)).toBe("—");
      expect(formatDist(NaN)).toBe("—");
    });
  });

  describe("formatDuration", () => {
    it("formats seconds below 60 as s", () => {
      expect(formatDuration(45)).toBe("45 s");
    });

    it("formats minutes below 60 as min", () => {
      expect(formatDuration(180)).toBe("3 min");
      expect(formatDuration(210)).toBe("3min 30s");
    });

    it("formats hours and minutes when 60 minutes or more", () => {
      expect(formatDuration(3660)).toBe("1h 1min");
    });

    it("handles undefined or NaN or non-finite", () => {
      expect(formatDuration(undefined)).toBe("—");
      expect(formatDuration(NaN)).toBe("—");
    });
  });

  describe("formatFriendlyAddress", () => {
    it("sanitiza IDs crus com prefixo addr?: e sufixo de coordenadas", () => {
      const raw = "addr?:avenida epitacio pessoa s n clube dos caicaras@-22.9813174,-43.2136324";
      const formatted = formatFriendlyAddress(raw);
      expect(formatted).not.toContain("addr?:");
      expect(formatted).not.toContain("@");
      expect(formatted).not.toContain("-22.9813174");
      expect(formatted).toBe("Avenida Epitacio Pessoa S N Clube dos Caicaras");
    });

    it("sanitiza IDs de parada com prefixo stop_addr?:", () => {
      const raw = "stop_addr?:rua visc de piraja 156@-22.984,-43.205";
      const formatted = formatFriendlyAddress(raw);
      expect(formatted).not.toContain("stop_addr?:");
      expect(formatted).toBe("Rua Visc de Piraja 156");
    });

    it("sanitiza IDs confirmados no formato addr:logradouro|numero", () => {
      const raw = "addr:rua visc de piraja|156";
      const formatted = formatFriendlyAddress(raw);
      expect(formatted).toBe("Rua Visc de Piraja, 156");
    });

    it("sanitiza IDs não identificados addr!:indice", () => {
      const raw = "addr!:12";
      const formatted = formatFriendlyAddress(raw);
      expect(formatted).toBe("Endereço #12");
    });

    it("preserva endereços normais sem formatação especial de ID", () => {
      const normal = "Rua Visconde de Pirajá, 156 - Ipanema";
      expect(formatFriendlyAddress(normal)).toBe(normal);
    });

    it("retorna traço para strings vazias ou nulas", () => {
      expect(formatFriendlyAddress("")).toBe("—");
      expect(formatFriendlyAddress(null)).toBe("—");
      expect(formatFriendlyAddress(undefined)).toBe("—");
    });
  });

  describe("renderDeliveryServiceTimeHtml", () => {
    const mockAssumptions: OperationalAssumptions = {
      ...DEFAULT_OPERATIONAL_ASSUMPTIONS,
      baseDeliverySeconds: 180, // 3 min
      additionalPackageSeconds: 30, // 30s
      serviceTimeModel: "app_profile",
    };

    const createMockDelivery = (overrides: Partial<NormalizedDelivery>): NormalizedDelivery => ({
      id: "del-1",
      pointId: "1",
      coordinate: { lat: -22.98, lng: -43.2 },
      roadProjection: { position: { lat: -22.98, lng: -43.2 } },
      estimatedAccessMeters: 5,
      importedSequence: 1,
      packages: [],
      ...overrides,
    });

    it("renderiza tempo base quando há apenas 1 pacote", () => {
      const delivery = createMockDelivery({
        id: "del-1",
        pointId: "1",
        packages: [
          {
            id: "pkg-1",
            trackingNumber: "TRK1",
            deliveryUnitKey: "unit-1",
          },
        ],
      });

      const html = renderDeliveryServiceTimeHtml(delivery, mockAssumptions);
      expect(html).toContain("⏱️ Tempo de entrega:");
      expect(html).toContain("3 min");
      expect(html).toContain("base: 3 min");
      expect(html).not.toContain("adicional");
    });

    it("desmembra tempo base e tempo adicional por pacotes múltiplos", () => {
      const delivery = createMockDelivery({
        id: "del-2",
        pointId: "2",
        packages: [
          { id: "pkg-1", trackingNumber: "TRK1", deliveryUnitKey: "unit-1" },
          { id: "pkg-2", trackingNumber: "TRK2", deliveryUnitKey: "unit-1" },
          { id: "pkg-3", trackingNumber: "TRK3", deliveryUnitKey: "unit-1" },
        ],
      });

      // 1 unit = 180s base. 2 pacotes extras = 2 * 30s = 60s. Total = 240s = 4 min.
      const html = renderDeliveryServiceTimeHtml(delivery, mockAssumptions);
      expect(html).toContain("4 min");
      expect(html).toContain("base: 3 min");
      expect(html).toContain("2 pacotes adicionais: 1 min");
    });

    it("desmembra singular para 1 pacote adicional", () => {
      const delivery = createMockDelivery({
        id: "del-3",
        pointId: "3",
        packages: [
          { id: "pkg-1", trackingNumber: "TRK1", deliveryUnitKey: "unit-1" },
          { id: "pkg-2", trackingNumber: "TRK2", deliveryUnitKey: "unit-1" },
        ],
      });

      // Total = 210s.
      const html = renderDeliveryServiceTimeHtml(delivery, mockAssumptions);
      expect(html).toContain("base: 3 min");
      expect(html).toContain("1 pacote adicional: 30 s");
    });
  });

  describe("buildAnchorTooltipHtml", () => {
    it("exibe totais completos para parada individual com mesmo nível de detalhe", () => {
      const html = buildAnchorTooltipHtml({
        seqNumber: 5,
        isGrouped: false,
        addressCount: 1,
        packageCount: 1,
        walkHtml: "🚶 Caminhada: <strong>20 m</strong><br/>",
        serviceTimeHtml: "⏱️ Tempo de entrega: <strong>3 min</strong> (base: 3 min)",
        overheadSeconds: 60,
        totalStopSeconds: 240,
      });

      expect(html).toContain("🚗 Âncora Viária #5");
      expect(html).toContain("INDIVIDUAL");
      expect(html).toContain("1 endereço a pé");
      expect(html).toContain("1 pacote");
      expect(html).toContain("Caminhada: <strong>20 m</strong>");
      expect(html).toContain("Tempo de entrega: <strong>3 min</strong>");
      expect(html).toContain("Tempo de parada (veículo): <strong>1 min</strong>");
      expect(html).toContain("Tempo total na parada: <strong>4 min</strong>");
    });

    it("exibe totais completos para parada agrupada incluindo raio e botão de recolher", () => {
      const html = buildAnchorTooltipHtml({
        seqNumber: 8,
        isGrouped: true,
        addressCount: 3,
        packageCount: 5,
        walkHtml: "🚶 Caminhada total: <strong>150 m</strong><br/>",
        serviceTimeHtml: "⏱️ Tempo de entrega: <strong>11 min</strong> (base: 9 min + 2 pacotes adicionais: 2 min)",
        overheadSeconds: 120,
        totalStopSeconds: 900,
        radiusMeters: 100,
        radiusLabel: "Raio de agrupamento configurado",
        maxDistAnchorMeters: 45,
        maxWalkFromAnchorMeters: 62,
        walkLimitMeters: 200,
        isCollapsible: true,
      });

      expect(html).toContain("🚗 Âncora Viária #8");
      expect(html).toContain("AGRUPADA");
      expect(html).toContain("3 endereços a pé");
      expect(html).toContain("5 pacotes");
      expect(html).toContain("Raio de agrupamento configurado: <strong>100 m</strong>");
      // As duas leituras do mais distante, cada uma com o seu rótulo (TASK-BG-070).
      expect(html).toContain("Endereço mais distante a pé da âncora (rede + trecho final): <strong>62 m</strong> · limite a pé 200 m");
      expect(html).toContain("Endereço mais distante em linha aérea da âncora: <strong>45 m</strong>");
      expect(html).toContain("Duplo-clique para recolher parada");
    });
  });

  describe("createAnchorIcon", () => {
    it("cria um L.DivIcon padronizado com classe routing-lab-stop-anchor-pin e emoji de carro", () => {
      const icon = createAnchorIcon({ seqNumber: 3 });
      expect(icon).toBeInstanceOf(L.DivIcon);
      expect(icon.options.className).toContain("routing-lab-stop-anchor-pin");
      expect(String(icon.options.html)).toContain("🚗");
      expect(icon.options.iconSize).toEqual([24, 24]);
      expect(icon.options.iconAnchor).toEqual([12, 12]);
    });

    it("permite customização de tamanho proporcional", () => {
      const icon = createAnchorIcon({ seqNumber: 7, size: 28 });
      expect(icon.options.iconSize).toEqual([28, 28]);
      expect(icon.options.iconAnchor).toEqual([14, 14]);
    });
  });

  describe("buildAddressPinTooltipHtml", () => {
    it("renderiza tooltip de endereço individual focado no ponto de entrega sem métricas do veículo", () => {
      const html = buildAddressPinTooltipHtml({
        seqNumber: 26,
        isGrouped: false,
        locationTypeLabel: "Indefinido",
        locationTypeColor: "#334155",
        formattedAddress: "Rua Visconde de Pirajá, 495",
        packagesHtml: "📦 Pacotes: <strong>1</strong>",
        serviceTimeHtml: "⏱️ Tempo de entrega: <strong>2 min</strong> (base: 2 min)",
        anchorDistance: { walk: { totalMeters: 42, networkMeters: 12, finalLegMeters: 30, walkingSeconds: 30 }, airMeters: 33, target: "veículo" },
      });

      expect(html).toContain("📍 Endereço · Parada #26");
      expect(html).toContain("Rua Visconde de Pirajá, 495");
      expect(html).toContain("Pacotes: <strong>1</strong>");
      expect(html).toContain("Tempo de entrega: <strong>2 min</strong>");
      expect(html).toContain("🚶 A pé até o veículo: <strong>42 m</strong> (rede 12 m + trecho final 30 m) · ⏱️ <strong>30 s</strong>");
      expect(html).toContain("📏 Linha aérea até o veículo: <strong>33 m</strong>");
      // Não deve ter métricas da parada do veículo (elimina a inversão!)
      expect(html).not.toContain("Tempo de parada (veículo)");
      expect(html).not.toContain("Tempo total na parada");
      expect(html).not.toContain("Caminhada total (rede + trecho final)");
    });

    it("renderiza membro de parada agrupada com posição ordinal limpa", () => {
      const html = buildAddressPinTooltipHtml({
        seqNumber: 28,
        isGrouped: true,
        memberIndex: 1,
        memberTotal: 2,
        locationTypeLabel: "Comercial",
        locationTypeColor: "#2563eb",
        formattedAddress: "Rua Prudente de Morais, 1597, Rjcc",
        packagesHtml: "📦 Pacotes: <strong>2</strong>",
        serviceTimeHtml: "⏱️ Tempo de entrega: <strong>3 min</strong>",
        anchorDistance: { airMeters: 8, radiusMeters: 150 },
      });

      expect(html).toContain("📍 Endereço 2/2 · Parada #28");
      expect(html).toContain("Rua Prudente de Morais, 1597, Rjcc");
      expect(html).not.toContain("addr:prudente de morais|1597");
      // Rodada sem a medida pela rede: diz que não mediu; a linha aérea fica, rotulada (TASK-BG-070).
      expect(html).toContain('🚶 A pé até a âncora: <span style="color: #64748b;">sem medida pela rede nesta rodada</span>');
      expect(html).toContain("📏 Linha aérea até a âncora: <strong>8 m</strong> · raio 150 m");
      expect(html).not.toContain("Acesso até a âncora");
    });

    it("avisa quando a caminhada passa do limite a pé ou a linha aérea sai do raio (TASK-BG-070)", () => {
      const html = buildAnchorDistanceHtml({ walk: { totalMeters: 230, networkMeters: 200, finalLegMeters: 30, walkingSeconds: 166 }, airMeters: 160, walkLimitMeters: 200, radiusMeters: 150 });
      expect(html).toContain("🚶 A pé até a âncora: <strong>230 m</strong> (rede 200 m + trecho final 30 m) · ⏱️ <strong>2min 46s</strong> · ⚠️ acima do limite a pé de 200 m");
      expect(html).toContain("📏 Linha aérea até a âncora: <strong>160 m</strong> · ⚠️ fora do raio de 150 m");
    });

    it("marca a caminhada estimada e não mostra distância infinita (TASK-BG-070)", () => {
      const estimated = buildAnchorDistanceHtml({ walk: { totalMeters: 50, networkMeters: 20, finalLegMeters: 30, walkingSeconds: 36, networkProven: false } });
      expect(estimated).toContain("<strong>50 m</strong> (rede 20 m + trecho final 30 m) · ⏱️ <strong>36 s</strong> · estimado (sem prova de rede)");
      const unreachable = buildAnchorDistanceHtml({ walk: { totalMeters: Infinity, networkMeters: Infinity, finalLegMeters: 30, walkingSeconds: Infinity, networkProven: false }, airMeters: 40 });
      expect(unreachable).toContain("sem caminho pela rede até o endereço");
      expect(unreachable).not.toContain("Infinity");
      expect(unreachable).toContain("📏 Linha aérea até a âncora: <strong>40 m</strong>");
    });
  });

  describe("buildWalkLegTooltipHtml", () => {
    it("renderiza perna de ida a pé com totais e decomposição de partes", () => {
      const html = buildWalkLegTooltipHtml({
        legIndex: 1,
        totalLegs: 5,
        fromLabel: "Endereço 1",
        toLabel: "Endereço 2",
        totalMeters: 86,
        totalSeconds: 60,
        networkMeters: 51,
        networkSeconds: 36,
        finalLegFromMeters: 30,
        finalLegFromSeconds: 21,
        finalLegToMeters: 5,
        finalLegToSeconds: 3,
        isNetwork: true,
        streetNames: ["Rua Visconde de Pirajá"],
        stopSeqNumber: 19,
        stopTotalMeters: 247,
        stopTotalSeconds: 180,
      });

      expect(html).toContain("🚶 Caminhada a Pé · Trecho 2/5 (IDA)");
      expect(html).toContain("De: Endereço 1");
      expect(html).toContain("Para: Endereço 2");
      expect(html).toContain("Distância total do trecho: <strong>86 m</strong>");
      expect(html).toContain("Tempo total do trecho: <strong>1 min</strong>");
      expect(html).toContain("• Saída (pino ➔ rua): <strong>30 m</strong> (21 s)");
      expect(html).toContain("• Pela rede: <strong>51 m</strong> (36 s)");
      expect(html).toContain("• Chegada (rua ➔ pino): <strong>5 m</strong> (3 s)");
      expect(html).toContain("Vias a pé: <strong>Rua Visconde de Pirajá</strong>");
      expect(html).toContain("Total circular: 247 m (3 min) no ícone da âncora");
      // Não deve ter menção a ida e volta
      expect(html).not.toContain("ida e volta");
    });
  });

  describe("buildAccessLineTooltipHtml", () => {
    it("renderiza acesso individual simples sem menção de ida e volta duplicada", () => {
      const html = buildAccessLineTooltipHtml({
        addressLabel: "Endereço 1 (Rua Barão)",
        stopSeqNumber: 5,
        accessMeters: 30,
        accessSeconds: 21,
      });

      expect(html).toContain("Trecho final a pé (meio-fio ➔ endereço)");
      expect(html).toContain("Endereço 1 (Rua Barão) · Parada #5");
      expect(html).toContain("Distância (linha reta): <strong>30 m</strong> · Tempo: <strong>21 s</strong>");
      expect(html).not.toContain("ida e volta");
    });
  });
});

describe("browser/components/labMapPopups.ts - limite da receita que forma as próprias paradas (TASK-BG-092)", () => {
  it("popup da receita que forma as próprias paradas usa os parâmetros dela", () => {
    const html = buildOwnStopsWalkLimitHtml(90);
    expect(html).toContain("Distância Máxima a Pé desde a Parada (receita)");
    expect(html).toContain("90 m");
    expect(html).toContain("sem o trecho final");
    expect(html).not.toContain("Raio de agrupamento configurado");
  });

  it("âncora expandida da receita mostra o limite dela no lugar do raio do card", () => {
    const base = {
      seqNumber: 3,
      isGrouped: true,
      addressCount: 2,
      packageCount: 4,
      serviceTimeHtml: "x",
      overheadSeconds: 30,
      totalStopSeconds: 90,
      radiusMeters: 10,
      radiusLabel: "Raio de agrupamento configurado",
    };
    expect(buildAnchorTooltipHtml({ ...base, ownStopsWalkLimitMeters: 60 })).toContain("Distância Máxima a Pé desde a Parada (receita): <strong>60 m</strong>");
    expect(buildAnchorTooltipHtml({ ...base, ownStopsWalkLimitMeters: 60 })).not.toContain("Raio de agrupamento configurado");
    // Discriminação: sem o limite da receita, segue o raio do card.
    expect(buildAnchorTooltipHtml(base)).toContain("Raio de agrupamento configurado: <strong>10 m</strong>");
  });
});

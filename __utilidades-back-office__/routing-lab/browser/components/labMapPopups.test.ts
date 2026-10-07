import { describe, it, expect } from "vitest";
import L from "leaflet";
import type { NormalizedDelivery, OperationalAssumptions } from "../../core/types";
import { DEFAULT_OPERATIONAL_ASSUMPTIONS } from "../../core/types";
import { formatFriendlyAddress, renderDeliveryServiceTimeHtml, buildAnchorTooltipHtml, createAnchorIcon, formatDist, formatDuration } from "./labMapPopups";

describe("labMapPopups", () => {
  describe("formatDist", () => {
    it("formats meters below 1000 without km", () => {
      expect(formatDist(45.2)).toBe("45 m");
      expect(formatDist(0)).toBe("0 m");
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
      expect(formatDuration(45)).toBe("45s");
    });

    it("formats minutes below 60 as min", () => {
      expect(formatDuration(180)).toBe("3 min");
      expect(formatDuration(210)).toBe("4 min");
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
      expect(html).toContain("1 pacote adicional: 30s");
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

      expect(html).toContain("🚗 Âncora Viária · Parada #5");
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
        isCollapsible: true,
      });

      expect(html).toContain("🚗 Âncora Viária · Parada #8");
      expect(html).toContain("AGRUPADA");
      expect(html).toContain("3 endereços a pé");
      expect(html).toContain("5 pacotes");
      expect(html).toContain("Raio de agrupamento configurado: <strong>100 m</strong>");
      expect(html).toContain("Distância de caminhada da mais distante da âncora: <strong>45 m</strong>");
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
});

/**
 * browser/exportSpreadsheet.ts - Exportador de romaneios para planilhas brutas no layout padrão SPX/Shopee.
 */

import * as XLSX from "xlsx";
import type { Scenario } from "../core/types";
import { formatScenarioDisplayName } from "./historyHelpers";

export interface SpreadsheetExportRow {
  "AT ID": string;
  Sequence: number;
  Stop: number;
  "SPX TN": string;
  "Destination Address": string;
  Neighborhood: string;
  City: string;
  Latitude: number;
  Longitude: number;
  "Location Type": string;
}

/**
 * Determina se o cenário atual é elegível para exportação de planilha bruta.
 * Somente cenários que foram criados do zero na bancada ou editados (podados)
 * devem exibir o botão de exportação, poupando a interface de poluição para romaneios
 * brutos importados ou demo inalterado.
 */
export function isScenarioExportable(scenario: Scenario | null | undefined): boolean {
  if (!scenario) return false;
  // Cenário editado (possui parentScenarioId ou título indicando edição)
  if (scenario.parentScenarioId) return true;
  if (scenario.title.includes("(Editado") || scenario.title.includes("Editado -")) return true;

  // Cenário criado do zero (importOrigin sintético ou id customizado)
  if (scenario.id.startsWith("scenario_custom_") || scenario.id.startsWith("custom_")) return true;
  if (scenario.title.includes("Criado") || scenario.title.includes("Romaneio Criado")) return true;
  if (scenario.importOrigin === "synthetic" && !scenario.id.includes("demo")) return true;

  return false;
}

/**
 * Converte um Scenario em um buffer binário XLSX (Uint8Array) no layout oficial da SPX.
 */
export function exportScenarioToRawSpreadsheet(scenario: Scenario): Uint8Array {
  if (!scenario.deliveries || scenario.deliveries.length === 0) {
    throw new Error("Não é possível exportar um romaneio sem entregas.");
  }

  const atCode = scenario.atCodes?.join(", ") || "AT-TEST";
  let sequence = 0;
  const rows: SpreadsheetExportRow[] = scenario.deliveries.flatMap((delivery, index) => {
    if (!delivery.packages.length) throw new Error(`Entrega ${delivery.id} não contém pacotes para exportar.`);
    return delivery.packages.map((pkg) => {
      const tracking = pkg.trackingNumber || pkg.id || delivery.pointId || `SPXBR${String(index + 1).padStart(7, "0")}`;

      // Determina o endereço completo com complemento para inferLocationType
      let address = pkg.addressRaw || delivery.notes || "";
      const isCommercial = ["COMMERCIAL", "OFFICE", "OFFICE_CORRECTED"].includes(pkg.locationType ?? "") || address.toLowerCase().includes("loja");

      if (!address) {
        const complement = isCommercial ? `Loja ${index + 1}` : `Apto ${(index + 1) * 10}`;
        address = `Rua Ponto ${index + 1}, ${index + 1}, ${complement}`;
      }

      // Extrai ou estima o bairro
      let neighborhood = "Copacabana";
      if (address.includes(",")) {
        const parts = address.split(",").map((p) => p.trim());
        if (parts.length >= 4) {
          neighborhood = parts[parts.length - 1] || "Copacabana";
        }
      }

      return {
        "AT ID": atCode,
        Sequence: ++sequence,
        Stop: index + 1,
        "SPX TN": tracking,
        "Destination Address": address,
        Neighborhood: neighborhood,
        City: "Rio de Janeiro",
        Latitude: delivery.coordinate.lat,
        Longitude: delivery.coordinate.lng,
        "Location Type": pkg.locationType ?? "",
      };
    });
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" });

  return new Uint8Array(buffer);
}

/**
 * Gera um nome de arquivo descritivo e higienizado para a planilha exportada.
 */
export function getExportSpreadsheetFileName(scenario: Scenario): string {
  const baseTitle = formatScenarioDisplayName(scenario.title)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

  const atPart = scenario.atCodes?.[0] ? `-${scenario.atCodes[0].replace(/[^a-zA-Z0-9]/g, "").toLowerCase()}` : "";
  const stopCount = scenario.deliveries.length;

  return `romaneio-${baseTitle || "custom"}${atPart}-${stopCount}-paradas.xlsx`;
}

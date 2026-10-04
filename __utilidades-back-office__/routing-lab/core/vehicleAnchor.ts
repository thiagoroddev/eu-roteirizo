/**
 * core/vehicleAnchor.ts - Âncora do veículo na malha viária para cada entrega (TASK-BG-035).
 *
 * O laboratório recebe o romaneio com `roadProjection` igual ao pino do endereço, e sem esta etapa
 * o carro "parava" dentro do lote, da praça ou do quarteirão. Aqui cada entrega ganha a parada
 * padrão do veículo do app normal (RN-23): a via nomeada em frente ao pino, por projeção
 * (`defaultVehicleStop`). A regra NÃO é reimplementada: este módulo só traduz o formato do
 * laboratório e é chamado igual pelo worker e pela CLI, para que os dois parem o carro no mesmo
 * lugar. A caminhada vai pela rede até esse ponto em frente ao endereço, e o trecho final até o pino,
 * em linha reta, vira o acesso a pé que o modelo já soma ida e volta (TASK-BG-043): o motor que encaixa
 * o pino na via (Valhalla) não consegue mais zerá-lo.
 *
 * Pura: sem fetch, DOM ou IndexedDB.
 */

import type { RoadGraph } from "../../../src/utils/routing/graph";
import { haversine } from "../../../src/utils/routing/geo";
import { nearestWayName } from "../../../src/utils/routing/match";
import { streetNameOf } from "../../../src/utils/routing/streets";
import { defaultVehicleStop } from "../../../src/utils/routing/vehicleStop";
import type { Coordinate, NormalizedDelivery, Scenario } from "./types";

export interface VehicleAnchorAssignment {
  /** Cenário com a âncora na malha em `roadProjection`; o original não é alterado. */
  readonly scenario: Scenario;
  /** Entregas que ganharam âncora projetada na malha. */
  readonly projectedDeliveryIds: readonly string[];
  /** Entregas que ficaram com a âncora no próprio endereço por falta de malha. */
  readonly fallbackDeliveryIds: readonly string[];
  readonly diagnostics: readonly string[];
}

/** Projeção "não informada": a importação grava o próprio pino quando não sabe onde o carro para. */
const isUnprojected = (delivery: NormalizedDelivery): boolean => {
  const anchor = delivery.roadProjection?.position;
  return !anchor || (anchor.lat === delivery.coordinate.lat && anchor.lng === delivery.coordinate.lng);
};

/** Ponto da rede em frente ao endereço: onde a caminhada pela rede termina e começa o trecho final até o pino. */
export const walkTarget = (delivery: NormalizedDelivery): Coordinate => delivery.roadProjection?.position ?? delivery.coordinate;

/** Trecho final, do ponto da rede ao pino, como acesso; o acesso informado no cenário é mantido. */
const withFinalLeg = (delivery: NormalizedDelivery): NormalizedDelivery => {
  if ((delivery.estimatedAccessMeters ?? 0) > 0) return delivery;
  const meters = Math.round(haversine(walkTarget(delivery), delivery.coordinate));
  return meters > 0 ? { ...delivery, estimatedAccessMeters: meters } : delivery;
};

/** Logradouro do endereço, para o desempate de esquina do app. */
const addressOf = (delivery: NormalizedDelivery): string => delivery.packages.find((p) => p.addressRaw)?.addressRaw ?? delivery.notes ?? "";

/**
 * Atribui a cada entrega sem projeção informada a parada padrão do veículo na malha.
 *
 * @param scenario - O cenário do laboratório.
 * @param graph - A malha OSM carregada na bancada, ou null/vazia quando indisponível.
 * @returns O cenário com as âncoras, e quais entregas foram projetadas ou ficaram no endereço.
 */
export function assignVehicleAnchors(scenario: Scenario, graph: RoadGraph | null | undefined): VehicleAnchorAssignment {
  const roadGraph = graph && graph.coords.size > 0 ? graph : null;
  const projectedDeliveryIds: string[] = [];
  const fallbackDeliveryIds: string[] = [];

  const deliveries = scenario.deliveries.map((delivery) => {
    if (!isUnprojected(delivery)) return withFinalLeg(delivery);
    if (!roadGraph) {
      fallbackDeliveryIds.push(delivery.id);
      return delivery;
    }
    const position = defaultVehicleStop(roadGraph, delivery.coordinate, streetNameOf(addressOf(delivery)));
    const streetName = nearestWayName(roadGraph, position);
    projectedDeliveryIds.push(delivery.id);
    return withFinalLeg({ ...delivery, roadProjection: streetName ? { position, streetName } : { position } });
  });
  const changed = deliveries.some((delivery, index) => delivery !== scenario.deliveries[index]);

  const diagnostics =
    fallbackDeliveryIds.length > 0 ? [`Âncora do veículo sem malha viária para ${fallbackDeliveryIds.length} entrega(s): o carro para no próprio endereço até a malha carregar.`] : [];

  return {
    scenario: changed ? { ...scenario, deliveries } : scenario,
    projectedDeliveryIds,
    fallbackDeliveryIds,
    diagnostics,
  };
}

/**
 * browser/demoScenario.ts - Cenário padrão realista em malha viária urbana (Copacabana e Ipanema, RJ).
 *
 * Substitui os geradores senoidais sintéticos que produziam pontos matemáticos arbitrários no mar ou na lagoa.
 */

import type { Scenario } from "../core/types";
import { createIndividualScenario } from "../core/scenario";

export const EMPTY_LAB_SCENARIO: Scenario = createIndividualScenario({
  id: "scenario-empty",
  title: "Nenhum Romaneio Carregado",
  endpoints: { start: { kind: "free" }, end: { kind: "free" } },
  deliveries: [],
});

export const DEFAULT_DEMO_SCENARIO: Scenario = createIndividualScenario({
  id: "scenario-demo-copacabana-15",
  title: "Romaneio Exemplo: Copacabana e Ipanema (15 entregas)",
  sourceFileName: "exemplo-copacabana-15.xlsx",
  endpoints: {
    start: {
      kind: "externalCoordinate",
      externalCoordinate: { lat: -22.965, lng: -43.18 },
    },
    end: { kind: "free" },
  },
  deliveries: [
    {
      pointId: "ENTREGA_01",
      coordinate: { lat: -22.966, lng: -43.184 },
      packages: [{ id: "PKG_01" }],
      notes: "Rua Siqueira Campos, 143",
    },
    {
      pointId: "ENTREGA_02",
      coordinate: { lat: -22.9675, lng: -43.1815 },
      packages: [{ id: "PKG_02" }],
      notes: "Rua Barata Ribeiro, 200",
    },
    {
      pointId: "ENTREGA_03",
      coordinate: { lat: -22.9685, lng: -43.1865 },
      packages: [{ id: "PKG_03" }],
      notes: "Rua Figueiredo de Magalhães, 286",
    },
    {
      pointId: "ENTREGA_04",
      coordinate: { lat: -22.9691, lng: -43.1834 },
      packages: [{ id: "PKG_04" }],
      notes: "Av. N. Sra. de Copacabana, 500",
    },
    {
      pointId: "ENTREGA_05",
      coordinate: { lat: -22.971, lng: -43.1885 },
      packages: [{ id: "PKG_05" }],
      notes: "Rua Santa Clara, 75",
    },
    {
      pointId: "ENTREGA_06",
      coordinate: { lat: -22.9725, lng: -43.19 },
      packages: [{ id: "PKG_06" }],
      notes: "Rua Constante Ramos, 44",
    },
    {
      pointId: "ENTREGA_07",
      coordinate: { lat: -22.9745, lng: -43.1915 },
      packages: [{ id: "PKG_07" }],
      notes: "Rua Bolívar, 32",
    },
    {
      pointId: "ENTREGA_08",
      coordinate: { lat: -22.9765, lng: -43.1925 },
      packages: [{ id: "PKG_08" }],
      notes: "Rua Xavier da Silveira, 40",
    },
    {
      pointId: "ENTREGA_09",
      coordinate: { lat: -22.978, lng: -43.1935 },
      packages: [{ id: "PKG_09" }],
      notes: "Rua Miguel Lemos, 54",
    },
    {
      pointId: "ENTREGA_10",
      coordinate: { lat: -22.9795, lng: -43.1945 },
      packages: [{ id: "PKG_10" }],
      notes: "Rua Djalma Ulrich, 110",
    },
    {
      pointId: "ENTREGA_11",
      coordinate: { lat: -22.9815, lng: -43.193 },
      packages: [{ id: "PKG_11" }],
      notes: "Rua Francisco Sá, 23",
    },
    {
      pointId: "ENTREGA_12",
      coordinate: { lat: -22.9835, lng: -43.192 },
      packages: [{ id: "PKG_12" }],
      notes: "Rua Raul Pompéia, 102",
    },
    {
      pointId: "ENTREGA_13",
      coordinate: { lat: -22.9855, lng: -43.191 },
      packages: [{ id: "PKG_13" }],
      notes: "Rua Joaquim Nabuco, 160",
    },
    {
      pointId: "ENTREGA_14",
      coordinate: { lat: -22.987, lng: -43.1935 },
      packages: [{ id: "PKG_14" }],
      notes: "Rua Francisco Otaviano, 67",
    },
    {
      pointId: "ENTREGA_15",
      coordinate: { lat: -22.984, lng: -43.2005 },
      packages: [{ id: "PKG_15" }],
      notes: "Rua Visconde de Pirajá, 80",
    },
  ],
});

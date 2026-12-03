import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RouteReadingPanel } from "./RouteReadingPanel";
import type { LabRunAttempt } from "../../core/manifest";
import type { Scenario } from "../../core/types";
import type { RouteReading } from "../../core/routeReading";

const scenario = { id: "s", deliveries: [], endpoints: { start: { kind: "free" }, end: { kind: "free" } } } as unknown as Scenario;

const attemptWith = (reading: RouteReading): LabRunAttempt =>
  ({ attemptId: "a", recipeId: "r", status: "completed", routeReading: reading }) as LabRunAttempt;

describe("RouteReadingPanel", () => {
  it("mostra retorno, delta negativo e o botão da própria seção", () => {
    render(
      <RouteReadingPanel
        scenario={scenario}
        attempt={attemptWith({
          doorMeters: 60,
          anchorMeters: 15,
          geometry: "medida",
          searchLines: ["Limite de 200000 avaliações da busca atingido: devolvida a melhor solução encontrada."],
          streets: [{ name: "Rua A", legs: [1, 4], continuations: 0, returns: 1 }],
          passes: [{ leg: 22, stopId: "s", label: "Bulhões", doorMeters: 8, anchorMeters: 12, byDoor: true, byAnchor: true, vehicleDeltaSeconds: -40 }],
          closestPendingDoorMeters: 8,
        })}
      />,
    );
    expect(screen.getByRole("button", { name: "Copiar leitura" })).toBeTruthy();
    expect(screen.getByText("Limite de 200000 avaliações da busca atingido: devolvida a melhor solução encontrada.")).toBeTruthy();
    expect(screen.getByText("Rua A")).toBeTruthy();
    expect(screen.getByText("-40 s")).toBeTruthy();
  });

  it("diz quando não há geometria e quando nada reaparece", () => {
    render(
      <RouteReadingPanel
        scenario={scenario}
        attempt={attemptWith({
          doorMeters: 60,
          anchorMeters: 15,
          geometry: "ausente",
          searchLines: [],
          streets: [],
          passes: [],
          closestPendingDoorMeters: null,
        })}
      />,
    );
    expect(screen.getByText("Nenhuma rua aparece em mais de um trecho.")).toBeTruthy();
    expect(screen.getByText("Sem polilinha nos trechos: não deu para medir passagem.")).toBeTruthy();
    expect(screen.getByText("A receita não registrou avaliações, melhorias nem teto.")).toBeTruthy();
  });
});

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { addObservedTravelSample } from "../../core/observedTravelTime";
import type { LabRunAttempt } from "../../core/manifest";
import type { ObservedTravelPath, RouteLeg } from "../../core/types";
import { ObservedTravelCalibration } from "./ObservedTravelCalibration";

const makeLeg = (from: string, to: string, lng: number, seconds: number): RouteLeg => ({
  fromDeliveryId: from,
  toDeliveryId: to,
  vehiclePathCoordinates: [
    { lat: -22.98, lng },
    { lat: -22.979, lng: lng + 0.001 },
  ],
  vehicleDistanceMeters: 100,
  vehicleDurationSeconds: seconds,
  walkDistanceMeters: 0,
  status: "connected",
  streetNames: [],
  evidence: { source: "network", category: "network", providerId: "fixture", isNetworkProven: true, isCoincident: false },
});

const addSample = (paths: readonly ObservedTravelPath[] | undefined, leg: RouteLeg, id: string, seconds: number) =>
  addObservedTravelSample(paths, leg, {
    measurementId: id,
    durationSeconds: seconds,
    observedAt: "2026-10-18T12:00:00.000Z",
    followedDisplayedPath: true,
    vehicleProfile: "Honda CG 160",
    conditionsNotes: "Pista seca",
  });

const attempt = (legs: readonly RouteLeg[], overrides: Partial<LabRunAttempt> = {}): LabRunAttempt => ({
  attemptId: "candidate-1",
  recipeId: "recipe-1",
  recipeName: "Vizinho Mais Próximo",
  recipeVersion: "1",
  status: "completed",
  comparisonRole: "candidate",
  operationsUsed: 0,
  stepsUsed: 0,
  durationMs: 0,
  legs,
  ...overrides,
});

describe("ObservedTravelCalibration", () => {
  it("apresenta calibração separada do ranking com cobertura e agregado sustentado", () => {
    const legA = makeLeg("a", "b", -43.2, 20);
    const legB = makeLeg("b", "c", -43.199, 40);
    let paths = addSample(undefined, legA, "obs-a", 30);
    paths = addSample(paths, legB, "obs-b", 50);
    const { container } = render(<ObservedTravelCalibration attempts={[attempt([legA, legB])]} observedTravelPaths={paths} />);

    expect(screen.getByRole("region", { name: /calibração com tempos observados/i })).toBeDefined();
    expect(container.textContent).toContain("2 / 2 trechos com correspondência");
    expect(container.textContent).toContain("MAE: 10 s");
    expect(container.textContent).toContain("MAPE: 26,67%");
    expect(container.textContent).toContain("Honda CG 160");
    expect(container.textContent).toContain("fora do ranking operacional");
  });

  it("explica o estado sem observações", () => {
    render(<ObservedTravelCalibration attempts={[attempt([makeLeg("a", "b", -43.2, 20)])]} observedTravelPaths={[]} />);
    expect(screen.getByText(/nenhum tempo observado registrado/i)).toBeDefined();
  });

  it("explica quando há observações sem geometria compatível", () => {
    const leg = makeLeg("a", "b", -43.2, 20);
    const otherLeg = makeLeg("a", "b", -43.3, 30);
    const paths = addSample(undefined, otherLeg, "obs-other", 25);
    render(<ObservedTravelCalibration attempts={[attempt([leg])]} observedTravelPaths={paths} />);
    expect(screen.getByText(/nenhuma geometria da tentativa coincide/i)).toBeDefined();
  });

  it("mostra comparação individual sem fingir que existe agregado", () => {
    const leg = makeLeg("a", "b", -43.2, 20);
    const paths = addSample(undefined, leg, "obs-one", 25);
    const { container } = render(<ObservedTravelCalibration attempts={[attempt([leg])]} observedTravelPaths={paths} />);
    expect(container.textContent).toContain("1 / 1 trechos com correspondência");
    expect(container.textContent).toContain("Amostra insuficiente para MAE/MAPE");
  });

  it("não inclui referência humana nem tentativa não concluída", () => {
    const leg = makeLeg("a", "b", -43.2, 20);
    const paths = addSample(undefined, leg, "obs-one", 25);
    const { container } = render(
      <ObservedTravelCalibration
        attempts={[
          attempt([leg]),
          attempt([leg], { attemptId: "human", recipeName: "Minha rota humana", comparisonRole: "reference" }),
          attempt([leg], { attemptId: "failed", recipeName: "Falhou", status: "failed" }),
        ]}
        observedTravelPaths={paths}
      />
    );
    expect(container.textContent).toContain("Vizinho Mais Próximo");
    expect(container.textContent).not.toContain("Minha rota humana");
    expect(container.textContent).not.toContain("Falhou");
  });
});

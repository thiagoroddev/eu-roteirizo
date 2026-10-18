import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ObservedTravelDialog } from "./ObservedTravelDialog";
import { timeLegFixture } from "../../core/__fixtures__/timeLeg";
import type { ObservedTravelSample } from "../../core/types";

describe("ObservedTravelDialog", () => {
  it("mantém observações acessíveis apenas no modal e preserva os dados ao reabrir", async () => {
    const sample: ObservedTravelSample = {
      measurementId: "persisted",
      durationSeconds: 31.75,
      observedAt: "2026-10-18T12:00:00.000Z",
      followedDisplayedPath: true,
      vehicleProfile: "CG 160; piloto 70 kg",
    };
    function Harness() {
      const [samples, setSamples] = useState<readonly ObservedTravelSample[]>([sample]);
      return <ObservedTravelDialog leg={timeLegFixture()} samples={samples} paths={[]} onDelete={(id) => setSamples((current) => current.filter((item) => item.measurementId !== id))} />;
    }
    render(<Harness />);
    expect(screen.queryByText("31,75 s")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Registrar tempo observado" }));
    expect(within(screen.getByRole("dialog")).getByText("31,75 s")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("31,75 s")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Registrar tempo observado" }));
    expect(within(screen.getByRole("dialog")).getByText("31,75 s")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Excluir medição" }));
    await waitFor(() => expect(screen.queryByText("31,75 s")).toBeNull());
  });

  it("valida a confirmação do caminho e mantém a duração quando o salvamento falha", async () => {
    const save = vi.fn().mockRejectedValue(new Error("falha no armazenamento"));
    render(<ObservedTravelDialog leg={timeLegFixture()} samples={[]} paths={[]} onSave={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Registrar tempo observado" }));
    fireEvent.change(screen.getByLabelText("Duração observada (segundos)"), { target: { value: "28.5" } });
    expect(screen.getByRole("button", { name: "Salvar tempo observado" })).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByLabelText("Confirmei que segui o caminho exibido"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar tempo observado" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Não foi possível salvar"));
    expect(screen.getByLabelText("Duração observada (segundos)")).toHaveProperty("value", "28.5");
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ durationSeconds: 28.5, followedDisplayedPath: true }));
  });
});

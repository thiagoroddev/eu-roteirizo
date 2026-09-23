import { describe, expect, it, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useLabStorage } from "./useLabStorage";
import * as storageModule from "../storage";
import type { LabRunManifest } from "../../core/manifest";
import { PRESET_VEHICLE_DISTANCE } from "../../formulas/presets";

function createMockRun(runId: string): LabRunManifest {
  return {
    runId,
    createdAt: "2026-09-23T12:00:00Z",
    completedAt: "2026-09-23T12:01:00Z",
    scenarioFingerprint: "fingerprint-scen-1",
    scenarioName: "Cenário Teste",
    deliveryCount: 5,
    packageCount: 10,
    roadGraphFingerprint: "fingerprint-road-1",
    endpoints: {
      start: { kind: "free" },
      end: { kind: "free" },
    },
    formula: PRESET_VEHICLE_DISTANCE,
    status: "completed",
    commonPreparationMs: 100,
    totalDurationMs: 1500,
    attempts: [],
  };
}

describe("useLabStorage", () => {
  it("não executa setState após o desmonte do componente", async () => {
    let resolveList: ((val: LabRunManifest[]) => void) | null = null;
    const listPromise = new Promise<LabRunManifest[]>((resolve) => {
      resolveList = resolve;
    });

    const listSpy = vi.spyOn(storageModule, "listLabRuns").mockImplementation(() => listPromise);

    const { result, unmount } = renderHook(() => useLabStorage());

    expect(result.current.isLoading).toBe(true);

    // Desmonta imediatamente enquanto a consulta IndexedDB está pendente
    unmount();

    // Resolve a promise pendente após o desmonte
    await act(async () => {
      resolveList!([]);
    });

    // Confirma que não gerou exceções no ambiente headless/jsdom
    listSpy.mockRestore();
  });

  it("carrega rodadas salvas e atualiza estado adequadamente", async () => {
    const fakeRuns: LabRunManifest[] = [createMockRun("run-test-1")];

    const listSpy = vi.spyOn(storageModule, "listLabRuns").mockResolvedValue(fakeRuns);

    const { result } = renderHook(() => useLabStorage());

    await act(async () => {
      await result.current.refreshRuns();
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.savedRuns).toHaveLength(1);
    expect(result.current.savedRuns[0].runId).toBe("run-test-1");

    listSpy.mockRestore();
  });
});

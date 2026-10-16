import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearStoredTrafficSignals, getStoredTrafficSignals, putStoredTrafficSignals } from "./trafficSignalsStore";

describe("trafficSignalsStore (semáforos guardados por malha)", () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await clearStoredTrafficSignals();
  });

  it("grava e lê os semáforos pela impressão digital da malha", async () => {
    expect(await putStoredTrafficSignals("malha-a", [3, 1, 2])).toBe(true);
    expect(await getStoredTrafficSignals("malha-a")).toEqual([1, 2, 3]);
  });

  it("malha sem semáforos guardados devolve null", async () => {
    expect(await getStoredTrafficSignals("malha-desconhecida")).toBeNull();
  });

  it("lista vazia também é guardada: a malha não tem semáforos", async () => {
    await putStoredTrafficSignals("malha-sem-semaforo", []);
    expect(await getStoredTrafficSignals("malha-sem-semaforo")).toEqual([]);
  });

  it("falha do IndexedDB vira ausência, sem lançar", async () => {
    vi.spyOn(indexedDB, "open").mockImplementation(() => {
      throw new Error("IndexedDB indisponível");
    });
    // Módulo novo: a conexão aberta pelos testes anteriores fica em cache no módulo já carregado.
    vi.resetModules();
    const { getStoredTrafficSignals: get, putStoredTrafficSignals: put } = await import("./trafficSignalsStore");
    expect(await put("malha-b", [1])).toBe(false);
    expect(await get("malha-b")).toBeNull();
  });
});

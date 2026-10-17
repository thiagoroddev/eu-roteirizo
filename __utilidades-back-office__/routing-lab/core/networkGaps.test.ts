import { describe, expect, it } from "vitest";
import { describeMissingLegs, describeRequiredPointGaps, findRequiredPointGaps, type ConnectivityMatrix } from "./networkGaps";

/** Matriz a partir da lista de pares com caminho. */
const matrixOf = (pairs: readonly string[]): ConnectivityMatrix => {
  const connected = new Set(pairs);
  return { isConnected: (from, to) => from === to || connected.has(`${from}>${to}`) };
};

describe("core/networkGaps.ts - pontos sem caminho na malha (TASK-BG-093)", () => {
  it("pontos obrigatórios sem caminho", () => {
    // a <-> b com caminho; c só tem saída (rua de mão única que nasce na borda da malha).
    const m = matrixOf(["start>a", "start>b", "a>b", "b>a", "c>a", "a>c"]);

    // Partida fixa: c não é alcançável a partir dela.
    expect(findRequiredPointGaps(m, { pointIds: ["a", "b", "c"], startId: "start" })).toEqual([{ pointId: "c", kind: "unreachable-from-start" }]);
    // Discriminação: com caminho da partida até c, nada falta.
    expect(findRequiredPointGaps(matrixOf(["start>a", "start>b", "start>c", "a>b", "b>a", "c>a", "a>c"]), { pointIds: ["a", "b", "c"], startId: "start" })).toEqual([]);

    // Partida livre: um único ponto sem entrada pode ser o início; dois não.
    expect(findRequiredPointGaps(matrixOf(["a>b", "b>a", "c>a"]), { pointIds: ["a", "b", "c"] })).toEqual([]);
    expect(findRequiredPointGaps(matrixOf(["a>b", "c>a", "d>a"]), { pointIds: ["a", "b", "c", "d"] })).toEqual([
      { pointId: "c", kind: "no-entry" },
      { pointId: "d", kind: "no-entry" },
    ]);

    // Rota aberta: um único ponto sem saída é o último; dois não.
    expect(findRequiredPointGaps(matrixOf(["start>a", "start>b", "a>b"]), { pointIds: ["a", "b"], startId: "start" })).toEqual([]);
    expect(findRequiredPointGaps(matrixOf(["start>a", "start>b", "start>c", "a>b", "a>c"]), { pointIds: ["a", "b", "c"], startId: "start" })).toEqual([
      { pointId: "b", kind: "no-exit" },
      { pointId: "c", kind: "no-exit" },
    ]);

    // Rota circular (chegada = partida): ponto sem saída é erro mesmo sozinho.
    expect(findRequiredPointGaps(matrixOf(["start>a", "start>b", "a>b"]), { pointIds: ["a", "b"], startId: "start", endId: "start" })).toEqual([{ pointId: "b", kind: "no-exit" }]);
  });

  it("o motivo traz endereço, rua, coordenadas, motor, malha e o que fazer", () => {
    const text = describeRequiredPointGaps(
      [{ pointId: "d7", kind: "unreachable-from-start" }],
      new Map([["d7", { label: "Avenida Epitácio Pessoa, S/n, Clube dos caiçaras", coordinate: { lat: -22.981345, lng: -43.213559 }, streetName: "Avenida Epitácio Pessoa" }]]),
      { providerId: "local-road-time", graphNodeCount: 855, start: { label: "Partida do veículo", coordinate: { lat: -22.981725, lng: -43.206941 } } }
    );
    expect(text).toContain("A* por tempo, malha OSM de 855 nós");
    expect(text).toContain("A receita não foi calculada: 1 ponto(s)");
    expect(text).toContain('"Avenida Epitácio Pessoa, S/n, Clube dos caiçaras" (-22.981345, -43.213559, Avenida Epitácio Pessoa)');
    expect(text).toContain('não há caminho da partida "Partida do veículo" (-22.981725, -43.206941) até ela');
    expect(text).toContain("Carregue uma malha maior");

    const legs = describeMissingLegs(
      [{ position: 7, mode: "vehicle", fromId: "d6", from: { label: "Avenida Epitácio Pessoa, 854", coordinate: { lat: -22.980556, lng: -43.211225 } }, toId: "d7", to: undefined }],
      { providerId: "local-road", graphNodeCount: 723 }
    );
    expect(legs).toContain("usa 1 trecho(s) sem caminho na malha (Local A*, malha OSM de 723 nós)");
    expect(legs).toContain('Trecho 7, de veículo: de "Avenida Epitácio Pessoa, 854" (-22.980556, -43.211225) para "d7"');
  });
});

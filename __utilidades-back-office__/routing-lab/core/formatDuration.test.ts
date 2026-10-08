import { describe, it, expect } from "vitest";
import { formatDuration } from "./formatDuration";

describe("core/formatDuration.ts - formatador de duração único (TASK-BG-066)", () => {
  it("abaixo de 60 s mostra segundos com espaço", () => {
    expect(formatDuration(0)).toBe("0 s");
    expect(formatDuration(9)).toBe("9 s");
    expect(formatDuration(45)).toBe("45 s");
    expect(formatDuration(59.4)).toBe("59 s");
  });

  it("de 1 min a 59 min mostra minuto e segundo (ou só o minuto quando exato)", () => {
    expect(formatDuration(164)).toBe("2min 44s");
    expect(formatDuration(180)).toBe("3 min");
    expect(formatDuration(210)).toBe("3min 30s");
    expect(formatDuration(280)).toBe("4min 40s");
    expect(formatDuration(480)).toBe("8 min");
  });

  it("arredonda sem gerar '60s' nem '60min' (o bug do fmtDur antigo)", () => {
    // 179,6 s arredondava para '2min 60s'; agora vira '3 min'
    expect(formatDuration(179.6)).toBe("3 min");
    expect(formatDuration(179.6)).not.toContain("60s");
    // no limite da hora não aparece '60min'
    expect(formatDuration(3599.6)).toBe("1h 0min");
    expect(formatDuration(3599.6)).not.toContain("60min");
  });

  it("a partir de 1 h arredonda para o minuto (segundos caem nessa escala)", () => {
    expect(formatDuration(3660)).toBe("1h 1min");
    expect(formatDuration(14370)).toBe("4h 0min"); // não "3h 60min"
    expect(formatDuration(14370)).not.toContain("3h 60min");
  });

  it("vazio ou não-finito vira travessão", () => {
    expect(formatDuration(undefined)).toBe("—");
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(Number.NaN)).toBe("—");
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe("—");
  });
});

import { describe, expect, it, vi } from "vitest";
import { applySpinnerFallback, spinnerDirection, stepNumberInput } from "../../utils/numberSpinnerFallback";

const box = (input: HTMLInputElement, width = 120, height = 26) => {
  input.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      left: 0,
      right: width,
      top: 0,
      bottom: height,
      width,
      height,
      toJSON: () => ({}),
    }) as DOMRect;
};

const numberInput = (value: string, extra?: Partial<Pick<HTMLInputElement, "min" | "max" | "step">>) => {
  const input = document.createElement("input");
  input.type = "number";
  input.value = value;
  if (extra?.min !== undefined) input.min = extra.min;
  if (extra?.max !== undefined) input.max = extra.max;
  if (extra?.step !== undefined) input.step = extra.step;
  document.body.appendChild(input);
  box(input);
  return input;
};

describe("numberSpinnerFallback", () => {
  it("sobe e desce só na faixa da seta", () => {
    const input = numberInput("10");
    expect(spinnerDirection(input, 110, 6)).toBe(1);
    expect(spinnerDirection(input, 110, 20)).toBe(-1);
    expect(spinnerDirection(input, 40, 10)).toBeNull();
  });

  it("dá o passo quando o navegador não mudou o valor", () => {
    const input = numberInput("1", { min: "0", step: "0.1" });
    const seen: string[] = [];
    input.addEventListener("input", () => seen.push(input.value));

    expect(applySpinnerFallback(input, "1", 110, 6)).toBe(true);
    expect(input.value).toBe("1.1");
    expect(seen).toEqual(["1.1"]);
  });

  it("não repete o passo se o navegador já alterou o valor", () => {
    const input = numberInput("2", { step: "1" });
    input.value = "3";
    expect(applySpinnerFallback(input, "2", 110, 6)).toBe(false);
    expect(input.value).toBe("3");
  });

  it("respeita o máximo", () => {
    const input = numberInput("10", { max: "10", step: "1" });
    expect(stepNumberInput(input, 1)).toBe(false);
    expect(input.value).toBe("10");
  });

  it("ignora campo desabilitado", () => {
    const input = numberInput("4");
    input.disabled = true;
    expect(applySpinnerFallback(input, "4", 110, 20)).toBe(false);
    expect(input.value).toBe("4");
  });

  it("o listener instalado avança no soltar quando o valor ficou parado", () => {
    vi.resetModules();
    return import("../../utils/numberSpinnerFallback").then(({ installNumberSpinnerFallback }) => {
      const remove = installNumberSpinnerFallback(document);
      const input = numberInput("60");
      input.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 110, clientY: 6, button: 0 }));
      input.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 110, clientY: 6, button: 0 }));
      expect(input.value).toBe("61");
      remove();
    });
  });
});

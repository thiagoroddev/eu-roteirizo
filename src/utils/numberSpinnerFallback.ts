/**
 * As setas nativas do `<input type="number">` desenham uma área maior do que a que
 * responde ao clique. No painel com rolagem, o navegador ainda pode engolir o passo.
 * Se o clique caiu na seta e o valor não mudou, este fallback dá um passo e avisa o React.
 */

const SPINNER_GUTTER_PX = 22;
const MAX_POINTER_SLOP_PX = 6;

const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;

const stepSize = (input: HTMLInputElement): number => {
  const raw = input.step;
  if (!raw || raw === "any") return 1;
  const step = Number(raw);
  return Number.isFinite(step) && step > 0 ? step : 1;
};

const decimalPlaces = (step: number): number => {
  const fraction = step.toString().split(".")[1];
  return fraction ? fraction.length : 0;
};

/** Direção da seta sob o ponto: 1 sobe, -1 desce, null fora da seta. */
export const spinnerDirection = (input: HTMLInputElement, clientX: number, clientY: number): 1 | -1 | null => {
  const box = input.getBoundingClientRect();
  if (clientY < box.top || clientY > box.bottom || clientX < box.left || clientX > box.right) return null;
  const rtl = getComputedStyle(input).direction === "rtl";
  const onSpinner = rtl ? clientX - box.left <= SPINNER_GUTTER_PX : box.right - clientX <= SPINNER_GUTTER_PX;
  if (!onSpinner) return null;
  return clientY <= box.top + box.height / 2 ? 1 : -1;
};

/** Aplica um passo respeitando min, max e o step do campo. Dispara `input` para o React. */
export const stepNumberInput = (input: HTMLInputElement, direction: 1 | -1): boolean => {
  if (!nativeValue || input.disabled || input.readOnly) return false;
  const step = stepSize(input);
  const min = input.min === "" ? -Infinity : Number(input.min);
  const max = input.max === "" ? Infinity : Number(input.max);
  const current = input.value.trim() === "" ? (Number.isFinite(min) ? min : 0) : Number(input.value);
  if (!Number.isFinite(current)) return false;
  const raw = Math.min(max, Math.max(min, current + direction * step));
  const next = Number(raw.toFixed(decimalPlaces(step)));
  if (!Number.isFinite(next) || next === current) return false;
  nativeValue.call(input, String(next));
  input.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
};

/**
 * Se o navegador já alterou o valor entre o pressionar e o soltar, não faz nada.
 * Caso contrário, e o ponto estiver na seta, dá o passo que faltou.
 */
export const applySpinnerFallback = (input: HTMLInputElement, valueAtPress: string, clientX: number, clientY: number): boolean => {
  if (input.disabled || input.readOnly || input.value !== valueAtPress) return false;
  const direction = spinnerDirection(input, clientX, clientY);
  if (direction === null) return false;
  return stepNumberInput(input, direction);
};

type PendingPress = { input: HTMLInputElement; value: string; x: number; y: number };

const installed = new WeakSet<Document>();

export const installNumberSpinnerFallback = (doc: Document = document): (() => void) => {
  if (installed.has(doc)) return () => {};
  installed.add(doc);
  let pending: PendingPress | null = null;

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== "number" || target.disabled || target.readOnly) {
      pending = null;
      return;
    }
    pending = { input: target, value: target.value, x: event.clientX, y: event.clientY };
  };

  const onUp = (event: PointerEvent) => {
    const start = pending;
    pending = null;
    if (!start || event.button !== 0) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MAX_POINTER_SLOP_PX) return;
    applySpinnerFallback(start.input, start.value, start.x, start.y);
  };

  doc.addEventListener("pointerdown", onDown, true);
  doc.addEventListener("pointerup", onUp, true);
  return () => {
    doc.removeEventListener("pointerdown", onDown, true);
    doc.removeEventListener("pointerup", onUp, true);
    installed.delete(doc);
  };
};

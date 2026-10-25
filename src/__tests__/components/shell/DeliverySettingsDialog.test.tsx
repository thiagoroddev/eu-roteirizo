import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DeliverySettingsDialog } from "../../../components/shell/DeliverySettingsDialog";
import { DeliverySettingsProvider } from "../../../contexts/DeliverySettingsContext";
import { UI_LABELS } from "../../../constants/uiLabels";

const S = UI_LABELS.DELIVERY_SETTINGS;

const store = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    store.set(key, String(value));
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
};

describe("DeliverySettingsDialog · routing method selection and persistence", () => {
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", localStorageMock);
  });

  it("renders routing method options and defaults to classic", () => {
    render(
      <DeliverySettingsProvider>
        <DeliverySettingsDialog open={true} onOpenChange={() => {}} />
      </DeliverySettingsProvider>
    );

    expect(screen.getByText(S.ROUTING_METHOD_LABEL)).toBeInTheDocument();
    expect(screen.getByText(S.ROUTING_METHOD_HELP)).toBeInTheDocument();

    const classicRadio = screen.getByRole("radio", { name: S.ROUTING_METHOD_CLASSIC });
    const gesturesRadio = screen.getByRole("radio", { name: S.ROUTING_METHOD_GESTURES });

    expect(classicRadio).toHaveAttribute("aria-checked", "true");
    expect(gesturesRadio).toHaveAttribute("aria-checked", "false");
  });

  it("updates and saves routing method when switching to gestures", () => {
    const handleOpenChange = vi.fn();
    render(
      <DeliverySettingsProvider>
        <DeliverySettingsDialog open={true} onOpenChange={handleOpenChange} />
      </DeliverySettingsProvider>
    );

    const gesturesRadio = screen.getByRole("radio", { name: S.ROUTING_METHOD_GESTURES });
    fireEvent.click(gesturesRadio);
    expect(gesturesRadio).toHaveAttribute("aria-checked", "true");

    const saveButton = screen.getByRole("button", { name: S.SAVE });
    fireEvent.click(saveButton);

    expect(handleOpenChange).toHaveBeenCalledWith(false);

    const savedRaw = store.get("deliverySettings");
    expect(savedRaw).toBeTruthy();
    const saved = JSON.parse(savedRaw!);
    expect(saved.routingMethod).toBe("gestures");
  });
});

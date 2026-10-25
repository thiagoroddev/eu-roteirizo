import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RoutingMethodOnboardingDialog } from "../../../components/shell/RoutingMethodOnboardingDialog";
import { UI_LABELS } from "../../../constants/uiLabels";

const O = UI_LABELS.ROUTING_METHOD_ONBOARDING;

describe("RoutingMethodOnboardingDialog · onboarding de modo de roteirização", () => {
  it("renderiza o diálogo com opções de modo clássico e gestos", () => {
    render(<RoutingMethodOnboardingDialog open={true} onSelect={() => {}} />);

    expect(screen.getByText(O.TITLE)).toBeInTheDocument();
    expect(screen.getByText(O.DESCRIPTION)).toBeInTheDocument();
    expect(screen.getByText(O.CLASSIC_TITLE)).toBeInTheDocument();
    expect(screen.getByText(O.GESTURES_TITLE)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: O.CONFIRM })).toBeInTheDocument();
  });

  it("permite selecionar o modo de gestos e confirmar a escolha", () => {
    const handleSelect = vi.fn();
    render(<RoutingMethodOnboardingDialog open={true} onSelect={handleSelect} />);

    const gesturesRadio = screen.getByRole("radio", { name: O.GESTURES_TITLE });
    expect(gesturesRadio).toHaveAttribute("aria-checked", "false");

    fireEvent.click(gesturesRadio);
    expect(gesturesRadio).toHaveAttribute("aria-checked", "true");

    const confirmButton = screen.getByRole("button", { name: O.CONFIRM });
    fireEvent.click(confirmButton);

    expect(handleSelect).toHaveBeenCalledWith("gestures");
  });

  it("confirma o modo clássico por padrão ao clicar diretamente em confirmar", () => {
    const handleSelect = vi.fn();
    render(<RoutingMethodOnboardingDialog open={true} onSelect={handleSelect} />);

    const confirmButton = screen.getByRole("button", { name: O.CONFIRM });
    fireEvent.click(confirmButton);

    expect(handleSelect).toHaveBeenCalledWith("classic");
  });
});

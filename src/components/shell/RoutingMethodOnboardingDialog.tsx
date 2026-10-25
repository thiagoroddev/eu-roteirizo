import React, { useState } from "react";
import { MousePointerClick, Lasso, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../ui/dialog";
import { Button } from "../ui/button";
import { UI_LABELS } from "../../constants/uiLabels";
import type { RoutingMethodPreference } from "../../services/deliverySettings";

const O = UI_LABELS.ROUTING_METHOD_ONBOARDING;

export interface RoutingMethodOnboardingDialogProps {
  open: boolean;
  onSelect: (method: RoutingMethodPreference) => void;
}

export const RoutingMethodOnboardingDialog: React.FC<RoutingMethodOnboardingDialogProps> = ({ open, onSelect }) => {
  const [selected, setSelected] = useState<RoutingMethodPreference>("classic");

  const handleConfirm = () => {
    onSelect(selected);
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="max-w-md p-6" onPointerDownOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-bold tracking-tight text-foreground">{O.TITLE}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">{O.DESCRIPTION}</DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-3" role="radiogroup" aria-label={O.TITLE}>
          {/* Card Clássico */}
          <div
            role="radio"
            aria-label={O.CLASSIC_TITLE}
            aria-checked={selected === "classic"}
            tabIndex={0}
            onClick={() => setSelected("classic")}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                setSelected("classic");
              }
            }}
            className={`group relative flex cursor-pointer items-start gap-4 rounded-xl border p-4 transition-all ${
              selected === "classic" ? "border-primary bg-primary/10 shadow-sm ring-1 ring-primary" : "border-border bg-card hover:border-primary/50 hover:bg-accent/40"
            }`}
          >
            <div className={`mt-0.5 rounded-lg p-2.5 ${selected === "classic" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              <MousePointerClick className="h-5 w-5" />
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">{O.CLASSIC_TITLE}</span>
                {selected === "classic" && <CheckCircle2 className="h-4 w-4 text-primary" />}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{O.CLASSIC_DESC}</p>
            </div>
          </div>

          {/* Card Gestos */}
          <div
            role="radio"
            aria-label={O.GESTURES_TITLE}
            aria-checked={selected === "gestures"}
            tabIndex={0}
            onClick={() => setSelected("gestures")}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                setSelected("gestures");
              }
            }}
            className={`group relative flex cursor-pointer items-start gap-4 rounded-xl border p-4 transition-all ${
              selected === "gestures" ? "border-primary bg-primary/10 shadow-sm ring-1 ring-primary" : "border-border bg-card hover:border-primary/50 hover:bg-accent/40"
            }`}
          >
            <div className={`mt-0.5 rounded-lg p-2.5 ${selected === "gestures" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              <Lasso className="h-5 w-5" />
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">{O.GESTURES_TITLE}</span>
                {selected === "gestures" && <CheckCircle2 className="h-4 w-4 text-primary" />}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{O.GESTURES_DESC}</p>
            </div>
          </div>
        </div>

        <DialogFooter className="mt-6">
          <Button className="w-full font-semibold" onClick={handleConfirm}>
            {O.CONFIRM}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

import { useRef, useState, type FormEvent } from "react";
import { Timer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ObservedTravelPath, ObservedTravelSample, RouteLeg } from "../../core/types";
import { isObservedTravelLegEligible, type ObservedTravelSampleInput } from "../../core/observedTravelTime";
import { compareObservedTravelLeg, formatObservedTravelSeconds } from "../../core/observedTravelComparison";
import { LAB_LABELS } from "../labels";

interface ObservedTravelDialogProps {
  readonly leg: RouteLeg;
  readonly samples: readonly ObservedTravelSample[];
  readonly paths: readonly ObservedTravelPath[];
  readonly onSave?: (sample: ObservedTravelSampleInput) => void | Promise<void>;
  readonly onDelete?: (measurementId: string) => void | Promise<void>;
}

const observedSecondsNumber = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const formatObservedSecondsValue = (seconds: number): string => observedSecondsNumber.format(seconds);
const formatObservedSeconds = formatObservedTravelSeconds;
const formatSignedObservedSeconds = (seconds: number): string => `${seconds > 0 ? "+" : seconds < 0 ? "−" : ""}${formatObservedSeconds(Math.abs(seconds))}`;
const formatSignedObservedPercent = (percent: number): string => `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${observedSecondsNumber.format(Math.abs(percent))}%`;
const formatAbsoluteObservedPercent = (percent: number): string => `${observedSecondsNumber.format(Math.abs(percent))}%`;
const formatObservedContext = (value: string | undefined): string =>
  value === undefined ? LAB_LABELS.OBSERVED_TRAVEL.MISSING_CONTEXT : value.length === 0 ? LAB_LABELS.OBSERVED_TRAVEL.EMPTY_CONTEXT : value;

export function ObservedTravelDialog({
  leg,
  samples: observedTravelSamples,
  paths: observedTravelPaths,
  onSave: onSaveObservedTravelSample,
  onDelete: onDeleteObservedTravelSample,
}: ObservedTravelDialogProps) {
  const [open, setOpen] = useState(false);
  const durationInputRef = useRef<HTMLInputElement>(null);
  const [showObservedForm, setShowObservedForm] = useState(false);
  const [observedDurationInput, setObservedDurationInput] = useState("");
  const [observedVehicleProfile, setObservedVehicleProfile] = useState("");
  const [observedConditionsNotes, setObservedConditionsNotes] = useState("");
  const [confirmedObservedPath, setConfirmedObservedPath] = useState(false);
  const [isSavingObservedSample, setIsSavingObservedSample] = useState(false);
  const [observedFormError, setObservedFormError] = useState<string | null>(null);

  const observedTravelComparison = compareObservedTravelLeg(leg, observedTravelPaths);
  const canShowObservedTime = isObservedTravelLegEligible(leg);
  const canRecordObservedTime = canShowObservedTime && onSaveObservedTravelSample !== undefined;
  const durationSeconds = observedDurationInput.trim() ? Number(observedDurationInput) : Number.NaN;
  const canSaveObservedTime = Number.isFinite(durationSeconds) && durationSeconds > 0 && confirmedObservedPath && !isSavingObservedSample;

  const handleSaveObservedTravelSample = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canRecordObservedTime || !onSaveObservedTravelSample || !canSaveObservedTime) {
      setObservedFormError(LAB_LABELS.OBSERVED_TRAVEL.INVALID_DURATION);
      return;
    }

    const sample: ObservedTravelSampleInput = {
      measurementId: crypto.randomUUID(),
      durationSeconds,
      observedAt: new Date().toISOString(),
      followedDisplayedPath: true,
      ...(observedVehicleProfile.trim() ? { vehicleProfile: observedVehicleProfile.trim() } : {}),
      ...(observedConditionsNotes.trim() ? { conditionsNotes: observedConditionsNotes.trim() } : {}),
    };

    setIsSavingObservedSample(true);
    setObservedFormError(null);
    try {
      await onSaveObservedTravelSample(sample);
      setShowObservedForm(false);
      setObservedDurationInput("");
      setObservedVehicleProfile("");
      setObservedConditionsNotes("");
      setConfirmedObservedPath(false);
    } catch {
      setObservedFormError(LAB_LABELS.OBSERVED_TRAVEL.SAVE_ERROR);
    } finally {
      setIsSavingObservedSample(false);
    }
  };

  const handleDeleteObservedTravelSample = async (measurementId: string) => {
    if (!onDeleteObservedTravelSample) return;
    setObservedFormError(null);
    try {
      await onDeleteObservedTravelSample(measurementId);
    } catch {
      setObservedFormError(LAB_LABELS.OBSERVED_TRAVEL.DELETE_ERROR);
    }
  };

  if (!canShowObservedTime) return null;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setShowObservedForm(canRecordObservedTime);
          setObservedFormError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={LAB_LABELS.OBSERVED_TRAVEL.ADD} title={LAB_LABELS.OBSERVED_TRAVEL.ADD} className="h-6 gap-1 px-1.5 text-[10px]">
          <Timer className="h-3 w-3" aria-hidden="true" />
          <span>{LAB_LABELS.OBSERVED_TRAVEL.TRIGGER}</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[85dvh] overflow-y-auto text-xs"
        onOpenAutoFocus={(event) => {
          if (durationInputRef.current) {
            event.preventDefault();
            durationInputRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{LAB_LABELS.OBSERVED_TRAVEL.TITLE}</DialogTitle>
          <DialogDescription>{LAB_LABELS.OBSERVED_TRAVEL.MANUAL_NOTE}</DialogDescription>
        </DialogHeader>
        <section aria-label="Registros observados do trecho" className="flex flex-col gap-3">
          {canRecordObservedTime && !showObservedForm && (
            <Button type="button" variant="outline" size="sm" onClick={() => setShowObservedForm(true)}>
              {LAB_LABELS.OBSERVED_TRAVEL.ADD}
            </Button>
          )}
          {observedFormError && (
            <p role="alert" className="text-[10px] text-destructive">
              {observedFormError}
            </p>
          )}

          {observedTravelComparison && (
            <div role="group" aria-label="Comparação entre motor e medição observada" className="rounded border border-sky-500/20 bg-background/70 p-2 flex flex-col gap-2">
              <h5 className="text-[11px] font-semibold text-foreground">{LAB_LABELS.OBSERVED_TRAVEL.COMPARISON_TITLE}</h5>
              {observedTravelComparison.cohorts.map((cohort) => (
                <div key={JSON.stringify([cohort.vehicleProfile ?? null, cohort.conditionsNotes ?? null])} className="flex flex-col gap-0.5 text-[10px]">
                  <p className="text-muted-foreground">
                    Perfil: {formatObservedContext(cohort.vehicleProfile)} · Condições: {formatObservedContext(cohort.conditionsNotes)}
                  </p>
                  <p>
                    <span className="text-muted-foreground">{LAB_LABELS.OBSERVED_TRAVEL.ESTIMATED}</span>{" "}
                    <strong className="font-mono text-foreground">{formatObservedSeconds(observedTravelComparison.estimatedSeconds)}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">{LAB_LABELS.OBSERVED_TRAVEL.OBSERVED_MEDIAN}</span>{" "}
                    <strong className="font-mono text-foreground">{formatObservedSeconds(cohort.medianSeconds)}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">{LAB_LABELS.OBSERVED_TRAVEL.SIGNED_ERROR}</span>{" "}
                    <strong className="font-mono text-foreground">{formatSignedObservedSeconds(cohort.signedErrorSeconds)}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">{LAB_LABELS.OBSERVED_TRAVEL.ABSOLUTE_ERROR}</span>{" "}
                    <strong className="font-mono text-foreground">{formatObservedSeconds(cohort.absoluteErrorSeconds)}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">{LAB_LABELS.OBSERVED_TRAVEL.SIGNED_PERCENT_ERROR}</span>{" "}
                    <strong className="font-mono text-foreground">{formatSignedObservedPercent(cohort.signedErrorPercent)}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">{LAB_LABELS.OBSERVED_TRAVEL.ABSOLUTE_PERCENT_ERROR}</span>{" "}
                    <strong className="font-mono text-foreground">{formatAbsoluteObservedPercent(cohort.absoluteErrorPercent)}</strong>
                  </p>
                  <p className="text-muted-foreground">
                    {LAB_LABELS.OBSERVED_TRAVEL.SAMPLE_RANGE(cohort.sampleCount, formatObservedSecondsValue(cohort.minimumSeconds), formatObservedSecondsValue(cohort.maximumSeconds))}
                  </p>
                </div>
              ))}
              <p className="text-[10px] text-muted-foreground">{LAB_LABELS.OBSERVED_TRAVEL.MANUAL_CONTEXT_NOTE}</p>
            </div>
          )}

          {observedTravelSamples.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {observedTravelSamples.map((sample) => (
                <li key={sample.measurementId} className="flex items-start justify-between gap-2 rounded border border-sky-500/20 bg-background/60 px-2 py-1.5">
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <p className="font-mono font-semibold text-foreground">{formatObservedSeconds(sample.durationSeconds)}</p>
                    <p className="text-[10px] text-muted-foreground">
                      <time dateTime={sample.observedAt}>{new Date(sample.observedAt).toLocaleString("pt-BR")}</time>
                      {sample.vehicleProfile ? ` · ${sample.vehicleProfile}` : ""}
                    </p>
                    {sample.conditionsNotes && <p className="break-words text-[10px] text-muted-foreground">{sample.conditionsNotes}</p>}
                  </div>
                  {onDeleteObservedTravelSample && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={LAB_LABELS.OBSERVED_TRAVEL.DELETE}
                      title={LAB_LABELS.OBSERVED_TRAVEL.DELETE}
                      className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => void handleDeleteObservedTravelSample(sample.measurementId)}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[10px] text-muted-foreground">{LAB_LABELS.OBSERVED_TRAVEL.EMPTY}</p>
          )}

          {showObservedForm && canRecordObservedTime && (
            <form className="flex flex-col gap-2 border-t border-sky-500/20 pt-2" onSubmit={(event) => void handleSaveObservedTravelSample(event)}>
              <div>
                <label htmlFor="observed-travel-duration" className="mb-1 block text-[10px] font-medium text-muted-foreground">
                  {LAB_LABELS.OBSERVED_TRAVEL.DURATION}
                </label>
                <Input
                  id="observed-travel-duration"
                  ref={durationInputRef}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={observedDurationInput}
                  onChange={(event) => {
                    setObservedDurationInput(event.target.value);
                    setObservedFormError(null);
                  }}
                  className="h-8 bg-background text-xs"
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="observed-travel-profile" className="mb-1 block text-[10px] font-medium text-muted-foreground">
                  {LAB_LABELS.OBSERVED_TRAVEL.VEHICLE_PROFILE}
                </label>
                <Input
                  id="observed-travel-profile"
                  value={observedVehicleProfile}
                  onChange={(event) => setObservedVehicleProfile(event.target.value)}
                  placeholder="Ex.: Honda CG 160; piloto 70 kg"
                  className="h-8 bg-background text-xs"
                />
              </div>
              <div>
                <label htmlFor="observed-travel-conditions" className="mb-1 block text-[10px] font-medium text-muted-foreground">
                  {LAB_LABELS.OBSERVED_TRAVEL.CONDITIONS}
                </label>
                <Input id="observed-travel-conditions" value={observedConditionsNotes} onChange={(event) => setObservedConditionsNotes(event.target.value)} className="h-8 bg-background text-xs" />
              </div>
              <label className="flex cursor-pointer items-start gap-2 text-[10px] text-foreground">
                <input
                  type="checkbox"
                  checked={confirmedObservedPath}
                  onChange={(event) => setConfirmedObservedPath(event.target.checked)}
                  className="mt-0.5 rounded border-input text-sky-600 focus:ring-sky-500"
                />
                <span>{LAB_LABELS.OBSERVED_TRAVEL.CONFIRM_PATH}</span>
              </label>
              <div className="flex justify-end gap-1.5">
                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-[10px]" onClick={() => setShowObservedForm(false)}>
                  {LAB_LABELS.OBSERVED_TRAVEL.CANCEL}
                </Button>
                <Button type="submit" size="sm" className="h-7 px-2 text-[10px]" disabled={!canSaveObservedTime}>
                  {isSavingObservedSample ? "Salvando…" : LAB_LABELS.OBSERVED_TRAVEL.SAVE}
                </Button>
              </div>
            </form>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}

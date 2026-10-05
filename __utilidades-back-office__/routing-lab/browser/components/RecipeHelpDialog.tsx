import { useState } from "react";
import { CircleHelp } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Recipe } from "../../core/recipe";
import type { EndpointPolicyKind } from "../../core/types";
import { LAB_LABELS } from "../labels";
import { getRecipeHelp } from "../recipeHelp";

interface RecipeHelpDialogProps {
  readonly recipe: Recipe;
  readonly catalog: readonly Recipe[];
}

const endpointLabels: Record<EndpointPolicyKind, string> = {
  free: LAB_LABELS.ENDPOINTS.FREE,
  fixedDelivery: "Entrega fixa",
  externalCoordinate: LAB_LABELS.ENDPOINTS.EXTERNAL_COORD,
  returnToOrigin: LAB_LABELS.ENDPOINTS.RETURN_TO_ORIGIN,
};

export function RecipeHelpDialog({ recipe, catalog }: RecipeHelpDialogProps) {
  const [open, setOpen] = useState(false);
  const text = LAB_LABELS.RECIPE_HELP;
  const { explanation, base, isCustom } = getRecipeHelp(recipe, catalog);
  const title = `${LAB_LABELS.ACTIONS.RECIPE_HELP} ${recipe.name}`;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={title}
          title={title}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CircleHelp className="h-4 w-4" aria-hidden="true" />
        </button>
      </DialogTrigger>
      {open && (
        <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl text-sm">
          <DialogTitle className="pr-6 wrap-break-word">{title}</DialogTitle>
          <DialogDescription className="wrap-break-word">{recipe.description}</DialogDescription>
          <p className="text-xs text-muted-foreground">
            Versão {recipe.revision} · {recipe.capabilities.deterministic ? text.DETERMINISTIC : text.NON_DETERMINISTIC}
          </p>
          {isCustom && (
            <div className="space-y-2 rounded-lg bg-muted p-3">
              <p>
                <strong>{text.BASE}:</strong> {base?.name}
              </p>
              <p>{text.CUSTOM_NOTICE}</p>
            </div>
          )}
          <section className="space-y-1">
            <h3 className="font-semibold">{text.INPUT}</h3>
            <p>Pontos de entrega do cenário e políticas de partida/chegada. Não exige um roteiro humano pronto.</p>
          </section>
          <section className="space-y-1">
            <h3 className="font-semibold">{text.STEPS}</h3>
            <ol className="list-decimal space-y-1 pl-5">
              {explanation.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
          <section className="space-y-1">
            <h3 className="font-semibold">{text.OBJECTIVE}</h3>
            <p>{explanation.objective}</p>
          </section>
          <section className="space-y-1">
            <h3 className="font-semibold">{text.EXAMPLE}</h3>
            <p>{explanation.example}</p>
          </section>
          <section className="space-y-1 rounded-lg bg-muted p-3">
            <h3 className="font-semibold">{text.LIMITS}</h3>
            <p>{explanation.limitations}</p>
            <p>{text.GROUPING}</p>
          </section>
          <section className="space-y-1">
            <h3 className="font-semibold">{text.CAPABILITIES}</h3>
            <p>
              {text.START}: {recipe.capabilities.startPolicyKinds.map((kind) => endpointLabels[kind]).join("; ")}.
            </p>
            <p>
              {text.END}: {recipe.capabilities.endPolicyKinds.map((kind) => endpointLabels[kind]).join("; ")}.
            </p>
            <p className="text-xs text-muted-foreground">As limitações acima prevalecem sobre declarações ainda não refletidas na implementação.</p>
          </section>
          <section className="space-y-1">
            <h3 className="font-semibold">{text.PARAMETERS}</h3>
            {Object.keys(recipe.parameters).length === 0 ? (
              <p>{text.NO_PARAMETERS}</p>
            ) : (
              <dl className="space-y-1">
                {Object.entries(recipe.parameters).map(([key, value]) => (
                  <div key={key} className="flex flex-wrap justify-between gap-2">
                    <dt className="break-all">{text.PARAMETER_LABELS[key as keyof typeof text.PARAMETER_LABELS] ?? key}</dt>
                    <dd className="break-all font-mono">{typeof value === "boolean" ? (value ? "Sim" : "Não") : JSON.stringify(value)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        </DialogContent>
      )}
    </Dialog>
  );
}

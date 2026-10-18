/**
 * browser/components/ValhallaConfigModal.tsx - Modal unificado de Ajustes do Motor e Premissas Operacionais.
 *
 * Consolida todas as configurações operacionais e físicas em um único painel de Ajustes:
 * - Se Valhalla ativo: abas de custos viários (top_speed, semáforos, manobras), pedestres e atendimento/paradas.
 * - Se Local (A*) ativo: abas de velocidades médias constantes (carro/caminhada) e atendimento/paradas.
 * - Se A* por tempo ativo: custos do motor (velocidade por tipo de via, conversões, retorno, semáforos,
 *   proteções; TASK-RF-101), velocidade a pé e atendimento/paradas. A velocidade do carro não se aplica.
 */

import { useState, useEffect, useId, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CircleHelp, RotateCcw, Check, Car, Footprints, Clock, Sliders, Info } from "lucide-react";
import {
  type ValhallaAdvancedOptions,
  type ValhallaAutoOptions,
  type ValhallaPedestrianOptions,
  type OperationalAssumptions,
  DEFAULT_VALHALLA_ADVANCED_OPTIONS,
  DEFAULT_OPERATIONAL_ASSUMPTIONS,
} from "../../core/types";
import type { TimeCostsInput } from "../../providers/timeCostSettings";
import { TimeCostsPanel } from "./TimeCostsPanel";

function OptionHelp({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  return (
    <div className="space-y-1 mt-0.5">
      <button
        type="button"
        aria-label={`Ajuda sobre ${label}`}
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded(!expanded)}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
      >
        <CircleHelp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Entenda o impacto</span>
      </button>
      {expanded && (
        <div id={contentId} className="rounded-md bg-muted/80 p-2.5 text-[11px] leading-relaxed text-foreground border border-border/60">
          {children}
        </div>
      )}
    </div>
  );
}

export interface ValhallaConfigModalProps {
  readonly isOpen: boolean;
  readonly routingEngine?: "local" | "local-time" | "valhalla";
  readonly assumptions?: OperationalAssumptions;
  readonly options?: ValhallaAdvancedOptions;
  readonly onClose: () => void;
  readonly onSave: (updatedAssumptions: OperationalAssumptions, valhallaOptions?: ValhallaAdvancedOptions) => void;
}

export function ValhallaConfigModal({ isOpen, routingEngine = "valhalla", assumptions: initialAssumptions, options: initialOptions, onClose, onSave }: ValhallaConfigModalProps) {
  const isValhalla = routingEngine === "valhalla";
  const isTimeAware = routingEngine === "local-time";
  const [activeTab, setActiveTab] = useState<"auto" | "pedestrian" | "local_travel" | "service">(() => (isValhalla ? "auto" : "local_travel"));

  const baseAssumptions = initialAssumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;
  const valhallaOpts = initialOptions ?? baseAssumptions.valhallaAdvanced ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS;

  // Estado Veicular Valhalla
  const [topSpeed, setTopSpeed] = useState<number>(valhallaOpts.auto?.top_speed ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.top_speed!);
  const [trafficSignalPenalty, setTrafficSignalPenalty] = useState<number>(valhallaOpts.auto?.traffic_signal_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.traffic_signal_penalty!);
  const [maneuverPenalty, setManeuverPenalty] = useState<number>(valhallaOpts.auto?.maneuver_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.maneuver_penalty!);
  const [useHighways, setUseHighways] = useState<number>(valhallaOpts.auto?.use_highways ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.use_highways!);
  const [servicePenalty, setServicePenalty] = useState<number>(valhallaOpts.auto?.service_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.service_penalty!);

  // Estado Pedestre Valhalla
  const [walkingSpeed, setWalkingSpeed] = useState<number>(valhallaOpts.pedestrian?.walking_speed ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!.walking_speed!);
  const [stepPenalty, setStepPenalty] = useState<number>(valhallaOpts.pedestrian?.step_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!.step_penalty!);
  const [crossingPenalty, setCrossingPenalty] = useState<number>(valhallaOpts.pedestrian?.crossing_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!.crossing_penalty!);
  const [useHills, setUseHills] = useState<number>(valhallaOpts.pedestrian?.use_hills ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!.use_hills!);

  // Estado Deslocamento Local (A*)
  const [localVehicleSpeedKmH, setLocalVehicleSpeedKmH] = useState<number>(baseAssumptions.vehicleSpeedKmH ?? 25);
  const [localWalkingSpeedKmH, setLocalWalkingSpeedKmH] = useState<number>(Number(((baseAssumptions.walkingSpeedMps ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps) * 3.6).toFixed(1)));

  // Custos do A* por tempo: só os que diferem do padrão (TASK-RF-101)
  const [timeCosts, setTimeCosts] = useState<TimeCostsInput | undefined>(baseAssumptions.timeCosts);

  // Estado Atendimento e Paradas (Comum a ambos)
  const [baseDeliverySeconds, setBaseDeliverySeconds] = useState<number>(baseAssumptions.baseDeliverySeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.baseDeliverySeconds);
  const [additionalPackageSeconds, setAdditionalPackageSeconds] = useState<number>(baseAssumptions.additionalPackageSeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.additionalPackageSeconds);
  const [stopOverheadSeconds, setStopOverheadSeconds] = useState<number>(baseAssumptions.stopOverheadSeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.stopOverheadSeconds);

  // Sincroniza estado quando modal é aberto com novas props
  useEffect(() => {
    if (isOpen) {
      const activeBase = initialAssumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS;
      const activeVal = initialOptions ?? activeBase.valhallaAdvanced ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS;

      setTopSpeed(activeVal.auto?.top_speed ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.top_speed!);
      setTrafficSignalPenalty(activeVal.auto?.traffic_signal_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.traffic_signal_penalty!);
      setManeuverPenalty(activeVal.auto?.maneuver_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.maneuver_penalty!);
      setUseHighways(activeVal.auto?.use_highways ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.use_highways!);
      setServicePenalty(activeVal.auto?.service_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!.service_penalty!);

      setWalkingSpeed(activeVal.pedestrian?.walking_speed ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!.walking_speed!);
      setStepPenalty(activeVal.pedestrian?.step_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!.step_penalty!);
      setCrossingPenalty(activeVal.pedestrian?.crossing_penalty ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!.crossing_penalty!);
      setUseHills(activeVal.pedestrian?.use_hills ?? DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!.use_hills!);

      setLocalVehicleSpeedKmH(activeBase.vehicleSpeedKmH ?? 25);
      setLocalWalkingSpeedKmH(Number(((activeBase.walkingSpeedMps ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps) * 3.6).toFixed(1)));
      setTimeCosts(activeBase.timeCosts);

      setBaseDeliverySeconds(activeBase.baseDeliverySeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.baseDeliverySeconds);
      setAdditionalPackageSeconds(activeBase.additionalPackageSeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.additionalPackageSeconds);
      setStopOverheadSeconds(activeBase.stopOverheadSeconds ?? DEFAULT_OPERATIONAL_ASSUMPTIONS.stopOverheadSeconds);

      if (routingEngine === "valhalla") {
        setActiveTab((current) => (current === "local_travel" ? "auto" : current));
      } else {
        setActiveTab((current) => (current === "auto" || current === "pedestrian" ? "local_travel" : current));
      }
    }
  }, [isOpen, initialAssumptions, initialOptions, routingEngine]);

  const handleResetDefaults = () => {
    const defAuto = DEFAULT_VALHALLA_ADVANCED_OPTIONS.auto!;
    const defPed = DEFAULT_VALHALLA_ADVANCED_OPTIONS.pedestrian!;
    const defBase = DEFAULT_OPERATIONAL_ASSUMPTIONS;

    setTopSpeed(defAuto.top_speed!);
    setTrafficSignalPenalty(defAuto.traffic_signal_penalty!);
    setManeuverPenalty(defAuto.maneuver_penalty!);
    setUseHighways(defAuto.use_highways!);
    setServicePenalty(defAuto.service_penalty!);

    setWalkingSpeed(defPed.walking_speed!);
    setStepPenalty(defPed.step_penalty!);
    setCrossingPenalty(defPed.crossing_penalty!);
    setUseHills(defPed.use_hills!);

    setLocalVehicleSpeedKmH(defBase.vehicleSpeedKmH ?? 25);
    setLocalWalkingSpeedKmH(Number((defBase.walkingSpeedMps * 3.6).toFixed(1)));
    setTimeCosts(undefined);

    setBaseDeliverySeconds(defBase.baseDeliverySeconds);
    setAdditionalPackageSeconds(defBase.additionalPackageSeconds);
    setStopOverheadSeconds(defBase.stopOverheadSeconds);
  };

  const handleSave = () => {
    const autoOpts: ValhallaAutoOptions = {
      top_speed: Math.max(10, Math.min(120, topSpeed)),
      traffic_signal_penalty: Math.max(0, Math.min(120, trafficSignalPenalty)),
      maneuver_penalty: Math.max(0, Math.min(60, maneuverPenalty)),
      use_highways: Math.max(0, Math.min(1, useHighways)),
      use_tolls: 0,
      service_penalty: Math.max(0, Math.min(60, servicePenalty)),
    };

    const pedOpts: ValhallaPedestrianOptions = {
      walking_speed: Math.max(1.0, Math.min(10.0, walkingSpeed)),
      step_penalty: Math.max(0, Math.min(60, stepPenalty)),
      crossing_penalty: Math.max(0, Math.min(60, crossingPenalty)),
      use_hills: Math.max(0, Math.min(1, useHills)),
      service_penalty: 0,
    };

    const valhallaAdvanced: ValhallaAdvancedOptions = {
      auto: autoOpts,
      pedestrian: pedOpts,
    };

    const safeVehSpeed =
      typeof localVehicleSpeedKmH === "number" && !Number.isNaN(localVehicleSpeedKmH) ? Math.max(5, Math.min(120, localVehicleSpeedKmH)) : (initialAssumptions?.vehicleSpeedKmH ?? 25);

    const safeWalkSpeed =
      typeof localWalkingSpeedKmH === "number" && !Number.isNaN(localWalkingSpeedKmH)
        ? Number((Math.max(1.0, Math.min(15.0, localWalkingSpeedKmH)) / 3.6).toFixed(2))
        : (initialAssumptions?.walkingSpeedMps ?? 1.0);

    // Sem custo alterado, a chave sai das premissas (o salvo anterior não volta pelo espalhamento).
    const previousAssumptions: OperationalAssumptions = { ...(initialAssumptions ?? DEFAULT_OPERATIONAL_ASSUMPTIONS) };
    delete (previousAssumptions as { timeCosts?: TimeCostsInput }).timeCosts;
    const updatedAssumptions: OperationalAssumptions = {
      ...previousAssumptions,
      ...(timeCosts ? { timeCosts } : {}),
      vehicleSpeedKmH: safeVehSpeed,
      walkingSpeedMps: safeWalkSpeed,
      baseDeliverySeconds: Math.max(10, Math.min(1800, baseDeliverySeconds)),
      additionalPackageSeconds: Math.max(0, Math.min(600, additionalPackageSeconds)),
      stopOverheadSeconds: Math.max(0, Math.min(600, stopOverheadSeconds)),
      valhallaAdvanced,
    };

    onSave(updatedAssumptions, valhallaAdvanced);
    onClose();
  };

  // A caminhada vale nos dois motores locais (Local A* e A* por tempo).
  const walkingSpeedControl = (
    <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
      <div className="flex items-center justify-between">
        <label htmlFor="local-walk-speed" className="text-xs font-semibold text-foreground">
          Velocidade da Caminhada a Pé (km/h)
        </label>
        <span className="text-xs font-mono font-bold text-primary">{localWalkingSpeedKmH.toFixed(1)} km/h</span>
      </div>
      <input
        id="local-walk-speed"
        type="range"
        min={1.5}
        max={8.0}
        step={0.1}
        value={localWalkingSpeedKmH}
        onChange={(e) => setLocalWalkingSpeedKmH(Number(e.target.value))}
        className="w-full accent-primary"
      />
      <OptionHelp label="Velocidade de Caminhada">Velocidade média do entregador a pé nos circuitos de atendimento e trechos de acesso porta a porta.</OptionHelp>
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogTitle className="flex items-center gap-2 text-base font-semibold">
          <Sliders className="h-4 w-4 text-primary" aria-hidden="true" />
          Ajustes do Motor e Premissas Operacionais
        </DialogTitle>
        <DialogDescription className="text-xs text-muted-foreground">
          {isValhalla
            ? "Calibre os fatores de física urbana e penalidades operacionais do motor Valhalla e os tempos de atendimento."
            : isTimeAware
              ? "Ajuste os custos do motor A* por tempo (velocidade por tipo de via, conversões, retorno e semáforos), a caminhada e os tempos de atendimento."
              : "Calibre as velocidades médias de deslocamento do motor Local (A*) e os tempos de atendimento físico."}
        </DialogDescription>

        {/* Seletor de Abas Conforme o Motor Ativo */}
        <div className="flex border-b border-border gap-2 mt-2">
          {isValhalla ? (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("auto")}
                className={`flex items-center gap-1.5 pb-2 px-3 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "auto" ? "border-primary text-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Car className="h-3.5 w-3.5" />
                Veicular (Valhalla)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("pedestrian")}
                className={`flex items-center gap-1.5 pb-2 px-3 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "pedestrian" ? "border-primary text-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Footprints className="h-3.5 w-3.5" />
                Pedestre (Valhalla)
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab("local_travel")}
              className={`flex items-center gap-1.5 pb-2 px-3 text-xs font-medium border-b-2 transition-colors ${
                activeTab === "local_travel" ? "border-primary text-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              {isTimeAware ? "Deslocamento (A* por tempo)" : "Deslocamento (Local A*)"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab("service")}
            className={`flex items-center gap-1.5 pb-2 px-3 text-xs font-medium border-b-2 transition-colors ${
              activeTab === "service" ? "border-primary text-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Atendimento e Paradas
          </button>
        </div>

        {/* Conteúdo: Valhalla Veicular */}
        {isValhalla && activeTab === "auto" && (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-top-speed" className="text-xs font-semibold text-foreground">
                  Velocidade Máxima Urbana (top_speed)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{topSpeed} km/h</span>
              </div>
              <input id="valhalla-top-speed" type="range" min={15} max={100} step={5} value={topSpeed} onChange={(e) => setTopSpeed(Number(e.target.value))} className="w-full accent-primary" />
              <OptionHelp label="Velocidade Máxima">
                Corta a velocidade máxima do veículo na malha viária urbana. Evita que o algoritmo calcule tempos irreais de deslocamento considerando velocidades de rodovia em vias locais da cidade.
              </OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-signal-penalty" className="text-xs font-semibold text-foreground">
                  Penalidade por Semáforo (traffic_signal_penalty)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{trafficSignalPenalty} s</span>
              </div>
              <input
                id="valhalla-signal-penalty"
                type="range"
                min={0}
                max={60}
                step={1}
                value={trafficSignalPenalty}
                onChange={(e) => setTrafficSignalPenalty(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <p data-testid="valhalla-signal-no-effect" className="text-[11px] font-medium text-muted-foreground">
                ⚠️ Sem efeito no Valhalla 3.9 (medido em 08/10/26): o tempo, o custo e o caminho não mudam, e atravessar um semáforo não soma tempo.
              </p>
              <OptionHelp label="Penalidade de Semáforo">Enviada ao Valhalla, mas ele a ignora nesta versão. Os semáforos atravessados aparecem contados nas parcelas do tempo, com 0 s.</OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-maneuver-penalty" className="text-xs font-semibold text-foreground">
                  Penalidade por Conversão / Manobra (maneuver_penalty)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{maneuverPenalty} s</span>
              </div>
              <input
                id="valhalla-maneuver-penalty"
                type="range"
                min={0}
                max={30}
                step={1}
                value={maneuverPenalty}
                onChange={(e) => setManeuverPenalty(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <p data-testid="valhalla-maneuver-path-only" className="text-[11px] font-medium text-muted-foreground">
                Só na escolha do caminho, fora do tempo (medido em 08/10/26): com 60 s o Valhalla troca de caminho, mas o tempo não ganha esses segundos.
              </p>
              <OptionHelp label="Penalidade de Manobra">
                Custo que o Valhalla soma a cada mudança de rua ao escolher o caminho; desestimula trajetos em ziguezague. O tempo que cada conversão de fato somou aparece nas parcelas do tempo do
                veículo.
              </OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-use-highways" className="text-xs font-semibold text-foreground">
                  Preferência por Vias Expressas (use_highways)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{useHighways.toFixed(1)}</span>
              </div>
              <input
                id="valhalla-use-highways"
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={useHighways}
                onChange={(e) => setUseHighways(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <OptionHelp label="Vias Expressas">
                Fator de 0.0 a 1.0. Valores baixos forçam o motor a priorizar vias urbanas coletoras e locais em vez de desviar o entregador para rodovias perimetrais.
              </OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-service-penalty" className="text-xs font-semibold text-foreground">
                  Penalidade por Vias de Serviço (service_penalty)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{servicePenalty} s</span>
              </div>
              <input
                id="valhalla-service-penalty"
                type="range"
                min={0}
                max={60}
                step={5}
                value={servicePenalty}
                onChange={(e) => setServicePenalty(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <OptionHelp label="Vias de Serviço">Penalidade adicionada ao transitar por vielas, acessos de estacionamento e vias de serviço restritas.</OptionHelp>
            </div>
          </div>
        )}

        {/* Conteúdo: Valhalla Pedestre */}
        {isValhalla && activeTab === "pedestrian" && (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-walk-speed" className="text-xs font-semibold text-foreground">
                  Velocidade a Pé (walking_speed)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{walkingSpeed.toFixed(1)} km/h</span>
              </div>
              <input
                id="valhalla-walk-speed"
                type="range"
                min={1.5}
                max={6.0}
                step={0.1}
                value={walkingSpeed}
                onChange={(e) => setWalkingSpeed(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <OptionHelp label="Velocidade de Caminhada">Velocidade do entregador a pé nos circuitos de atendimento interno e até a porta do cliente.</OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-step-penalty" className="text-xs font-semibold text-foreground">
                  Penalidade por Escadarias / Degraus (step_penalty)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{stepPenalty} s</span>
              </div>
              <input id="valhalla-step-penalty" type="range" min={0} max={60} step={5} value={stepPenalty} onChange={(e) => setStepPenalty(Number(e.target.value))} className="w-full accent-primary" />
              <OptionHelp label="Penalidade de Escadaria">Sobretaxa de tempo e esforço adicionada quando o trajeto a pé envolve lances de escadarias públicas mapeadas com pacotes.</OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-crossing-penalty" className="text-xs font-semibold text-foreground">
                  Penalidade por Travessia de Rua (crossing_penalty)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{crossingPenalty} s</span>
              </div>
              <input
                id="valhalla-crossing-penalty"
                type="range"
                min={0}
                max={60}
                step={5}
                value={crossingPenalty}
                onChange={(e) => setCrossingPenalty(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <p data-testid="valhalla-crossing-no-effect" className="text-[11px] font-medium text-muted-foreground">
                ⚠️ Sem efeito no Valhalla 3.9 (medido em 08/10/26): a pé, nenhum cruzamento soma tempo, com ou sem esta opção.
              </p>
              <OptionHelp label="Penalidade de Travessia">Enviada ao Valhalla, mas ele a ignora nesta versão. As travessias a pé aparecem pelo desenho da calçada.</OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="valhalla-use-hills" className="text-xs font-semibold text-foreground">
                  Tolerância a Ladeiras e Declives (use_hills)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{useHills.toFixed(1)}</span>
              </div>
              <input id="valhalla-use-hills" type="range" min={0} max={1} step={0.1} value={useHills} onChange={(e) => setUseHills(Number(e.target.value))} className="w-full accent-primary" />
              <OptionHelp label="Tolerância a Relevo">Fator de 0.0 a 1.0. Valores menores induzem o algoritmo a contornar subidas íngremes a pé com peso.</OptionHelp>
            </div>
          </div>
        )}

        {/* Conteúdo: A* por tempo (TASK-RF-101) */}
        {isTimeAware && activeTab === "local_travel" && (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground mb-0.5">Custos do motor por tempo</p>
                <p>
                  Este motor não usa a velocidade média do carro: cada tipo de via tem a sua, e conversões, retornos e semáforos somam tempo. Os valores padrão são estimativas, sem calibração com
                  tempo real.
                </p>
              </div>
            </div>

            <TimeCostsPanel value={timeCosts} onChange={setTimeCosts} />

            {walkingSpeedControl}
          </div>
        )}

        {/* Conteúdo: Local A* Deslocamento */}
        {!isValhalla && !isTimeAware && activeTab === "local_travel" && (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground mb-0.5">Modelo Cinemático Simplificado (A*)</p>
                <p>
                  No motor Local (A*), o tempo do veículo e a pé sai das velocidades médias abaixo, sem semáforos nem conversões. Para cobrar semáforos e conversões, use o motor A* por tempo (o
                  Valhalla 3.9 cobra conversões, mas ignora semáforos).
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="local-veh-speed" className="text-xs font-semibold text-foreground">
                  Velocidade Média do Carro (km/h)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{localVehicleSpeedKmH} km/h</span>
              </div>
              <input
                id="local-veh-speed"
                type="range"
                min={10}
                max={90}
                step={5}
                value={localVehicleSpeedKmH}
                onChange={(e) => setLocalVehicleSpeedKmH(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <OptionHelp label="Velocidade Média do Carro">Velocidade média constante assumida para trajetos de veículos nas ruas pelo motor Local (A*).</OptionHelp>
            </div>

            {walkingSpeedControl}
          </div>
        )}

        {/* Conteúdo: Atendimento e Paradas (Comum a ambos os motores) */}
        {activeTab === "service" && (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="service-base-delivery" className="text-xs font-semibold text-foreground">
                  Tempo Base da 1ª Entrega (segundos)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{baseDeliverySeconds} s</span>
              </div>
              <input
                id="service-base-delivery"
                type="number"
                min={10}
                max={1800}
                step={5}
                value={baseDeliverySeconds}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val > 0) setBaseDeliverySeconds(val);
                }}
                className="w-full rounded border border-input bg-background px-2.5 py-1 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
              />
              <OptionHelp label="Tempo Base da 1ª Entrega">
                Tempo fixo em segundos gasto para estacionar, descer com o primeiro pacote, localizar a portaria/campainha e obter assinatura ou confirmação do cliente.
              </OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="service-extra-package" className="text-xs font-semibold text-foreground">
                  Tempo Extra por Pacote Adicional (segundos)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{additionalPackageSeconds} s</span>
              </div>
              <input
                id="service-extra-package"
                type="number"
                min={0}
                max={600}
                step={5}
                value={additionalPackageSeconds}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val >= 0) setAdditionalPackageSeconds(val);
                }}
                className="w-full rounded border border-input bg-background px-2.5 py-1 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
              />
              <OptionHelp label="Tempo por Pacote Extra">Sobretaxa de tempo em segundos adicionada a cada pacote extra entregue no mesmo endereço ou parada.</OptionHelp>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3 bg-card/60">
              <div className="flex items-center justify-between">
                <label htmlFor="service-stop-overhead" className="text-xs font-semibold text-foreground">
                  Tempo de Manobra e Estacionamento por Parada (segundos)
                </label>
                <span className="text-xs font-mono font-bold text-primary">{stopOverheadSeconds} s</span>
              </div>
              <input
                id="service-stop-overhead"
                type="number"
                min={0}
                max={600}
                step={5}
                value={stopOverheadSeconds}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val >= 0) setStopOverheadSeconds(val);
                }}
                className="w-full rounded border border-input bg-background px-2.5 py-1 text-xs font-mono text-foreground focus:ring-1 focus:ring-primary"
              />
              <OptionHelp label="Manobra e Estacionamento">
                Tempo médio em segundos perdido ao desacelerar, encontrar vaga segura, manobrar o veículo e armar o cavalete ou freio de mão antes de desembarcar.
              </OptionHelp>
            </div>
          </div>
        )}

        {/* Rodapé e Ações */}
        <div className="flex items-center justify-between border-t border-border pt-3 mt-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar Padrões
          </button>

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs font-medium rounded border border-border bg-background hover:bg-muted text-foreground transition-colors">
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
            >
              <Check className="h-3.5 w-3.5" />
              Salvar Configurações
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Alias para consistência e exportação semântica
export { ValhallaConfigModal as EngineConfigModal };

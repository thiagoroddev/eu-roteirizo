/**
 * providers/timeCostSettings.ts - Catalogo dos custos do A* por tempo (TASK-RF-101).
 *
 * Fonte unica de cada valor ajustavel: rotulo, unidade, faixa, passo, grupo e ajuda. A tela de Ajustes do
 * Motor, a validacao da configuracao da rodada, o CLI (--time-costs) e o dossie leem daqui. As premissas
 * guardam so os valores alterados (`TimeCostsInput`); a rodada resolve o resto pelos padroes.
 */

import { canonicalJsonStringify, sha256 } from "../core/manifest";
import { DEFAULT_TIME_COSTS, type TimeCosts } from "./timeAwareAStar";

type ScalarKey = Exclude<keyof TimeCosts, "classSpeedsKmH">;

/** Custos parciais como ficam nas premissas: so o que difere do padrao. */
export type TimeCostsInput = { readonly [K in ScalarKey]?: number } & { readonly classSpeedsKmH?: Readonly<Record<string, number>> };

export type TimeCostGroup = "speed" | "turn" | "uTurn" | "signal" | "advanced";

export const TIME_COST_GROUP_LABELS: Readonly<Record<TimeCostGroup, string>> = {
  speed: "Velocidade por tipo de via",
  turn: "Conversões",
  uTurn: "Retorno",
  signal: "Semáforos",
  advanced: "Avançado",
};

export interface TimeCostSetting {
  /** Chave escalar de TimeCosts ou `classSpeedsKmH.<classe>`. */
  readonly key: string;
  readonly group: TimeCostGroup;
  readonly label: string;
  /** Classe `highway` do OSM, so nas velocidades por tipo de via. */
  readonly osmTag?: string;
  readonly unit: "km/h" | "s" | "°" | "m" | "";
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultValue: number;
  readonly help: string;
}

const CLASS_LABELS: Readonly<Record<string, string>> = {
  motorway: "Autoestrada",
  motorway_link: "Acesso de autoestrada",
  trunk: "Via expressa",
  trunk_link: "Acesso de via expressa",
  primary: "Principal",
  primary_link: "Acesso de via principal",
  secondary: "Secundária",
  secondary_link: "Acesso de via secundária",
  tertiary: "Terciária",
  tertiary_link: "Acesso de via terciária",
  unclassified: "Sem classificação",
  residential: "Residencial",
  service: "Serviço (acesso, estacionamento)",
  living_street: "Rua compartilhada",
};

const speedSetting = (osmTag: string): TimeCostSetting => ({
  key: `classSpeedsKmH.${osmTag}`,
  group: "speed",
  label: CLASS_LABELS[osmTag] ?? osmTag,
  osmTag,
  unit: "km/h",
  min: 1,
  max: 120,
  step: 1,
  defaultValue: DEFAULT_TIME_COSTS.classSpeedsKmH[osmTag],
  help: `Velocidade média de deslocamento nas vias com highway=${osmTag} no OSM, sem contar conversões e semáforos, que somam à parte.`,
});

const scalar = (key: ScalarKey, rest: Omit<TimeCostSetting, "key" | "defaultValue">): TimeCostSetting => ({ key, defaultValue: DEFAULT_TIME_COSTS[key], ...rest });

export const TIME_COST_SETTINGS: readonly TimeCostSetting[] = Object.freeze([
  ...Object.keys(DEFAULT_TIME_COSTS.classSpeedsKmH).map(speedSetting),
  scalar("otherRoadSpeedKmH", {
    group: "speed",
    label: "Outras vias (tipo sem velocidade própria)",
    unit: "km/h",
    min: 1,
    max: 120,
    step: 1,
    help: "Velocidade das vias cuja classe do OSM não está na lista acima. Também converte o peso das proteções (em metros) em segundos.",
  }),
  scalar("turnPenaltySeconds", {
    group: "turn",
    label: "Conversão: espera máxima",
    unit: "s",
    min: 0,
    max: 60,
    step: 0.5,
    help: "Teto da curva de espera do perfil de carro do OSRM: a conversão fechada se aproxima deste valor, a suave fica perto de zero. Só conta em cruzamento.",
  }),
  scalar("oncomingTurnSeconds", {
    group: "turn",
    label: "Conversão cruzando o fluxo: acréscimo",
    unit: "s",
    min: 0,
    max: 30,
    step: 0.5,
    help: "Segundos somados à conversão à esquerda, que cruza o fluxo contrário na mão direita.",
  }),
  scalar("uTurnSeconds", {
    group: "uTurn",
    label: "Retorno: tempo",
    unit: "s",
    min: 0,
    max: 300,
    step: 1,
    help: "Segundos somados a cada retorno (meia-volta).",
  }),
  scalar("signalSeconds", {
    group: "signal",
    label: "Espera por semáforo",
    unit: "s",
    min: 0,
    max: 120,
    step: 1,
    help: "Espera média ao passar por um semáforo do OSM.",
  }),
  scalar("signalClusterMeters", {
    group: "signal",
    label: "Semáforos que contam como um (distância)",
    unit: "m",
    min: 0,
    max: 200,
    step: 1,
    help: "Semáforos mais próximos que isto formam um cruzamento só e cobram uma espera.",
  }),
  scalar("turnBias", {
    group: "advanced",
    label: "Viés da curva (direita × esquerda)",
    unit: "",
    min: 0.5,
    max: 2,
    step: 0.025,
    help: "Viés da curva de espera do OSRM: acima de 1, a conversão à direita fica mais barata que a à esquerda de mesmo ângulo.",
  }),
  scalar("straightMaxAngleDegrees", {
    group: "advanced",
    label: "Ângulo máximo de seguir reto",
    unit: "°",
    min: 0,
    max: 90,
    step: 1,
    help: "Abaixo deste ângulo, a passagem pelo cruzamento conta como seguir em frente nas parcelas do tempo.",
  }),
  scalar("uTurnAngleDegrees", {
    group: "advanced",
    label: "Ângulo mínimo de retorno",
    unit: "°",
    min: 90,
    max: 180,
    step: 1,
    help: "A partir deste ângulo, a conversão é um retorno e paga o tempo de retorno.",
  }),
  scalar("signalForgetMeters", {
    group: "advanced",
    label: "Distância para esquecer o último semáforo",
    unit: "m",
    min: 0,
    max: 500,
    step: 1,
    help: "Longe disto do último grupo de semáforos, o próximo semáforo do mesmo grupo volta a cobrar.",
  }),
  scalar("protectionTurnAngleDegrees", {
    group: "advanced",
    label: "Proteção: ângulo da curva fechada",
    unit: "°",
    min: 30,
    max: 180,
    step: 1,
    help: "Curva acima deste ângulo paga a proteção, que evita retorno proibido não mapeado no OSM. Só pesa na escolha do caminho, fora do tempo.",
  }),
  scalar("protectionTurnMeters", {
    group: "advanced",
    label: "Proteção: peso da curva fechada",
    unit: "m",
    min: 0,
    max: 5000,
    step: 50,
    help: "Peso da curva protegida, em metros na velocidade de outras vias. Valor baixo deixa a busca preferir retorno que pode ser proibido.",
  }),
  scalar("protectionNoMotorVehicleMeters", {
    group: "advanced",
    label: "Proteção: peso da via fechada para carro",
    unit: "m",
    min: 0,
    max: 5000,
    step: 50,
    help: "Peso da via que o OSM fecha para carro, em metros na velocidade de outras vias. Valor baixo deixa a busca passar por ela.",
  }),
]);

const SETTING_BY_KEY: ReadonlyMap<string, TimeCostSetting> = new Map(TIME_COST_SETTINGS.map((s) => [s.key, s]));
const CLASS_PREFIX = "classSpeedsKmH.";

const fail = (key: string, problem: string): never => {
  throw new Error(`Custos do A* por tempo: ${key} ${problem}.`);
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Valida custos parciais (premissas, arquivo do CLI): chave conhecida, número finito na faixa, coerência. */
export function validateTimeCosts(input: unknown): asserts input is TimeCostsInput {
  if (!isRecord(input)) fail("timeCosts", "deve ser um objeto");
  const record = input as Record<string, unknown>;
  const check = (key: string, value: unknown) => {
    const setting = SETTING_BY_KEY.get(key);
    if (!setting) fail(key, "não é um custo conhecido");
    if (typeof value !== "number" || !Number.isFinite(value)) fail(key, "deve ser um número");
    const n = value as number;
    if (n < setting!.min || n > setting!.max) fail(key, `deve ficar entre ${setting!.min} e ${setting!.max}`);
  };
  for (const [key, value] of Object.entries(record)) {
    if (key === "classSpeedsKmH") {
      if (!isRecord(value)) fail(key, "deve ser um objeto");
      for (const [osmTag, speed] of Object.entries(value as Record<string, unknown>)) check(`${CLASS_PREFIX}${osmTag}`, speed);
    } else check(key, value);
  }
  const costs = resolveTimeCosts(record as TimeCostsInput);
  if (costs.straightMaxAngleDegrees >= costs.uTurnAngleDegrees) fail("straightMaxAngleDegrees", "deve ser menor que o ângulo mínimo de retorno");
  if (costs.signalForgetMeters < costs.signalClusterMeters) fail("signalForgetMeters", "deve ser maior ou igual à distância que junta semáforos");
}

/** Custos completos da rodada: os parciais sobre os padrões. */
export const resolveTimeCosts = (input: TimeCostsInput | undefined): TimeCosts => ({
  ...DEFAULT_TIME_COSTS,
  ...input,
  classSpeedsKmH: { ...DEFAULT_TIME_COSTS.classSpeedsKmH, ...input?.classSpeedsKmH },
});

export const getTimeCostValue = (costs: TimeCosts, key: string): number =>
  key.startsWith(CLASS_PREFIX) ? (costs.classSpeedsKmH[key.slice(CLASS_PREFIX.length)] ?? costs.otherRoadSpeedKmH) : (costs[key as ScalarKey] as number);

/** Grava um valor nos parciais; valor igual ao padrão sai dos parciais. Sem nada alterado, `undefined`. */
export const setTimeCostValue = (input: TimeCostsInput | undefined, key: string, value: number): TimeCostsInput | undefined => {
  const setting = SETTING_BY_KEY.get(key);
  if (!setting) fail(key, "não é um custo conhecido");
  const isDefault = value === setting!.defaultValue;
  const { classSpeedsKmH, ...scalars } = input ?? {};
  const nextScalars: Record<string, number> = { ...scalars };
  const nextClasses: Record<string, number> = { ...classSpeedsKmH };
  if (key.startsWith(CLASS_PREFIX)) {
    const osmTag = key.slice(CLASS_PREFIX.length);
    if (isDefault) delete nextClasses[osmTag];
    else nextClasses[osmTag] = value;
  } else if (isDefault) delete nextScalars[key];
  else nextScalars[key] = value;
  const result: Record<string, unknown> = { ...nextScalars, ...(Object.keys(nextClasses).length > 0 ? { classSpeedsKmH: nextClasses } : {}) };
  return Object.keys(result).length > 0 ? (result as TimeCostsInput) : undefined;
};

/** Chaves do catálogo cujo valor efetivo difere do padrão, ordenadas. */
export const changedTimeCostKeys = (input: TimeCostsInput | undefined): string[] => {
  const costs = resolveTimeCosts(input);
  return TIME_COST_SETTINGS.filter((s) => getTimeCostValue(costs, s.key) !== s.defaultValue)
    .map((s) => s.key)
    .sort();
};

/** Identificador curto e estável dos custos completos: entra no perfil do provedor e na chave do cache da matriz. */
export const timeCostsId = (costs: TimeCosts): string => sha256(`time-costs-v1:${canonicalJsonStringify(costs)}`).slice(0, 12);

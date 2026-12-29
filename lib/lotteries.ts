export type LotteryId = "lotofacil" | "diadesorte" | "megasena";

export const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export type MonthName = (typeof MONTHS)[number];

export type SumBucketDef = {
  label: string;
  min?: number;
  max?: number;
};

export type LotteryTheme = {
  accent: string;
  accentDark: string;
  accentSoft: string;
  accentBorder: string;
  accentRgb: string;
  barSecondary: string;
};

export type LotteryConfig = {
  id: LotteryId;
  name: string;
  shortDesc: string;
  eyebrow: string;
  totalNumbers: number;
  drawSize: number;
  minBet: number;
  maxBet: number;
  gridCols: number;
  volanteCols: number;
  hasLuckyMonth: boolean;
  expectedSum: number;
  defaultSumMin: number;
  defaultSumMax: number;
  sumBuckets: SumBucketDef[];
  defaultEvenTarget: number;
  evenMin: number;
  evenMax: number;
  evenTolerance: number;
  defaultRepeatTarget: number;
  repeatMin: number;
  repeatMax: number;
  repeatTolerance: number;
  delayHighThreshold: number;
  caixaSlug: string;
  caixaDownloadModalidade: string;
  csvFilename: string;
  volanteDistributionHelp: string;
  theme: LotteryTheme;
};

export const LOTTERIES: Record<LotteryId, LotteryConfig> = {
  lotofacil: {
    id: "lotofacil",
    name: "Lotofácil",
    shortDesc: "25 dezenas · 15 sorteadas",
    eyebrow: "LOTERIAS • LOTOFÁCIL",
    totalNumbers: 25,
    drawSize: 15,
    minBet: 15,
    maxBet: 20,
    gridCols: 5,
    volanteCols: 5,
    hasLuckyMonth: false,
    expectedSum: 195,
    defaultSumMin: 150,
    defaultSumMax: 250,
    sumBuckets: [
      { label: "Até 170", max: 170 },
      { label: "171–190", min: 171, max: 190 },
      { label: "191–210", min: 191, max: 210 },
      { label: "211–230", min: 211, max: 230 },
      { label: "Acima de 230", min: 231 },
    ],
    defaultEvenTarget: 7,
    evenMin: 5,
    evenMax: 10,
    evenTolerance: 1,
    defaultRepeatTarget: 9,
    repeatMin: 5,
    repeatMax: 13,
    repeatTolerance: 2,
    delayHighThreshold: 5,
    caixaSlug: "lotofacil",
    caixaDownloadModalidade: "Lotofácil",
    csvFilename: "historico-lotofacil.csv",
    volanteDistributionHelp:
      "Favorece uma distribuição menos concentrada entre as cinco linhas e cinco colunas do volante (01 a 25).",
    theme: {
      accent: "#7564e8",
      accentDark: "#6251d3",
      accentSoft: "#f0edff",
      accentBorder: "#dcd6ff",
      accentRgb: "117, 100, 232",
      barSecondary: "#4b9bce",
    },
  },
  diadesorte: {
    id: "diadesorte",
    name: "Dia de Sorte",
    shortDesc: "31 dias · 7 + Mês",
    eyebrow: "LOTERIAS • DIA DE SORTE",
    totalNumbers: 31,
    drawSize: 7,
    minBet: 7,
    maxBet: 15,
    gridCols: 7,
    volanteCols: 10,
    hasLuckyMonth: true,
    expectedSum: 112,
    defaultSumMin: 65,
    defaultSumMax: 160,
    sumBuckets: [
      { label: "Até 85", max: 85 },
      { label: "86–105", min: 86, max: 105 },
      { label: "106–125", min: 106, max: 125 },
      { label: "126–145", min: 126, max: 145 },
      { label: "Acima de 145", min: 146 },
    ],
    defaultEvenTarget: 3,
    evenMin: 1,
    evenMax: 6,
    evenTolerance: 1,
    defaultRepeatTarget: 2,
    repeatMin: 0,
    repeatMax: 5,
    repeatTolerance: 1,
    delayHighThreshold: 8,
    caixaSlug: "diadesorte",
    caixaDownloadModalidade: "Dia de Sorte",
    csvFilename: "historico-dia-de-sorte.csv",
    volanteDistributionHelp:
      "Favorece uma distribuição equilibrada entre as faixas de dias do mês (início, meio e fim de 01 a 31) e colunas do volante.",
    theme: {
      accent: "#d48617",
      accentDark: "#b9720f",
      accentSoft: "#fff4e2",
      accentBorder: "#f5d7a4",
      accentRgb: "212, 134, 23",
      barSecondary: "#4b9bce",
    },
  },
  megasena: {
    id: "megasena",
    name: "Mega-Sena",
    shortDesc: "60 dezenas · 6 sorteadas",
    eyebrow: "LOTERIAS • MEGA-SENA",
    totalNumbers: 60,
    drawSize: 6,
    minBet: 6,
    maxBet: 15,
    gridCols: 10,
    volanteCols: 10,
    hasLuckyMonth: false,
    expectedSum: 183,
    defaultSumMin: 100,
    defaultSumMax: 265,
    sumBuckets: [
      { label: "Até 130", max: 130 },
      { label: "131–165", min: 131, max: 165 },
      { label: "166–200", min: 166, max: 200 },
      { label: "201–235", min: 201, max: 235 },
      { label: "Acima de 235", min: 236 },
    ],
    defaultEvenTarget: 3,
    evenMin: 1,
    evenMax: 5,
    evenTolerance: 1,
    defaultRepeatTarget: 1,
    repeatMin: 0,
    repeatMax: 3,
    repeatTolerance: 1,
    delayHighThreshold: 18,
    caixaSlug: "megasena",
    caixaDownloadModalidade: "Mega-Sena",
    csvFilename: "historico-mega-sena.csv",
    volanteDistributionHelp:
      "Favorece uma distribuição equilibrada entre as seis linhas (01–10 até 51–60) e os quadrantes do volante oficial.",
    theme: {
      accent: "#1c9a67",
      accentDark: "#157f54",
      accentSoft: "#e7f7f0",
      accentBorder: "#bce8d4",
      accentRgb: "28, 154, 103",
      barSecondary: "#4b9bce",
    },
  },
};

export const LOTTERY_LIST: LotteryConfig[] = [
  LOTTERIES.lotofacil,
  LOTTERIES.diadesorte,
  LOTTERIES.megasena,
];

export function isLotteryId(value: string | null | undefined): value is LotteryId {
  return value === "lotofacil" || value === "diadesorte" || value === "megasena";
}

const MONTH_LOOKUP = new Map<string, MonthName>(
  MONTHS.map((m) => [
    m
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, ""),
    m,
  ])
);

export function normalizeMonth(value: unknown): MonthName | undefined {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 12) {
    return MONTHS[value - 1];
  }
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const asNum = Number(trimmed);
  if (Number.isInteger(asNum) && asNum >= 1 && asNum <= 12) {
    return MONTHS[asNum - 1];
  }
  const normalized = trimmed
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return MONTH_LOOKUP.get(normalized);
}

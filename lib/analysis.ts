import { LotteryConfig, MONTHS, MonthName } from "./lotteries";

export type Draw = {
  concurso: number;
  data: string;
  dezenas: number[];
  mesSorte?: MonthName | null;
};

export type ApiData = {
  modalidade: string;
  concursos: Draw[];
  fonte: string;
  atualizadoEm: string;
  aviso?: string | null;
};

export type NumberStat = {
  dezena: number;
  ocorrencias: number;
  percentual: number;
  atraso: number;
};

export type MonthStat = {
  mes: MonthName;
  ocorrencias: number;
  percentual: number;
  atraso: number;
  ultimoConcurso: number | null;
};

export type AnalysisResult = {
  count: NumberStat[];
  sorted: NumberStat[];
  hot: NumberStat[];
  cold: NumberStat[];
  mostDelayed: NumberStat | null;
  parity: Record<number, number>;
  averageSum: number;
  averageRepeats: number;
  minSum: number;
  maxSum: number;
  sumBuckets: { label: string; count: number }[];
  repeatDistribution: { repetidas: string; concursos: number }[];
  recent: Draw[];
  pairs: [string, number][];
  triples: [string, number][];
  monthStats: MonthStat[];
  sortedMonths: MonthStat[];
  hotMonth: MonthStat | null;
  mostDelayedMonth: MonthStat | null;
};

export type GeneratorWeights = {
  historica: number;
  recente: number;
  atraso: number;
  paresTrios: number;
  paridade: number;
  soma: number;
  repeticao: number;
  distribuicao: number;
};

export type MonthStrategy = "equilibrado" | "frequentes" | "aleatorio" | MonthName;

export type GeneratorOptions = {
  amount: number;
  pickCount: number;
  evenTarget: number;
  repeatTarget: number;
  weights: GeneratorWeights;
  recentWindow: number;
  simulations: number;
  monthStrategy?: MonthStrategy;
};

export type GeneratedGame = {
  dezenas: number[];
  mesSorte?: MonthName;
};

export const DEFAULT_WEIGHTS: GeneratorWeights = {
  historica: 20,
  recente: 20,
  atraso: 5,
  paresTrios: 15,
  paridade: 10,
  soma: 10,
  repeticao: 10,
  distribuicao: 10,
};

export const fmt = (n: number) => String(n).padStart(2, "0");

export const fmtDate = (s: string) => {
  if (!s) return "—";
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[1]}/${m[2]}/${m[3]}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? s : parsed.toLocaleDateString("pt-BR");
};

const mean = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

export function analyzeDraws(draws: Draw[], config: LotteryConfig): AnalysisResult {
  const totalDraws = draws.length;
  const count: NumberStat[] = Array.from({ length: config.totalNumbers }, (_, i) => {
    const n = i + 1;
    let occurrences = 0;
    let lastIndex = -1;
    for (let idx = 0; idx < totalDraws; idx++) {
      if (draws[idx].dezenas.includes(n)) {
        occurrences++;
        if (lastIndex === -1) lastIndex = idx;
      }
    }
    return {
      dezena: n,
      ocorrencias: occurrences,
      percentual: totalDraws ? (occurrences / totalDraws) * 100 : 0,
      atraso: lastIndex < 0 ? totalDraws : lastIndex,
    };
  });

  const sorted = [...count].sort((a, b) => b.ocorrencias - a.ocorrencias || a.dezena - b.dezena);
  const cold = [...count].sort((a, b) => a.ocorrencias - b.ocorrencias || a.dezena - b.dezena).slice(0, 5);
  const mostDelayed = [...count].sort((a, b) => b.atraso - a.atraso || a.dezena - b.dezena)[0] ?? null;

  const parity: Record<number, number> = {};
  const sums: number[] = [];
  const pairs = new Map<string, number>();
  const triples = new Map<string, number>();

  for (const d of draws) {
    let evens = 0;
    let sum = 0;
    const nums = [...d.dezenas].sort((a, b) => a - b);
    for (let i = 0; i < nums.length; i++) {
      const ni = nums[i];
      if (ni % 2 === 0) evens++;
      sum += ni;
      for (let j = i + 1; j < nums.length; j++) {
        const nj = nums[j];
        const key = `${fmt(ni)}-${fmt(nj)}`;
        pairs.set(key, (pairs.get(key) || 0) + 1);
        for (let k = j + 1; k < nums.length; k++) {
          const tripleKey = `${fmt(ni)}-${fmt(nj)}-${fmt(nums[k])}`;
          triples.set(tripleKey, (triples.get(tripleKey) || 0) + 1);
        }
      }
    }
    parity[evens] = (parity[evens] || 0) + 1;
    sums.push(sum);
  }

  const repeatCounts: number[] = [];
  for (let i = 0; i < totalDraws - 1; i++) {
    const prevSet = new Set(draws[i + 1].dezenas);
    let rep = 0;
    for (const n of draws[i].dezenas) {
      if (prevSet.has(n)) rep++;
    }
    repeatCounts.push(rep);
  }

  const sumBuckets = config.sumBuckets.map((b) => ({
    label: b.label,
    count: sums.filter((v) => (b.min === undefined || v >= b.min) && (b.max === undefined || v <= b.max)).length,
  }));

  const repeatMap: Record<number, number> = {};
  for (const value of repeatCounts) {
    repeatMap[value] = (repeatMap[value] || 0) + 1;
  }
  const repeatDistribution = Object.entries(repeatMap)
    .map(([repetidas, concursos]) => ({
      repetidas: `${repetidas} ${Number(repetidas) === 1 ? "repetida" : "repetidas"}`,
      concursos,
    }))
    .sort((a, b) => Number(a.repetidas.split(" ")[0]) - Number(b.repetidas.split(" ")[0]));

  let monthStats: MonthStat[] = [];
  let sortedMonths: MonthStat[] = [];
  let hotMonth: MonthStat | null = null;
  let mostDelayedMonth: MonthStat | null = null;

  if (config.hasLuckyMonth) {
    const drawsWithMonth = draws.filter((d) => Boolean(d.mesSorte));
    const totalMonthDraws = drawsWithMonth.length;
    monthStats = MONTHS.map((mes) => {
      let occurrences = 0;
      let lastIndex = -1;
      let ultimoConcurso: number | null = null;
      for (let idx = 0; idx < totalMonthDraws; idx++) {
        if (drawsWithMonth[idx].mesSorte === mes) {
          occurrences++;
          if (lastIndex === -1) {
            lastIndex = idx;
            ultimoConcurso = drawsWithMonth[idx].concurso;
          }
        }
      }
      return {
        mes,
        ocorrencias: occurrences,
        percentual: totalMonthDraws ? (occurrences / totalMonthDraws) * 100 : 0,
        atraso: lastIndex < 0 ? totalMonthDraws : lastIndex,
        ultimoConcurso,
      };
    });
    sortedMonths = [...monthStats].sort((a, b) => b.ocorrencias - a.ocorrencias);
    hotMonth = sortedMonths[0] ?? null;
    mostDelayedMonth = [...monthStats].sort((a, b) => b.atraso - a.atraso)[0] ?? null;
  }

  return {
    count,
    sorted,
    hot: sorted.slice(0, 5),
    cold,
    mostDelayed,
    parity,
    averageSum: mean(sums),
    averageRepeats: mean(repeatCounts),
    minSum: sums.length ? Math.min(...sums) : 0,
    maxSum: sums.length ? Math.max(...sums) : 0,
    sumBuckets,
    repeatDistribution,
    recent: draws.slice(0, 100),
    pairs: [...pairs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
    triples: [...triples.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
    monthStats,
    sortedMonths,
    hotMonth,
    mostDelayedMonth,
  };
}

function computeVolanteDistributionScore(selected: number[], config: LotteryConfig): number {
  const pickCount = selected.length;
  const cols = config.volanteCols;
  const numRows = Math.ceil(config.totalNumbers / cols);

  if (config.id === "lotofacil") {
    const rows = Array(numRows).fill(0);
    const colCounts = Array(cols).fill(0);
    for (const n of selected) {
      rows[Math.floor((n - 1) / cols)]++;
      colCounts[(n - 1) % cols]++;
    }
    const expRow = pickCount / numRows;
    const expCol = pickCount / cols;
    const rowDev = mean(rows.map((v) => Math.abs(v - expRow)));
    const colDev = mean(colCounts.map((v) => Math.abs(v - expCol)));
    return Math.max(0, 1 - (rowDev + colDev) / Math.max(expRow + expCol, 1));
  }

  if (config.id === "megasena") {
    // 6 rows (01-10..51-60) + 4 quadrants (top/bottom x left/right)
    const rows = Array(6).fill(0);
    const quads = [0, 0, 0, 0];
    for (const n of selected) {
      const r = Math.floor((n - 1) / 10);
      const c = (n - 1) % 10;
      rows[r]++;
      const q = (r < 3 ? 0 : 2) + (c < 5 ? 0 : 1);
      quads[q]++;
    }
    const expRow = pickCount / 6;
    const expQuad = pickCount / 4;
    const rowDev = mean(rows.map((v) => Math.abs(v - expRow)));
    const quadDev = mean(quads.map((v) => Math.abs(v - expQuad)));
    return Math.max(0, 1 - (rowDev / Math.max(expRow, 1) + quadDev / Math.max(expQuad, 1)) / 2);
  }

  // Dia de Sorte: 4 bands of days (01-08, 09-16, 17-24, 25-31) + final digits spread
  const bands = [0, 0, 0, 0];
  const decades = [0, 0, 0];
  for (const n of selected) {
    const band = Math.min(3, Math.floor((n - 1) / 8));
    bands[band]++;
    const dec = n <= 10 ? 0 : n <= 20 ? 1 : 2;
    decades[dec]++;
  }
  const expBand = pickCount / 4;
  const expDec = pickCount / 3;
  const bandDev = mean(bands.map((v) => Math.abs(v - expBand)));
  const decDev = mean(decades.map((v) => Math.abs(v - expDec)));
  return Math.max(0, 1 - (bandDev / Math.max(expBand, 1) + decDev / Math.max(expDec, 1)) / 2);
}

function pickLuckyMonths(
  draws: Draw[],
  stats: AnalysisResult,
  amount: number,
  weights: GeneratorWeights,
  recentWindow: number,
  strategy: MonthStrategy
): MonthName[] {
  if (MONTHS.includes(strategy as MonthName)) {
    return Array(amount).fill(strategy as MonthName);
  }
  if (strategy === "aleatorio") {
    return Array.from({ length: amount }, () => MONTHS[Math.floor(Math.random() * MONTHS.length)]);
  }
  if (strategy === "frequentes") {
    const top = stats.sortedMonths.length ? stats.sortedMonths : MONTHS.map((mes) => ({ mes, ocorrencias: 1, percentual: 8.3, atraso: 0, ultimoConcurso: null }));
    return Array.from({ length: amount }, (_, i) => top[i % Math.min(5, top.length)].mes);
  }

  // Equilibrado: ponderado por frequência histórica, recente e atraso
  const recent = draws.slice(0, recentWindow).filter((d) => Boolean(d.mesSorte));
  const maxHist = Math.max(1, ...stats.monthStats.map((m) => m.ocorrencias));
  const maxDelay = Math.max(1, ...stats.monthStats.map((m) => m.atraso));
  const recentCounts = new Map<MonthName, number>();
  for (const d of recent) {
    if (d.mesSorte) recentCounts.set(d.mesSorte, (recentCounts.get(d.mesSorte) || 0) + 1);
  }
  const maxRecent = Math.max(1, ...recentCounts.values());
  const wSum = Math.max(weights.historica + weights.recente + weights.atraso, 1);

  const monthWeights = MONTHS.map((mes) => {
    const item = stats.monthStats.find((m) => m.mes === mes);
    const hist = (item?.ocorrencias ?? 0) / maxHist;
    const rec = (recentCounts.get(mes) ?? 0) / maxRecent;
    const del = (item?.atraso ?? 0) / maxDelay;
    return {
      mes,
      weight: Math.max(0.08, (weights.historica * hist + weights.recente * rec + weights.atraso * del) / wSum),
    };
  });

  const result: MonthName[] = [];
  for (let i = 0; i < amount; i++) {
    const total = monthWeights.reduce((acc, m) => acc + m.weight, 0);
    let r = Math.random() * total;
    let chosen = monthWeights[0].mes;
    for (const m of monthWeights) {
      r -= m.weight;
      if (r <= 0) {
        chosen = m.mes;
        break;
      }
    }
    result.push(chosen);
  }
  return result;
}

export function buildGames(
  draws: Draw[],
  config: LotteryConfig,
  options: GeneratorOptions
): GeneratedGame[] {
  const {
    amount,
    pickCount,
    evenTarget,
    repeatTarget,
    weights,
    recentWindow,
    simulations,
    monthStrategy = "equilibrado",
  } = options;

  const stats = analyzeDraws(draws, config);
  const last = draws[0]?.dezenas ?? [];
  const lastSet = new Set(last);
  const recent = draws.slice(0, recentWindow);
  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0) || 1;

  const pairCounts = new Map<string, number>();
  const tripleCounts = new Map<string, number>();
  for (const draw of draws) {
    const nums = [...draw.dezenas].sort((a, b) => a - b);
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        const key = `${nums[i]}-${nums[j]}`;
        pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
        for (let k = j + 1; k < nums.length; k++) {
          const tri = `${nums[i]}-${nums[j]}-${nums[k]}`;
          tripleCounts.set(tri, (tripleCounts.get(tri) || 0) + 1);
        }
      }
    }
  }

  let maxPair = 1;
  for (const v of pairCounts.values()) if (v > maxPair) maxPair = v;
  let maxTriple = 1;
  for (const v of tripleCounts.values()) if (v > maxTriple) maxTriple = v;

  const recentFreqMap = Array(config.totalNumbers + 1).fill(0);
  for (const d of recent) {
    for (const n of d.dezenas) {
      if (n >= 1 && n <= config.totalNumbers) recentFreqMap[n]++;
    }
  }

  const maxHistOcc = Math.max(1, ...stats.count.map((c) => c.ocorrencias));
  const maxRecentOcc = Math.max(1, ...recentFreqMap);
  const maxDelay = Math.max(1, ...stats.count.map((c) => c.atraso));

  const numberWeights = stats.count.map((item) => {
    const historical = item.ocorrencias / maxHistOcc;
    const recentFreq = recentFreqMap[item.dezena] / maxRecentOcc;
    // Atraso é apenas uma descrição histórica; não representa vantagem preditiva.
    const delay = item.atraso / maxDelay;
    return Math.max(
      0.08,
      (weights.historica * historical + weights.recente * recentFreq + weights.atraso * delay) /
        Math.max(weights.historica + weights.recente + weights.atraso, 1)
    );
  });

  const scaleFactor = pickCount / config.drawSize;
  const targetSum = (stats.averageSum || config.expectedSum) * scaleFactor;
  const sumMin = Math.round(config.defaultSumMin * scaleFactor);
  const sumMax = Math.round(config.defaultSumMax * scaleFactor);
  const sumHalfSpan = Math.max((sumMax - sumMin) / 2, 25);

  const strictCandidates: { nums: number[]; score: number }[] = [];
  const relaxedCandidates: { nums: number[]; score: number }[] = [];
  const attempts = Math.max(simulations, amount * 150);

  for (let attempt = 0; attempt < attempts; attempt++) {
    const pool = Array.from({ length: config.totalNumbers }, (_, i) => i + 1);
    const selected: number[] = [];
    let poolTotal = pool.reduce((sum, n) => sum + numberWeights[n - 1], 0);

    while (selected.length < pickCount) {
      let r = Math.random() * poolTotal;
      let chosenIdx = 0;
      for (let idx = 0; idx < pool.length; idx++) {
        r -= numberWeights[pool[idx] - 1];
        if (r <= 0) {
          chosenIdx = idx;
          break;
        }
      }
      const chosen = pool[chosenIdx];
      selected.push(chosen);
      poolTotal -= numberWeights[chosen - 1];
      pool.splice(chosenIdx, 1);
    }

    selected.sort((a, b) => a - b);
    let evens = 0;
    let repeats = 0;
    let sum = 0;
    for (const n of selected) {
      if (n % 2 === 0) evens++;
      if (lastSet.has(n)) repeats++;
      sum += n;
    }

    const passesStrict =
      Math.abs(evens - evenTarget) <= config.evenTolerance &&
      Math.abs(repeats - repeatTarget) <= config.repeatTolerance &&
      sum >= sumMin &&
      sum <= sumMax;

    const passesRelaxed =
      Math.abs(evens - evenTarget) <= config.evenTolerance + 1 &&
      Math.abs(repeats - repeatTarget) <= config.repeatTolerance + 1;

    if (!passesStrict && (!passesRelaxed || relaxedCandidates.length >= amount * 25)) continue;

    let pairSum = 0;
    let pairCount = 0;
    let tripleSum = 0;
    let tripleCount = 0;
    for (let i = 0; i < selected.length; i++) {
      for (let j = i + 1; j < selected.length; j++) {
        pairSum += (pairCounts.get(`${selected[i]}-${selected[j]}`) || 0) / maxPair;
        pairCount++;
        for (let k = j + 1; k < selected.length; k++) {
          tripleSum += (tripleCounts.get(`${selected[i]}-${selected[j]}-${selected[k]}`) || 0) / maxTriple;
          tripleCount++;
        }
      }
    }
    const pairTripleScore =
      ((pairCount ? pairSum / pairCount : 0) + (tripleCount ? tripleSum / tripleCount : 0)) / 2;

    const histScore = mean(selected.map((n) => stats.count[n - 1].ocorrencias / maxHistOcc));
    const recentScore = mean(selected.map((n) => recentFreqMap[n] / maxRecentOcc));
    const delayScore = mean(selected.map((n) => stats.count[n - 1].atraso / maxDelay));
    const parityScore = 1 - Math.min(Math.abs(evens - evenTarget) / Math.max(pickCount / 2, 2), 1);
    const sumScore = 1 - Math.min(Math.abs(sum - targetSum) / sumHalfSpan, 1);
    const repeatScore = 1 - Math.min(Math.abs(repeats - repeatTarget) / Math.max(pickCount / 3, 2), 1);
    const distributionScore = computeVolanteDistributionScore(selected, config);

    const components: [number, number][] = [
      [weights.historica, Math.min(histScore, 1)],
      [weights.recente, Math.min(recentScore, 1)],
      [weights.atraso, Math.min(delayScore, 1)],
      [weights.paresTrios, Math.min(pairTripleScore, 1)],
      [weights.paridade, Math.max(0, parityScore)],
      [weights.soma, Math.max(0, sumScore)],
      [weights.repeticao, Math.max(0, repeatScore)],
      [weights.distribuicao, Math.max(0, distributionScore)],
    ];
    const score = components.reduce((acc, [weight, value]) => acc + weight * value, 0) / totalWeight;

    if (passesStrict) {
      strictCandidates.push({ nums: selected, score });
    } else {
      relaxedCandidates.push({ nums: selected, score: score * 0.85 });
    }
  }

  strictCandidates.sort((a, b) => b.score - a.score);
  relaxedCandidates.sort((a, b) => b.score - a.score);

  const minDiff = Math.min(3, Math.max(2, Math.ceil(pickCount * 0.25)));
  const maxCommon = Math.max(1, pickCount - minDiff);

  const picked: number[][] = [];
  const seen = new Set<string>();

  const collect = (list: { nums: number[]; score: number }[], enforceDiversity: boolean) => {
    for (const candidate of list) {
      if (picked.length === amount) break;
      const key = candidate.nums.join(",");
      if (seen.has(key)) continue;
      if (
        enforceDiversity &&
        picked.some((game) => game.filter((n) => candidate.nums.includes(n)).length > maxCommon)
      ) {
        continue;
      }
      picked.push(candidate.nums);
      seen.add(key);
    }
  };

  collect(strictCandidates, true);
  if (picked.length < amount) collect(relaxedCandidates, true);
  if (picked.length < amount) collect(strictCandidates, false);
  if (picked.length < amount) collect(relaxedCandidates, false);

  const luckyMonths = config.hasLuckyMonth
    ? pickLuckyMonths(draws, stats, picked.length, weights, recentWindow, monthStrategy)
    : [];

  return picked.map((dezenas, idx) => ({
    dezenas,
    mesSorte: config.hasLuckyMonth ? luckyMonths[idx] : undefined,
  }));
}

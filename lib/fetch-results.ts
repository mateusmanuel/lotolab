import { ApiData, Draw } from "./analysis";
import { LOTTERIES, LotteryConfig, LotteryId, normalizeMonth } from "./lotteries";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

type LoteriasApiItem = {
  concurso?: number | string;
  data?: string;
  dezenas?: (string | number)[];
  mesSorte?: string | null;
};

type CaixaLatestPayload = {
  numero?: number;
  dataApuracao?: string;
  listaDezenas?: string[];
  nomeTimeCoracaoMesSorte?: string;
};

function parseLoteriasApiJson(items: unknown, config: LotteryConfig): Draw[] {
  if (!Array.isArray(items)) throw new Error("Formato histórico inválido.");
  return (items as LoteriasApiItem[])
    .map((item) => {
      const dezenas = Array.isArray(item.dezenas)
        ? item.dezenas
            .map(Number)
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= config.totalNumbers)
            .sort((a, b) => a - b)
        : [];
      const draw: Draw = {
        concurso: Number(item.concurso ?? 0),
        data: String(item.data ?? ""),
        dezenas,
      };
      if (config.hasLuckyMonth) {
        draw.mesSorte = normalizeMonth(item.mesSorte) ?? null;
      }
      return draw;
    })
    .filter((d) => d.concurso > 0 && d.dezenas.length === config.drawSize);
}

function parseCaixaLatest(payload: CaixaLatestPayload | null, config: LotteryConfig): Draw | null {
  if (!payload || typeof payload.numero !== "number" || !Array.isArray(payload.listaDezenas)) {
    return null;
  }
  const dezenas = payload.listaDezenas
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= config.totalNumbers)
    .sort((a, b) => a - b);
  if (dezenas.length !== config.drawSize) return null;
  const draw: Draw = {
    concurso: payload.numero,
    data: String(payload.dataApuracao ?? ""),
    dezenas,
  };
  if (config.hasLuckyMonth) {
    draw.mesSorte = normalizeMonth(payload.nomeTimeCoracaoMesSorte) ?? null;
  }
  return draw;
}

function mergeDraws(base: Draw[], extra: Draw | null): Draw[] {
  const byContest = new Map<number, Draw>();
  for (const d of base) byContest.set(d.concurso, d);
  if (extra && !byContest.has(extra.concurso)) {
    byContest.set(extra.concurso, extra);
  }
  return [...byContest.values()].sort((a, b) => b.concurso - a.concurso);
}

async function fetchStaticSnapshot(lotteryId: LotteryId): Promise<ApiData | null> {
  try {
    const res = await fetch(`${BASE_PATH}/data/${lotteryId}.json`, { cache: "no-cache" });
    if (!res.ok) return null;
    const json = (await res.json()) as ApiData;
    if (!Array.isArray(json.concursos) || !json.concursos.length) return null;
    return json;
  } catch {
    return null;
  }
}

async function fetchCaixaLatest(config: LotteryConfig): Promise<Draw | null> {
  try {
    const res = await fetch(
      `https://servicebus2.caixa.gov.br/portaldeloterias/api/${config.caixaSlug}`,
      { cache: "no-store", signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) return null;
    return parseCaixaLatest((await res.json()) as CaixaLatestPayload, config);
  } catch {
    return null;
  }
}

async function fetchLiveHistory(config: LotteryConfig): Promise<Draw[] | null> {
  try {
    const res = await fetch(
      `https://loteriascaixa-api.herokuapp.com/api/${config.caixaSlug}`,
      { cache: "no-store", signal: AbortSignal.timeout(15000) }
    );
    if (!res.ok) return null;
    const draws = parseLoteriasApiJson(await res.json(), config);
    return draws.length ? draws : null;
  } catch {
    return null;
  }
}

export async function fetchLotteryResults(
  lotteryId: LotteryId,
  forceRefresh = false
): Promise<ApiData> {
  const config = LOTTERIES[lotteryId];

  // Carrega snapshot estático (instantâneo no GitHub Pages) e consulta último sorteio da CAIXA em paralelo
  const [snapshot, latestCaixa] = await Promise.all([
    forceRefresh ? Promise.resolve(null) : fetchStaticSnapshot(lotteryId),
    fetchCaixaLatest(config),
  ]);

  // Se o snapshot já está atualizado (ou apenas 1 concurso atrás da CAIXA), retorna imediatamente!
  if (snapshot && snapshot.concursos.length > 0) {
    const snapshotTop = snapshot.concursos[0].concurso;
    const gap = latestCaixa ? latestCaixa.concurso - snapshotTop : 0;

    if (gap <= 1) {
      const merged = mergeDraws(snapshot.concursos, latestCaixa);
      return {
        ...snapshot,
        concursos: merged,
        fonte: latestCaixa
          ? "Base histórica (Loterias CAIXA) + sincronização ao vivo CAIXA"
          : snapshot.fonte,
        atualizadoEm: latestCaixa ? new Date().toISOString() : snapshot.atualizadoEm,
        aviso: null,
      };
    }
  }

  // Caso forceRefresh, sem snapshot ou snapshot >1 concurso atrás: busca histórico completo ao vivo
  const liveHistory = await fetchLiveHistory(config);
  if (liveHistory && liveHistory.length > 0) {
    const merged = mergeDraws(liveHistory, latestCaixa);
    return {
      modalidade: lotteryId,
      concursos: merged,
      fonte: latestCaixa
        ? "Base histórica ao vivo (Loterias CAIXA) + último concurso CAIXA"
        : "Base histórica ao vivo (Loterias CAIXA)",
      atualizadoEm: new Date().toISOString(),
      aviso: null,
    };
  }

  // Fallback final: snapshot estático (caso exista) mesmo em forceRefresh
  const fallbackSnapshot = snapshot ?? (await fetchStaticSnapshot(lotteryId));
  if (fallbackSnapshot && fallbackSnapshot.concursos.length > 0) {
    const merged = mergeDraws(fallbackSnapshot.concursos, latestCaixa);
    return {
      ...fallbackSnapshot,
      concursos: merged,
      aviso:
        "Não foi possível consultar a API ao vivo agora; exibindo a base histórica armazenada no site.",
    };
  }

  throw new Error(`Não foi possível carregar os resultados da ${config.name} neste momento.`);
}

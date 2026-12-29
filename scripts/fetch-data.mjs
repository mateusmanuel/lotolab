import fs from "node:fs/promises";
import path from "node:path";
import * as XLSX from "xlsx";

const MONTHS = [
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
];

const MONTH_LOOKUP = new Map(
  MONTHS.map((m) => [
    m
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, ""),
    m,
  ])
);

function normalizeMonth(value) {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 12) {
    return MONTHS[value - 1];
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const asNum = Number(trimmed);
  if (Number.isInteger(asNum) && asNum >= 1 && asNum <= 12) return MONTHS[asNum - 1];
  const norm = trimmed
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return MONTH_LOOKUP.get(norm) ?? null;
}

function normalizeDate(value) {
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "");
}

const LOTTERIES = [
  {
    id: "lotofacil",
    slug: "lotofacil",
    downloadName: "Lotofácil",
    totalNumbers: 25,
    drawSize: 15,
    hasLuckyMonth: false,
    fallbackCsv:
      "https://raw.githubusercontent.com/heldersontuc-collab/lotofacil-data/main/data/lotofacil.csv",
  },
  {
    id: "diadesorte",
    slug: "diadesorte",
    downloadName: "Dia de Sorte",
    totalNumbers: 31,
    drawSize: 7,
    hasLuckyMonth: true,
    fallbackCsv: null,
  },
  {
    id: "megasena",
    slug: "megasena",
    downloadName: "Mega-Sena",
    totalNumbers: 60,
    drawSize: 6,
    hasLuckyMonth: false,
    fallbackCsv: null,
  },
];

function parseLoteriasApi(items, cfg) {
  if (!Array.isArray(items)) throw new Error("Resposta histórica inválida.");
  return items
    .map((item) => {
      const dezenas = Array.isArray(item.dezenas)
        ? item.dezenas
            .map(Number)
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= cfg.totalNumbers)
            .sort((a, b) => a - b)
        : [];
      const draw = {
        concurso: Number(item.concurso ?? 0),
        data: normalizeDate(item.data ?? ""),
        dezenas,
      };
      if (cfg.hasLuckyMonth) draw.mesSorte = normalizeMonth(item.mesSorte);
      return draw;
    })
    .filter((d) => d.concurso > 0 && d.dezenas.length === cfg.drawSize);
}

function parseCaixaWorkbook(buffer, cfg) {
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  return rows
    .map((row) => {
      const keys = Object.keys(row);
      const find = (prefix) =>
        keys.find((k) => k.toLowerCase().replace(/[^a-z0-9]/g, "").startsWith(prefix));
      const contestKey = find("concurso");
      const dateKey = keys.find((k) => k.toLowerCase().includes("data"));
      const monthKey = cfg.hasLuckyMonth
        ? keys.find((k) => {
            const norm = k
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "");
            return norm.includes("mes") && norm.includes("sorte");
          })
        : undefined;
      const dezenas = Array.from({ length: cfg.drawSize }, (_, i) => {
        const key = keys.find((k) => new RegExp(`^bola\\s*${i + 1}$`, "i").test(k.trim()));
        return Number(key ? row[key] : NaN);
      })
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= cfg.totalNumbers)
        .sort((a, b) => a - b);

      const draw = {
        concurso: Number(contestKey ? row[contestKey] : 0),
        data: normalizeDate(dateKey ? row[dateKey] : ""),
        dezenas,
      };
      if (cfg.hasLuckyMonth && monthKey) draw.mesSorte = normalizeMonth(row[monthKey]);
      return draw;
    })
    .filter((d) => d.concurso > 0 && d.dezenas.length === cfg.drawSize);
}

function parseLotofacilCsv(csv) {
  const lines = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  if (lines.length < 2) throw new Error("Arquivo CSV vazio.");
  const headers = lines[0].split(",").map((x) => x.trim().toLowerCase());
  const contestIndex = headers.indexOf("concurso");
  const dateIndex = headers.indexOf("data");
  const ballIndexes = Array.from({ length: 15 }, (_, i) => headers.indexOf(`d${i + 1}`));
  if (contestIndex < 0 || ballIndexes.some((i) => i < 0)) throw new Error("CSV inesperado.");
  return lines
    .slice(1)
    .map((line) => {
      const cols = line.split(",");
      return {
        concurso: Number(cols[contestIndex]),
        data: cols[dateIndex] ?? "",
        dezenas: ballIndexes
          .map((i) => Number(cols[i]))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 25)
          .sort((a, b) => a - b),
      };
    })
    .filter((d) => d.concurso > 0 && d.dezenas.length === 15);
}

async function fetchOne(cfg, outDir) {
  let draws = [];
  let source = "";

  try {
    const res = await fetch(`https://loteriascaixa-api.herokuapp.com/api/${cfg.slug}`, {
      headers: { "User-Agent": "Mozilla/5.0 LotoLab/2.0", Accept: "application/json" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    draws = parseLoteriasApi(await res.json(), cfg);
    source = "Base histórica consolidada (Loterias CAIXA)";
  } catch (err) {
    console.warn(`[${cfg.id}] Histórico JSON falhou: ${err.message}`);
  }

  if (!draws.length) {
    try {
      const url = `https://servicebus2.caixa.gov.br/portaldeloterias/api/resultados/download?modalidade=${encodeURIComponent(cfg.downloadName)}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 LotoLab/2.0",
          Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,*/*",
        },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      draws = parseCaixaWorkbook(await res.arrayBuffer(), cfg);
      source = "Planilha oficial da CAIXA";
    } catch (err) {
      console.warn(`[${cfg.id}] CAIXA XLSX falhou: ${err.message}`);
    }
  }

  if (!draws.length && cfg.fallbackCsv) {
    try {
      const res = await fetch(cfg.fallbackCsv, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      draws = parseLotofacilCsv(await res.text());
      source = "Base histórica alternativa (CAIXA)";
    } catch (err) {
      console.warn(`[${cfg.id}] CSV fallback falhou: ${err.message}`);
    }
  }

  if (!draws.length) {
    console.warn(`[${cfg.id}] Mantendo snapshot existente (se houver).`);
    return;
  }

  const byContest = new Map(draws.map((d) => [d.concurso, d]));

  try {
    const res = await fetch(`https://servicebus2.caixa.gov.br/portaldeloterias/api/${cfg.slug}`, {
      headers: { "User-Agent": "Mozilla/5.0 LotoLab/2.0", Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      const latest = await res.json();
      if (latest && typeof latest.numero === "number" && Array.isArray(latest.listaDezenas)) {
        const dezenas = latest.listaDezenas
          .map(Number)
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= cfg.totalNumbers)
          .sort((a, b) => a - b);
        if (dezenas.length === cfg.drawSize && !byContest.has(latest.numero)) {
          const draw = {
            concurso: latest.numero,
            data: normalizeDate(latest.dataApuracao ?? ""),
            dezenas,
          };
          if (cfg.hasLuckyMonth) draw.mesSorte = normalizeMonth(latest.nomeTimeCoracaoMesSorte);
          byContest.set(draw.concurso, draw);
        }
        source = `${source} + CAIXA`;
      }
    }
  } catch {
    // Segue com o histórico principal
  }

  const sorted = [...byContest.values()].sort((a, b) => b.concurso - a.concurso);
  const payload = {
    modalidade: cfg.id,
    concursos: sorted,
    fonte: source,
    atualizadoEm: new Date().toISOString(),
    aviso: null,
  };

  const outFile = path.join(outDir, `${cfg.id}.json`);
  await fs.writeFile(outFile, JSON.stringify(payload), "utf8");
  console.log(`[${cfg.id}] Salvo ${sorted.length} concursos (último: #${sorted[0]?.concurso}) em ${outFile}`);
}

async function main() {
  const outDir = path.join(process.cwd(), "public", "data");
  await fs.mkdir(outDir, { recursive: true });
  await Promise.all(LOTTERIES.map((cfg) => fetchOne(cfg, outDir)));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

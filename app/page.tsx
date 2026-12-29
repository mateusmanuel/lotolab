"use client";

import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Download,
  Dices,
  Filter,
  Flame,
  Info,
  RefreshCw,
  Smartphone,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  WifiOff,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  analyzeDraws,
  ApiData,
  buildGames,
  DEFAULT_WEIGHTS,
  fmt,
  fmtDate,
  GeneratedGame,
  GeneratorWeights,
  MonthStrategy,
} from "@/lib/analysis";
import { fetchLotteryResults } from "@/lib/fetch-results";
import {
  isLotteryId,
  LOTTERIES,
  LOTTERY_LIST,
  LotteryId,
  MONTHS,
} from "@/lib/lotteries";

type TabId = "visao-geral" | "estatisticas" | "frequencia" | "gerador" | "historico";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

const NAV_ITEMS: { id: TabId; label: string; Icon: typeof BarChart3 }[] = [
  { id: "visao-geral", label: "Visão geral", Icon: BarChart3 },
  { id: "estatisticas", label: "Estatísticas", Icon: TrendingUp },
  { id: "frequencia", label: "Frequência", Icon: Activity },
  { id: "gerador", label: "Gerador de jogos", Icon: Dices },
  { id: "historico", label: "Histórico", Icon: CalendarDays },
];

export default function Home() {
  const [lotteryId, setLotteryId] = useState<LotteryId>("lotofacil");
  const [dataByLottery, setDataByLottery] = useState<Partial<Record<LotteryId, ApiData>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("todos");
  const [tab, setTab] = useState<TabId>("visao-geral");

  const config = LOTTERIES[lotteryId];
  const data = dataByLottery[lotteryId] ?? null;

  const [amount, setAmount] = useState(5);
  const [pickCount, setPickCount] = useState(config.drawSize);
  const [weights, setWeights] = useState<GeneratorWeights>(DEFAULT_WEIGHTS);
  const [recentWindow, setRecentWindow] = useState(50);
  const [simulations, setSimulations] = useState(10000);
  const [evenTarget, setEvenTarget] = useState(config.defaultEvenTarget);
  const [repeatTarget, setRepeatTarget] = useState(config.defaultRepeatTarget);
  const [monthStrategy, setMonthStrategy] = useState<MonthStrategy>("equilibrado");
  const [games, setGames] = useState<GeneratedGame[]>([]);
  const [copied, setCopied] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const dataRef = useRef(dataByLottery);
  dataRef.current = dataByLottery;

  // Registra Service Worker (PWA), detecta prompt de instalação e monitora status offline
  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOffline(!navigator.onLine);
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    if ("serviceWorker" in navigator) {
      const swUrl = `${BASE_PATH}/sw.js`;
      const swScope = `${BASE_PATH}/`;
      navigator.serviceWorker.register(swUrl, { scope: swScope }).catch(() => {
        // Registro opcional — o app segue funcionando normalmente sem SW.
      });
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const triggerInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") setInstallPrompt(null);
  };

  // Inicializa modalidade a partir do parâmetro de URL (?jogo=diadesorte|megasena|lotofacil)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("jogo");
    if (isLotteryId(param) && param !== "lotofacil") {
      const nextCfg = LOTTERIES[param];
      setLotteryId(param);
      setPickCount(nextCfg.drawSize);
      setEvenTarget(nextCfg.defaultEvenTarget);
      setRepeatTarget(nextCfg.defaultRepeatTarget);
    }
  }, []);

  const load = useCallback(async (targetId: LotteryId, forceRefresh = false) => {
    setLoading(true);
    setError("");
    try {
      const json = await fetchLotteryResults(targetId, forceRefresh);
      setDataByLottery((prev) => ({ ...prev, [targetId]: json }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (dataRef.current[lotteryId]) {
      setError("");
      setLoading(false);
      return;
    }
    load(lotteryId, false);
  }, [lotteryId, load]);

  const selectLottery = (nextId: LotteryId) => {
    if (nextId === lotteryId) return;
    const nextCfg = LOTTERIES[nextId];
    setLotteryId(nextId);
    setPickCount(nextCfg.drawSize);
    setEvenTarget(nextCfg.defaultEvenTarget);
    setRepeatTarget(nextCfg.defaultRepeatTarget);
    setMonthStrategy("equilibrado");
    setGames([]);
    setCopied(false);
    setError("");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("jogo", nextId);
      window.history.replaceState({}, "", url.toString());
    }
  };

  const handlePickCountChange = (nextPick: number) => {
    const clamped = Math.max(config.minBet, Math.min(config.maxBet, nextPick));
    setPickCount(clamped);
    const maxEven = Math.min(clamped - 1, Math.floor(config.totalNumbers / 2));
    const minEven = Math.max(1, clamped - Math.ceil(config.totalNumbers / 2));
    const expectedEven = Math.round((clamped * Math.floor(config.totalNumbers / 2)) / config.totalNumbers);
    setEvenTarget(Math.max(minEven, Math.min(maxEven, expectedEven)));
    const expectedRep = Math.round((clamped * config.drawSize) / config.totalNumbers);
    setRepeatTarget(Math.max(0, Math.min(config.drawSize, expectedRep)));
  };

  const allDraws = data?.concursos ?? [];
  const draws = useMemo(() => {
    if (period === "50") return allDraws.slice(0, 50);
    if (period === "100") return allDraws.slice(0, 100);
    if (period === "200") return allDraws.slice(0, 200);
    return allDraws;
  }, [allDraws, period]);

  const stats = useMemo(() => analyzeDraws(draws, config), [draws, config]);
  const latest = allDraws[0];

  const evenSliderMin =
    pickCount === config.drawSize
      ? config.evenMin
      : Math.max(1, Math.floor(pickCount * 0.25));
  const evenSliderMax =
    pickCount === config.drawSize
      ? config.evenMax
      : Math.min(pickCount - 1, Math.ceil(pickCount * 0.75));

  const repeatSliderMin = pickCount === config.drawSize ? config.repeatMin : 0;
  const repeatSliderMax =
    pickCount === config.drawSize
      ? config.repeatMax
      : Math.min(config.drawSize, Math.max(3, Math.ceil((pickCount * config.drawSize) / config.totalNumbers) + 3));

  const generate = () => {
    setGames(
      buildGames(draws, config, {
        amount,
        pickCount,
        evenTarget,
        repeatTarget,
        weights,
        recentWindow,
        simulations,
        monthStrategy,
      })
    );
    setCopied(false);
  };

  const updateWeight = (key: keyof GeneratorWeights, value: number) =>
    setWeights((current) => ({ ...current, [key]: value }));

  const weightTotal = Object.values(weights).reduce((a, b) => a + b, 0);

  const exportCsv = () => {
    const header = config.hasLuckyMonth
      ? "Concurso;Data;Dezenas;Mês da Sorte"
      : "Concurso;Data;Dezenas";
    const rows = allDraws.map((d) =>
      config.hasLuckyMonth
        ? `${d.concurso};${fmtDate(d.data)};"${d.dezenas.map(fmt).join(" ")}";"${d.mesSorte ?? ""}"`
        : `${d.concurso};${fmtDate(d.data)};"${d.dezenas.map(fmt).join(" ")}"`
    );
    const blob = new Blob(["\uFEFF" + [header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = config.csvFilename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyGames = async () => {
    const text = games
      .map((g, i) => {
        const base = `Jogo ${fmt(i + 1)}: ${g.dezenas.map(fmt).join(" ")}`;
        return g.mesSorte ? `${base} | Mês da Sorte: ${g.mesSorte}` : base;
      })
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const themeVars = {
    "--accent": config.theme.accent,
    "--accent-dark": config.theme.accentDark,
    "--accent-soft": config.theme.accentSoft,
    "--accent-border": config.theme.accentBorder,
    "--accent-rgb": config.theme.accentRgb,
  } as CSSProperties;

  const pageHeading =
    tab === "visao-geral"
      ? "Visão geral"
      : tab === "frequencia"
      ? "Frequência das dezenas"
      : tab === "estatisticas"
      ? "Análise estatística"
      : tab === "gerador"
      ? "Gerador de jogos"
      : "Histórico de concursos";

  const parityData = useMemo(
    () =>
      Object.entries(stats.parity)
        .map(([k, v]) => ({
          pares: `${k} ${Number(k) === 1 ? "par" : "pares"}`,
          concursos: v,
        }))
        .sort((a, b) => Number(a.pares.split(" ")[0]) - Number(b.pares.split(" ")[0])),
    [stats.parity]
  );

  const monthChartData = useMemo(
    () =>
      stats.monthStats.map((m) => ({
        mes: m.mes.slice(0, 3),
        mesCompleto: m.mes,
        concursos: m.ocorrencias,
      })),
    [stats.monthStats]
  );

  return (
    <main className="app-shell" style={themeVars}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Target size={21} />
          </div>
          <div>
            <strong>
              loto<span>lab</span>
            </strong>
            <small>ANÁLISE ESTATÍSTICA</small>
          </div>
        </div>

        <div className="side-label">MODALIDADES</div>
        <div className="lottery-switcher">
          {LOTTERY_LIST.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`lottery-btn ${lotteryId === item.id ? "active" : ""}`}
              style={{ "--game-dot": item.theme.accent } as CSSProperties}
              onClick={() => selectLottery(item.id)}
              title={`${item.name} — ${item.shortDesc}`}
            >
              <span className="lottery-dot" />
              <div className="lottery-btn-text">
                <b>{item.name}</b>
                <small>{item.shortDesc}</small>
              </div>
            </button>
          ))}
        </div>

        <div className="side-label spaced">PAINEL</div>
        <nav>
          {NAV_ITEMS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-item ${tab === id ? "active" : ""}`}
              onClick={() => setTab(id)}
              title={label}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="live-dot" /> <span>Dados atualizados automaticamente</span>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div>
            <div className="eyebrow">{config.eyebrow}</div>
            <h1>{pageHeading}</h1>
          </div>
          <div className="top-actions">
            {installPrompt && (
              <button
                type="button"
                className="install-button"
                onClick={triggerInstall}
                title="Instalar LotoLab como aplicativo"
              >
                <Smartphone size={14} /> Instalar app
              </button>
            )}
            <span className={`source-pill ${isOffline ? "offline" : ""}`}>
              {isOffline ? (
                <>
                  <WifiOff size={12} /> Offline (cache)
                </>
              ) : (
                <>
                  <span className="live-dot" /> {loading ? "Atualizando" : "Conectado"}
                </>
              )}
            </span>
            <button
              type="button"
              className="icon-button"
              onClick={() => load(lotteryId, true)}
              title="Atualizar dados"
            >
              <RefreshCw size={17} className={loading ? "spin" : ""} />
            </button>
          </div>
        </header>

        <div className="mobile-lottery-bar">
          {LOTTERY_LIST.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mobile-lottery-pill ${lotteryId === item.id ? "active" : ""}`}
              onClick={() => selectLottery(item.id)}
            >
              <span
                className="lottery-dot"
                style={{ "--game-dot": item.theme.accent, width: 8, height: 8 } as CSSProperties}
              />
              {item.name}
            </button>
          ))}
        </div>

        {error && (
          <div className="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
            <button type="button" onClick={() => load(lotteryId, true)}>
              Tentar novamente
            </button>
          </div>
        )}
        {data?.aviso && (
          <div className="notice">
            <AlertCircle size={16} />
            {data.aviso}
          </div>
        )}

        {loading && !data ? (
          <div className="loading">
            <div className="loader" />
            <p>Carregando histórico de resultados da {config.name}...</p>
          </div>
        ) : (
          data && (
            <>
              <div className="toolbar">
                <div className="period-control">
                  <Filter size={16} />
                  <span>Período</span>
                  {[
                    ["todos", "Histórico completo"],
                    ["200", "Últimos 200"],
                    ["100", "Últimos 100"],
                    ["50", "Últimos 50"],
                  ].map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      className={period === v ? "selected" : ""}
                      onClick={() => setPeriod(v)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <button type="button" className="outline-button" onClick={exportCsv}>
                  <Download size={16} /> Exportar CSV
                </button>
              </div>

              <InfoText>
                O período selecionado determina quais concursos da {config.name} entram nos cálculos
                estatísticos e nos rankings. “Histórico completo” usa todos os resultados
                carregados; as demais opções limitam a análise aos concursos mais recentes.
              </InfoText>

              {tab === "visao-geral" && (
                <>
                  <div className="stats-grid">
                    <Stat
                      icon={<Trophy />}
                      label="Último concurso"
                      value={latest ? String(latest.concurso) : "—"}
                      foot={
                        latest
                          ? latest.mesSorte
                            ? `${fmtDate(latest.data)} · ${latest.mesSorte}`
                            : fmtDate(latest.data)
                          : "Aguardando dados"
                      }
                      tone="accent"
                    />
                    <Stat
                      icon={<BarChart3 />}
                      label="Concursos analisados"
                      value={draws.length.toLocaleString("pt-BR")}
                      foot="No período selecionado"
                      tone="blue"
                    />
                    <Stat
                      icon={<Flame />}
                      label="Dezena mais frequente"
                      value={fmt(stats.hot[0]?.dezena ?? 0)}
                      foot={`${stats.hot[0]?.ocorrencias ?? 0} ocorrências (${(
                        stats.hot[0]?.percentual ?? 0
                      )
                        .toFixed(1)
                        .replace(".", ",")}%)`}
                      tone="orange"
                    />
                    <Stat
                      icon={<Clock3 />}
                      label="Maior atraso atual"
                      value={`${stats.mostDelayed?.atraso ?? 0} concursos`}
                      foot={`Dezena ${fmt(stats.mostDelayed?.dezena ?? 0)}`}
                      tone="green"
                    />
                  </div>

                  <div className="content-grid">
                    <div className="panel frequency-panel">
                      <PanelTitle
                        title="Dezenas mais sorteadas"
                        subtitle={`Ranking de frequência no período (${config.totalNumbers} dezenas)`}
                        action="Ver todas"
                        onAction={() => setTab("frequencia")}
                      />
                      <div className="rank-list">
                        {stats.sorted.slice(0, 8).map((item, i) => (
                          <div className="rank-row" key={item.dezena}>
                            <span className={`rank-number ${i < 3 ? "top" : ""}`}>
                              {fmt(item.dezena)}
                            </span>
                            <div className="rank-track">
                              <div className="rank-meta">
                                <b>{i + 1}º lugar</b>
                                <span>
                                  {item.ocorrencias} vezes ·{" "}
                                  {item.percentual.toFixed(1).replace(".", ",")}%
                                </span>
                              </div>
                              <div className="track">
                                <div
                                  className="track-fill"
                                  style={{
                                    width: `${
                                      (item.ocorrencias / (stats.sorted[0]?.ocorrencias || 1)) * 100
                                    }%`,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="panel">
                      <PanelTitle
                        title="Distribuição par × ímpar"
                        subtitle="Quantidade de pares por concurso"
                      />
                      <InfoText>
                        O gráfico conta quantos concursos tiveram cada quantidade de dezenas pares.
                        Como cada resultado da {config.name} contém {config.drawSize} dezenas, o
                        número de ímpares é sempre o complemento até {config.drawSize}.
                      </InfoText>
                      <div className="parity-chart">
                        <ResponsiveContainer width="100%" height={205}>
                          <BarChart data={parityData}>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                              stroke="#edf0f5"
                            />
                            <XAxis
                              dataKey="pares"
                              tick={{ fontSize: 10, fill: "#8790a2" }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fontSize: 10, fill: "#8790a2" }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip />
                            <Bar
                              dataKey="concursos"
                              name="Concursos"
                              fill={config.theme.accent}
                              radius={[5, 5, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mini-metrics">
                        <div>
                          <span>Soma média</span>
                          <b>{stats.averageSum.toFixed(1).replace(".", ",")}</b>
                        </div>
                        <div>
                          <span>Repetidas médias</span>
                          <b>{stats.averageRepeats.toFixed(1).replace(".", ",")}</b>
                        </div>
                      </div>
                    </div>
                  </div>

                  {config.hasLuckyMonth && (
                    <div className="panel panel-spaced">
                      <PanelTitle
                        title="Mês da Sorte — frequência histórica"
                        subtitle="Ocorrências de cada um dos 12 meses no período selecionado"
                        action="Ver tabela"
                        onAction={() => setTab("frequencia")}
                      />
                      <InfoText>
                        No Dia de Sorte, além das 7 dezenas (01 a 31), cada concurso sorteia um Mês
                        da Sorte entre Janeiro e Dezembro. Cada mês possui probabilidade teórica
                        igual (1 em 12, cerca de 8,3%).
                      </InfoText>
                      <ResponsiveContainer width="100%" height={215}>
                        <BarChart data={monthChartData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#edf0f5"
                          />
                          <XAxis
                            dataKey="mes"
                            tick={{ fontSize: 10, fill: "#8790a2" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: "#8790a2" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            labelFormatter={(_, payload) =>
                              payload?.[0]?.payload?.mesCompleto ?? ""
                            }
                          />
                          <Bar
                            dataKey="concursos"
                            name="Concursos"
                            fill={config.theme.accent}
                            radius={[5, 5, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                      <div className="mini-metrics three">
                        <div>
                          <span>Mês mais sorteado</span>
                          <b>{stats.hotMonth?.mes ?? "—"}</b>
                        </div>
                        <div>
                          <span>Ocorrências do líder</span>
                          <b>
                            {stats.hotMonth
                              ? `${stats.hotMonth.ocorrencias} (${stats.hotMonth.percentual
                                  .toFixed(1)
                                  .replace(".", ",")}%)`
                              : "—"}
                          </b>
                        </div>
                        <div>
                          <span>Mês mais atrasado</span>
                          <b>
                            {stats.mostDelayedMonth
                              ? `${stats.mostDelayedMonth.mes} (${stats.mostDelayedMonth.atraso})`
                              : "—"}
                          </b>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="panel number-panel">
                    <PanelTitle
                      title="Mapa de calor das dezenas"
                      subtitle={`Frequência relativa das ${config.totalNumbers} dezenas — quanto mais forte, maior a frequência`}
                    />
                    <InfoText>
                      Cada quadrado representa uma dezena (01 a {fmt(config.totalNumbers)}). A
                      porcentagem indica em quantos concursos do período ela apareceu; a intensidade
                      da cor facilita comparar as frequências entre dezenas.
                    </InfoText>
                    <div className={`number-grid cols-${config.gridCols}`}>
                      {stats.count.map((n) => (
                        <div
                          className="number-cell"
                          key={n.dezena}
                          style={{
                            background: heatColor(
                              n.percentual,
                              stats.count,
                              config.theme.accentRgb
                            ),
                          }}
                        >
                          <b>{fmt(n.dezena)}</b>
                          <small>{n.percentual.toFixed(1).replace(".", ",")}%</small>
                        </div>
                      ))}
                    </div>
                    <div className="heat-legend">
                      <span>Menor frequência</span>
                      <div />
                      <span>Maior frequência</span>
                    </div>
                  </div>

                  <div className="bottom-grid">
                    <div className="panel">
                      <PanelTitle
                        title="Dezenas em destaque"
                        subtitle="Extremos de frequência no período"
                      />
                      <div className="highlight-columns">
                        <div>
                          <label>
                            <Flame size={14} /> Mais frequentes
                          </label>
                          {stats.hot.slice(0, 5).map((n) => (
                            <span key={n.dezena}>
                              {fmt(n.dezena)} <b>{n.ocorrencias}</b>
                            </span>
                          ))}
                        </div>
                        <div>
                          <label>
                            <Clock3 size={14} /> Menos frequentes
                          </label>
                          {stats.cold.slice(0, 5).map((n) => (
                            <span key={n.dezena}>
                              {fmt(n.dezena)} <b>{n.ocorrencias}</b>
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="panel">
                      <PanelTitle
                        title="Pares mais recorrentes"
                        subtitle="Duplas que mais apareceram juntas"
                      />
                      <div className="pair-list">
                        {stats.pairs.slice(0, 6).map(([p, c]) => (
                          <div key={p}>
                            <span>
                              {p.split("-").map((x) => (
                                <b key={x}>{x}</b>
                              ))}
                            </span>
                            <small>{c} concursos</small>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {tab === "frequencia" && (
                <>
                  <div className="panel panel-spaced">
                    <PanelTitle
                      title={`Ranking completo de frequência (${config.totalNumbers} dezenas)`}
                      subtitle={`${draws.length} concursos considerados`}
                    />
                    <InfoText>
                      Ocorrências indica em quantos concursos a dezena apareceu. Frequência é a
                      porcentagem desses concursos. Atraso conta quantos resultados consecutivos se
                      passaram desde a última aparição. Os dados são descritivos, não uma previsão.
                    </InfoText>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Dezena</th>
                            <th>Ocorrências</th>
                            <th>Frequência</th>
                            <th>Última ocorrência</th>
                            <th>Atraso atual</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stats.sorted.map((n, i) => (
                            <tr key={n.dezena}>
                              <td>
                                <span className={`table-ball ${i < 5 ? "hot-ball" : ""}`}>
                                  {fmt(n.dezena)}
                                </span>
                              </td>
                              <td>{n.ocorrencias}</td>
                              <td>
                                <div className="table-frequency">
                                  <div className="track">
                                    <div
                                      className="track-fill"
                                      style={{
                                        width: `${
                                          (n.percentual / (stats.sorted[0]?.percentual || 1)) * 100
                                        }%`,
                                      }}
                                    />
                                  </div>
                                  {n.percentual.toFixed(2).replace(".", ",")}%
                                </div>
                              </td>
                              <td>
                                {allDraws.find((d) => d.dezenas.includes(n.dezena))?.concurso ??
                                  "—"}
                              </td>
                              <td>
                                <span
                                  className={
                                    n.atraso > config.delayHighThreshold
                                      ? "delay-high"
                                      : "delay-low"
                                  }
                                >
                                  {n.atraso} {n.atraso === 1 ? "concurso" : "concursos"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {config.hasLuckyMonth && (
                    <div className="panel">
                      <PanelTitle
                        title="Ranking completo do Mês da Sorte"
                        subtitle="Frequência e atraso dos 12 meses no período selecionado"
                      />
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>Mês da Sorte</th>
                              <th>Ocorrências</th>
                              <th>Frequência</th>
                              <th>Última ocorrência</th>
                              <th>Atraso atual</th>
                            </tr>
                          </thead>
                          <tbody>
                            {stats.sortedMonths.map((m, i) => (
                              <tr key={m.mes}>
                                <td>
                                  <span className={i < 3 ? "month-pill" : ""}>{m.mes}</span>
                                </td>
                                <td>{m.ocorrencias}</td>
                                <td>
                                  <div className="table-frequency">
                                    <div className="track">
                                      <div
                                        className="track-fill"
                                        style={{
                                          width: `${
                                            (m.ocorrencias /
                                              (stats.sortedMonths[0]?.ocorrencias || 1)) *
                                            100
                                          }%`,
                                        }}
                                      />
                                    </div>
                                    {m.percentual.toFixed(2).replace(".", ",")}%
                                  </div>
                                </td>
                                <td>{m.ultimoConcurso ?? "—"}</td>
                                <td>
                                  <span className={m.atraso > 15 ? "delay-high" : "delay-low"}>
                                    {m.atraso} {m.atraso === 1 ? "concurso" : "concursos"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}

              {tab === "estatisticas" && (
                <>
                  <div className="stats-grid">
                    <Stat
                      icon={<BarChart3 />}
                      label="Soma média"
                      value={stats.averageSum.toFixed(1).replace(".", ",")}
                      foot={`Média das ${config.drawSize} dezenas por concurso`}
                      tone="accent"
                    />
                    <Stat
                      icon={<Activity />}
                      label="Repetidas médias"
                      value={stats.averageRepeats.toFixed(1).replace(".", ",")}
                      foot="Em relação ao concurso anterior"
                      tone="blue"
                    />
                    <Stat
                      icon={<TrendingUp />}
                      label="Menor soma observada"
                      value={String(stats.minSum)}
                      foot="No período selecionado"
                      tone="green"
                    />
                    <Stat
                      icon={<Target />}
                      label="Maior soma observada"
                      value={String(stats.maxSum)}
                      foot="No período selecionado"
                      tone="orange"
                    />
                  </div>

                  <div className="content-grid">
                    <div className="panel">
                      <PanelTitle
                        title="Distribuição das somas"
                        subtitle="Quantidade de concursos em cada faixa"
                      />
                      <InfoText>
                        Somamos as {config.drawSize} dezenas sorteadas em cada concurso e agrupamos
                        os resultados. As faixas descrevem o histórico; não são limites obrigatórios
                        para o próximo sorteio.
                      </InfoText>
                      <ResponsiveContainer width="100%" height={230}>
                        <BarChart data={stats.sumBuckets}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#edf0f5"
                          />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 10, fill: "#8790a2" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: "#8790a2" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip />
                          <Bar
                            dataKey="count"
                            name="Concursos"
                            fill={config.theme.accent}
                            radius={[5, 5, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="panel">
                      <PanelTitle
                        title="Repetição entre concursos"
                        subtitle="Dezenas em comum com o concurso anterior"
                      />
                      <InfoText>
                        Para cada resultado, contamos quantas dezenas também apareceram no concurso
                        imediatamente anterior. O primeiro concurso do período não entra nessa
                        comparação.
                      </InfoText>
                      <ResponsiveContainer width="100%" height={230}>
                        <BarChart data={stats.repeatDistribution}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#edf0f5"
                          />
                          <XAxis
                            dataKey="repetidas"
                            tick={{ fontSize: 9, fill: "#8790a2" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: "#8790a2" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip />
                          <Bar
                            dataKey="concursos"
                            name="Concursos"
                            fill={config.theme.barSecondary}
                            radius={[5, 5, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {config.hasLuckyMonth && (
                    <div className="panel panel-spaced">
                      <PanelTitle
                        title="Distribuição do Mês da Sorte"
                        subtitle="Quantidade de sorteios por mês no histórico analisado"
                      />
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={monthChartData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#edf0f5"
                          />
                          <XAxis
                            dataKey="mes"
                            tick={{ fontSize: 10, fill: "#8790a2" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: "#8790a2" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            labelFormatter={(_, payload) =>
                              payload?.[0]?.payload?.mesCompleto ?? ""
                            }
                          />
                          <Bar
                            dataKey="concursos"
                            name="Concursos"
                            fill={config.theme.accent}
                            radius={[5, 5, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <div className="content-grid">
                    <div className="panel">
                      <PanelTitle
                        title="Pares mais recorrentes"
                        subtitle="Duplas que mais apareceram juntas"
                      />
                      <InfoText>
                        Mostra quantos concursos contiveram cada dupla. Uma dupla frequente no
                        passado não tem maior chance matemática de sair no próximo concurso.
                      </InfoText>
                      <div className="pair-list">
                        {stats.pairs.map(([pair, count]) => (
                          <div key={pair}>
                            <span>
                              {pair.split("-").map((n) => (
                                <b key={n}>{n}</b>
                              ))}
                            </span>
                            <small>{count} concursos</small>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="panel">
                      <PanelTitle
                        title="Trios mais recorrentes"
                        subtitle="Trincas observadas com maior frequência"
                      />
                      <InfoText>
                        Conta a ocorrência conjunta de cada trio no histórico selecionado. Como
                        existem muitas trincas possíveis, os resultados podem variar bastante.
                      </InfoText>
                      <div className="pair-list">
                        {stats.triples.map(([triple, count]) => (
                          <div key={triple}>
                            <span>
                              {triple.split("-").map((n) => (
                                <b key={n}>{n}</b>
                              ))}
                            </span>
                            <small>{count} concursos</small>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="panel">
                    <PanelTitle
                      title="Como interpretar estas estatísticas"
                      subtitle="Leitura responsável dos dados históricos"
                    />
                    <div className="explanation-grid">
                      <div>
                        <b>Frequência</b>
                        <p>
                          Percentual de concursos em que uma dezena apareceu dentro do período
                          escolhido.
                        </p>
                      </div>
                      <div>
                        <b>Atraso</b>
                        <p>
                          Número de concursos consecutivos desde a última aparição da dezena.
                        </p>
                      </div>
                      <div>
                        <b>Soma</b>
                        <p>
                          Total das {config.drawSize} dezenas de um resultado. A média resume o
                          comportamento observado.
                        </p>
                      </div>
                      <div>
                        <b>Repetição</b>
                        <p>
                          Quantidade de dezenas compartilhadas por dois concursos consecutivos.
                        </p>
                      </div>
                    </div>
                    <p className="stat-warning">
                      Importante: em um sorteio justo da {config.name}, cada combinação específica
                      de {config.drawSize} dezenas
                      {config.hasLuckyMonth ? " e qualquer Mês da Sorte" : ""} tem a mesma
                      probabilidade. Estatísticas históricas ajudam a descrever e organizar jogos,
                      mas não preveem o resultado futuro.
                    </p>
                  </div>
                </>
              )}

              {tab === "gerador" && (
                <div className="generator-layout">
                  <div className="panel generator-controls">
                    <PanelTitle
                      title={`Configurar geração (${config.name})`}
                      subtitle="Defina os critérios para montar seus jogos"
                    />

                    <label className="field-label">Quantidade de jogos</label>
                    <InfoText>
                      Quantos jogos distintos o gerador tentará selecionar. Mais jogos aumentam a
                      variedade, mas não melhoram a probabilidade individual de cada combinação.
                    </InfoText>
                    <div className="stepper">
                      <button type="button" onClick={() => setAmount(Math.max(1, amount - 1))}>
                        −
                      </button>
                      <strong>{amount}</strong>
                      <button type="button" onClick={() => setAmount(Math.min(30, amount + 1))}>
                        +
                      </button>
                    </div>

                    <label className="field-label">Dezenas por jogo</label>
                    <InfoText>
                      Aposta simples da {config.name} usa {config.drawSize} dezenas. Você pode
                      ajustar entre {config.minBet} e {config.maxBet} dezenas por volante.
                    </InfoText>
                    <div className="stepper">
                      <button
                        type="button"
                        onClick={() => handlePickCountChange(pickCount - 1)}
                      >
                        −
                      </button>
                      <strong>{pickCount}</strong>
                      <button
                        type="button"
                        onClick={() => handlePickCountChange(pickCount + 1)}
                      >
                        +
                      </button>
                    </div>

                    {config.hasLuckyMonth && (
                      <>
                        <label className="field-label">Mês da Sorte</label>
                        <InfoText>
                          Define como o Mês da Sorte será selecionado para cada jogo gerado: pelo
                          perfil estatístico equilibrado, pelos meses mais frequentes, de forma
                          aleatória ou fixando um mês específico.
                        </InfoText>
                        <select
                          value={monthStrategy}
                          onChange={(e) => setMonthStrategy(e.target.value as MonthStrategy)}
                        >
                          <option value="equilibrado">Estatístico equilibrado (recomendado)</option>
                          <option value="frequentes">Mais frequentes no período</option>
                          <option value="aleatorio">Aleatório entre os 12 meses</option>
                          <optgroup label="Fixar um mês específico">
                            {MONTHS.map((m) => (
                              <option key={m} value={m}>
                                Fixar: {m}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </>
                    )}

                    <div className="recommended-profile">
                      <div>
                        <Sparkles size={15} />
                        <b>Perfil recomendado</b>
                      </div>
                      <p>
                        Equilibrado: combina histórico, recência, padrões e diversidade. Os pesos
                        abaixo já vêm configurados como sugestão inicial.
                      </p>
                      <button type="button" onClick={() => setWeights(DEFAULT_WEIGHTS)}>
                        Restaurar recomendação
                      </button>
                    </div>

                    <div className="advanced-heading">
                      <b>Pesos estatísticos</b>
                      <span>{weightTotal} pontos</span>
                    </div>
                    <p className="advanced-help">
                      Ajuste a influência de cada critério. A recomendação começa em 100 pontos; se
                      alterar os valores, eles serão normalizados automaticamente.
                    </p>

                    {(
                      [
                        [
                          "historica",
                          "Frequência histórica",
                          "Peso dado à proporção de vezes que cada dezena apareceu em todo o histórico selecionado.",
                        ],
                        [
                          "recente",
                          "Frequência recente",
                          "Peso dado à frequência das dezenas apenas nos últimos concursos definidos na janela recente.",
                        ],
                        [
                          "atraso",
                          "Atraso atual",
                          "Considera há quantos concursos cada dezena não aparece. Atraso não aumenta a chance de sair.",
                        ],
                        [
                          "paresTrios",
                          "Pares e trios",
                          "Valoriza combinações de duas e três dezenas que apareceram juntas no histórico.",
                        ],
                        [
                          "paridade",
                          "Pares e ímpares",
                          "Compara a quantidade de pares e ímpares do jogo com a proporção escolhida abaixo.",
                        ],
                        [
                          "soma",
                          "Soma das dezenas",
                          "Prefere somas próximas da média histórica observada nos concursos analisados.",
                        ],
                        [
                          "repeticao",
                          "Repetição do último concurso",
                          "Compara o jogo com o último resultado e considera a quantidade de dezenas repetidas escolhida abaixo.",
                        ],
                        [
                          "distribuicao",
                          "Distribuição no volante",
                          config.volanteDistributionHelp,
                        ],
                      ] as [keyof GeneratorWeights, string, string][]
                    ).map(([key, label, description]) => (
                      <div className="weight-control" key={key}>
                        <div>
                          <label>{label}</label>
                          <b>{weights[key]} pts</b>
                        </div>
                        <p>{description}</p>
                        <input
                          aria-label={label}
                          type="range"
                          min="0"
                          max="40"
                          step="1"
                          value={weights[key]}
                          onChange={(e) => updateWeight(key, Number(e.target.value))}
                        />
                      </div>
                    ))}

                    <label className="field-label">Janela de frequência recente</label>
                    <InfoText>
                      Define quantos concursos mais recentes serão usados para calcular a frequência
                      recente. Uma janela menor reage mais às oscilações recentes; uma maior suaviza
                      essas oscilações.
                    </InfoText>
                    <select
                      value={recentWindow}
                      onChange={(e) => setRecentWindow(Number(e.target.value))}
                    >
                      <option value={30}>Últimos 30 concursos</option>
                      <option value={50}>Últimos 50 concursos (recomendado)</option>
                      <option value={100}>Últimos 100 concursos</option>
                      <option value={200}>Últimos 200 concursos</option>
                    </select>

                    <label className="field-label">Simulações por geração</label>
                    <InfoText>
                      Número de combinações candidatas avaliadas antes de selecionar os jogos. Mais
                      simulações ampliam a busca, mas não tornam o sorteio previsível.
                    </InfoText>
                    <select
                      value={simulations}
                      onChange={(e) => setSimulations(Number(e.target.value))}
                    >
                      <option value={1000}>1.000 (rápido)</option>
                      <option value={5000}>5.000</option>
                      <option value={10000}>10.000 (recomendado)</option>
                      <option value={25000}>25.000 (mais processamento)</option>
                    </select>

                    <label className="field-label">Quantidade de pares desejada</label>
                    <InfoText>
                      Quantidade de dezenas pares desejada entre as {pickCount} escolhidas. O filtro
                      aceita uma variação de {config.evenTolerance}{" "}
                      {config.evenTolerance === 1 ? "par" : "pares"}.
                    </InfoText>
                    <div className="range-row">
                      <input
                        type="range"
                        min={evenSliderMin}
                        max={evenSliderMax}
                        value={Math.max(evenSliderMin, Math.min(evenSliderMax, evenTarget))}
                        onChange={(e) => setEvenTarget(Number(e.target.value))}
                      />
                      <b>
                        {evenTarget} {evenTarget === 1 ? "par" : "pares"} / {pickCount - evenTarget}{" "}
                        {pickCount - evenTarget === 1 ? "ímpar" : "ímpares"}
                      </b>
                    </div>

                    <label className="field-label">Dezenas repetidas do último concurso</label>
                    <InfoText>
                      Quantidade de dezenas que você deseja que o jogo compartilhe com o resultado
                      mais recente. O filtro aceita variação de até {config.repeatTolerance}{" "}
                      {config.repeatTolerance === 1 ? "dezena" : "dezenas"}.
                    </InfoText>
                    <div className="range-row">
                      <input
                        type="range"
                        min={repeatSliderMin}
                        max={repeatSliderMax}
                        value={Math.max(repeatSliderMin, Math.min(repeatSliderMax, repeatTarget))}
                        onChange={(e) => setRepeatTarget(Number(e.target.value))}
                      />
                      <b>
                        {repeatTarget} {repeatTarget === 1 ? "dezena" : "dezenas"}
                      </b>
                    </div>

                    <div className="generator-note">
                      <CircleHelp size={16} /> Os filtros são aproximados: o gerador admite variação
                      de {config.evenTolerance} par e até {config.repeatTolerance}{" "}
                      {config.repeatTolerance === 1 ? "repetida" : "repetidas"} para encontrar
                      combinações equilibradas.
                    </div>

                    <button type="button" className="primary-button full" onClick={generate}>
                      <Sparkles size={17} /> Gerar {amount} {amount === 1 ? "jogo" : "jogos"}
                    </button>
                  </div>

                  <div className="panel generated-panel">
                    <PanelTitle
                      title={`Seus jogos — ${config.name}`}
                      subtitle="Melhores combinações encontradas na amostra simulada, respeitando os filtros e a diversidade"
                      action={games.length ? "Copiar jogos" : undefined}
                      onAction={copyGames}
                    />
                    {games.length === 0 ? (
                      <div className="empty-games">
                        <div>
                          <Dices size={30} />
                        </div>
                        <b>Nenhum jogo gerado ainda</b>
                        <p>
                          A recomendação equilibrada da {config.name} já está configurada. Clique em
                          “Gerar {amount} {amount === 1 ? "jogo" : "jogos"}” para começar.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="generated-list">
                          {games.map((g, i) => {
                            const evens = g.dezenas.filter((n) => n % 2 === 0).length;
                            const odds = g.dezenas.length - evens;
                            const sum = g.dezenas.reduce((a, b) => a + b, 0);
                            const repeats = g.dezenas.filter((n) =>
                              latest?.dezenas.includes(n)
                            ).length;
                            return (
                              <div className="generated-game" key={i}>
                                <div className="game-heading">
                                  <b>Jogo {fmt(i + 1)}</b>
                                  <span>
                                    {evens} {evens === 1 ? "par" : "pares"} · {odds}{" "}
                                    {odds === 1 ? "ímpar" : "ímpares"}
                                  </span>
                                </div>
                                <div className="game-balls">
                                  {g.dezenas.map((n) => (
                                    <span key={n}>{fmt(n)}</span>
                                  ))}
                                </div>
                                <div className="game-footer">
                                  <span>Soma: {sum}</span>
                                  {g.mesSorte ? (
                                    <span className="month-pill">
                                      <Calendar size={11} /> {g.mesSorte}
                                    </span>
                                  ) : (
                                    <span>
                                      {repeats} {repeats === 1 ? "repetida" : "repetidas"} do último
                                    </span>
                                  )}
                                </div>
                                {g.mesSorte && (
                                  <div className="game-footer" style={{ borderTop: 0, paddingTop: 4 }}>
                                    <span>
                                      {repeats} {repeats === 1 ? "repetida" : "repetidas"} do último
                                      concurso
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        <button type="button" className="outline-button full" onClick={copyGames}>
                          {copied ? <Check size={16} /> : <Download size={16} />}{" "}
                          {copied ? "Copiado!" : "Copiar todos os jogos"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {tab === "historico" && (
                <div className="panel">
                  <PanelTitle
                    title={`Resultados anteriores — ${config.name}`}
                    subtitle={`${allDraws.length.toLocaleString("pt-BR")} concursos carregados (exibindo os 100 mais recentes)`}
                  />
                  <div className="history-list">
                    {allDraws.slice(0, 100).map((d) => (
                      <div className="history-row" key={d.concurso}>
                        <div className="history-contest">
                          <b>Concurso {d.concurso}</b>
                          <small>{fmtDate(d.data)}</small>
                        </div>
                        <div className="history-balls">
                          {d.dezenas.map((n) => (
                            <span key={n}>{fmt(n)}</span>
                          ))}
                        </div>
                        {d.mesSorte && <span className="month-pill">{d.mesSorte}</span>}
                        <span className="history-sum">
                          Σ {d.dezenas.reduce((a, b) => a + b, 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <footer className="footer">
                <span>Fonte: {data.fonte}</span>
                <span>Atualizado em {new Date(data.atualizadoEm).toLocaleString("pt-BR")}</span>
                <span>Estatística não é previsão de sorteios.</span>
              </footer>
            </>
          )
        )}
      </section>
    </main>
  );
}

function InfoText({ children }: { children: React.ReactNode }) {
  return (
    <p className="info-text">
      <Info size={13} />
      <span>{children}</span>
    </p>
  );
}

function heatColor(value: number, all: { percentual: number }[], rgb: string) {
  const min = Math.min(...all.map((x) => x.percentual));
  const max = Math.max(...all.map((x) => x.percentual));
  const t = (value - min) / Math.max(max - min, 0.01);
  return `rgba(${rgb}, ${(0.08 + t * 0.72).toFixed(3)})`;
}

function Stat({
  icon,
  label,
  value,
  foot,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  foot: string;
  tone: string;
}) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}>{icon}</div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{foot}</small>
      </div>
    </div>
  );
}

function PanelTitle({
  title,
  subtitle,
  action,
  onAction,
}: {
  title: string;
  subtitle: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="panel-title">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {action && onAction && (
        <button type="button" onClick={onAction}>
          {action} <ChevronDown size={14} />
        </button>
      )}
    </div>
  );
}

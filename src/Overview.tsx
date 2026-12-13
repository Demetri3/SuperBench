"use client";
import React, { useId, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Box,
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronDown,
  CircleHelp,
  Compass,
  Cpu,
  Layers3,
  Play,
  ShieldCheck,
  TrendingUp,
  Users,
  Zap,
  ScanLine,
  CircuitBoard,
  Database,
  Clock3,
} from "lucide-react";
import {
  useWorkspace,
  useApi,
  fmt,
  PageTitle,
  Row,
  ProductMark,
  ConfigTable,
  Load,
  Empty,
  date,
  Badge,
} from "./lib";
const ActivityChart = dynamic(() => import("./charts"), {
  ssr: false,
  loading: () => <div className="chart-placeholder" />,
});
function Spark({ values, color }: { values: number[]; color: string }) {
  const id = useId().replaceAll(":", "");
  const v = values.slice(-17),
    min = Math.min(...v),
    max = Math.max(...v);
  const points = v.map((n, i) => [
    (i * 80) / Math.max(1, v.length - 1),
    29 - ((n - min) / (max - min || 1)) * 23,
  ]);
  const pts = points.map((p) => p.join(",")).join(" ");
  return (
    <svg className="spark" viewBox="0 0 82 34" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".23" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon fill={"url(#" + id + ")"} points={"0,34 " + pts + " 80,34"} />
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
export default function Overview() {
  const { go, dataset } = useWorkspace();
  const [days, setDays] = useState(30),
    [kind, setKind] = useState("cpu"),
    [tab, setTab] = useState("Trending");
  const { data, error } = useApi(
    "/overview?dataset=" + dataset + "&days=" + days,
  );
  const stat = useApi("/status");
  const cards = [
    [Activity, "Benchmark runs", "#6b9dff"],
    [Layers3, "Configurations", "#47d1e2"],
    [Users, "Contributors", "#b89afd"],
    [Cpu, "Hardware models", "#67d6ae"],
  ] as const;
  return (
    <>
      <PageTitle
        title="Platform overview"
        sub="A real-time view of hardware performance and community research."
      >
        <span className="online">
          <i className={stat.data ? "dot" : "dot neutral"} />
          {stat.data ? "Systems online" : "Connecting"}
        </span>
      </PageTitle>
      <section className="hero">
        <div className="hero-grid" />
        <div className="hero-copy">
          <div className="eyebrow cyan-text">
            <span className="short-line" />
            HARDWARE RESEARCH PLATFORM
          </div>
          <h2>
            Unlock your hardware’s
            <br />
            <span>true potential.</span>
          </h2>
          <p>Discover the best-performing configurations for your hardware.</p>
          <div className="hero-actions">
            <button className="primary" onClick={() => go("/discover")}>
              <Compass size={16} />
              Discover configurations
              <ArrowRight size={15} />
            </button>
            <button className="secondary" onClick={() => go("/benchmark")}>
              <Play size={14} />
              Run benchmark
            </button>
          </div>
        </div>
      </section>
      {!data ? (
        error ? (
          <Load error={error} />
        ) : (
          <div
            role="status"
            aria-label="Loading research overview"
            className="metric-grid"
          >
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="panel skeleton" />
            ))}
          </div>
        )
      ) : (
        <>
          <div className="metric-grid">
            {cards.map(([Icon, title, color], i) => (
              <div className="metric panel" key={title}>
                <div className="metric-label">
                  <span
                    className="metric-icon"
                    style={{ color, background: color + "16" }}
                  >
                    <Icon size={16} />
                  </span>
                  <span>{title}</span>
                </div>
                <div className="metric-bottom">
                  <strong>{fmt(data.metrics[i])}</strong>
                  <Spark values={data.trends[i]} color={color} />
                </div>
              </div>
            ))}
          </div>
          <div className="analytics-grid">
            <section className="panel activity-panel">
              <div className="panel-head">
                <div>
                  <div className="title-icon">
                    <Activity size={17} />
                    <h2>Benchmark activity</h2>
                  </div>
                  <p>Submission volume over time</p>
                </div>
                <div className="segments">
                  {[7, 30, 90].map((n) => (
                    <button
                      key={n}
                      aria-pressed={days === n}
                      onClick={() => setDays(n)}
                    >
                      {n}D
                    </button>
                  ))}
                </div>
              </div>
              <div className="chart-legend">
                <span>
                  <i className="blue-fill" />
                  CPU
                </span>
                <span>
                  <i className="teal-fill" />
                  GPU
                </span>
              </div>
              <ActivityChart data={data.activity} />
            </section>
            <section className="panel popular-panel">
              <div className="panel-head">
                <div>
                  <div className="title-icon">
                    <Cpu size={17} />
                    <h2>Popular hardware</h2>
                  </div>
                  <p>Share of benchmark submissions</p>
                </div>
                <select
                  aria-label="Hardware category"
                  className="tiny-select"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  <option value="cpu">CPU</option>
                  <option value="gpu">GPU</option>
                </select>
              </div>
              <div className="popular-list">
                {data.popular[kind].map((r: Row) => (
                  <button
                    className="popular-row"
                    key={r.name}
                    onClick={() =>
                      go("/discover?q=" + encodeURIComponent(r.name))
                    }
                  >
                    <ProductMark name={r.name} />
                    <div>
                      <div className="popular-label">
                        <strong>
                          {r.name.replace("NVIDIA GeForce ", "NVIDIA ")}
                        </strong>
                        <span>{r.share}%</span>
                      </div>
                      <div className="track">
                        <i
                          style={{
                            width: r.share + "%",
                            background: r.name.startsWith("Intel")
                              ? "#4bc4d7"
                              : "#4789fc",
                          }}
                        />
                      </div>
                    </div>
                  </button>
                ))}
                {!data.popular[kind].length && (
                  <Empty title="No submissions yet" />
                )}
              </div>
              <button className="panel-link" onClick={() => go("/hardware")}>
                Explore hardware database
                <ArrowRight size={14} />
              </button>
            </section>
          </div>
          <section className="panel trending-panel">
            <div className="panel-head">
              <div>
                <div className="title-icon">
                  <TrendingUp size={18} />
                  <h2>
                    {tab === "Trending"
                      ? "Trending configurations"
                      : "Recent submissions"}
                  </h2>
                </div>
                <p>
                  {tab === "Trending"
                    ? "The most benchmarked hardware and software combinations."
                    : "Latest records shared in this dataset."}
                </p>
              </div>
              <button className="text-link" onClick={() => go("/discover")}>
                View all
                <ArrowRight size={14} />
              </button>
            </div>
            <div className="table-tabs">
              {["Trending", "Recent"].map((s) => (
                <button
                  aria-pressed={s === tab}
                  onClick={() => setTab(s)}
                  key={s}
                >
                  {s}
                </button>
              ))}
            </div>
            {tab === "Trending" ? (
              <ConfigTable items={data.trending.slice(0, 4)} />
            ) : (
              <div className="list">
                {data.recent.map((r: Row) => (
                  <button
                    className="list-row"
                    key={r.id}
                    onClick={() => go("/result/" + r.id)}
                  >
                    <span>
                      {r.fields.cpu} · {r.fields.gpu}
                    </span>
                    <small>{date(r.created)}</small>
                  </button>
                ))}
                {!data.recent.length && <Empty title="No public submissions" />}
              </div>
            )}
          </section>
          <div className="quick-links">
            {[
              [BarChart3, "Compare hardware", "/compare"],
              [
                ChartNoAxesColumnIncreasing,
                "Operating system performance",
                "/systems",
              ],
              [CircuitBoard, "Driver performance", "/drivers"],
              [ScanLine, "Update intelligence", "/updates"],
            ].map(([I, t, p]: any) => (
              <button className="panel" key={p} onClick={() => go(p)}>
                <I size={18} />
                {t}
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
        </>
      )}
      <div className="privacy-foot">
        <ShieldCheck size={15} />
        Device scanning and uploads always require your permission.
        <button onClick={() => go("/privacy")}>
          Privacy center
          <ArrowUpRight size={12} />
        </button>
      </div>
    </>
  );
}

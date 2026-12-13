"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Advisor from "./Advisor";
import CatalogSuggestion from "./CatalogSuggestion";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  Cpu,
  ExternalLink,
  Filter,
  GitCompareArrows,
  Info,
  Layers3,
  Link2,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ThumbsUp,
  Trophy,
  X,
} from "lucide-react";
import {
  api,
  Badge,
  categories,
  ConfigTable,
  date,
  Empty,
  fields,
  fmt,
  Gate,
  label,
  Load,
  Modal,
  PageTitle,
  paths,
  persist,
  ProductMark,
  Row,
  saveFile,
  stored,
  useApi,
  useWorkspace,
} from "./lib";
const preset = (k: string) =>
  new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : "",
  ).get(k) || "";
function Workload({ v, change }: { v: string; change: (s: string) => void }) {
  const { data } = useApi("/definitions");
  return (
    <select
      aria-label="Benchmark workload"
      value={v}
      onChange={(e) => change(e.target.value)}
    >
      {(
        data || [
          { id: "cpu-int-v1", name: "Integer throughput", category: "CPU" },
        ]
      ).map((r: Row) => (
        <option key={r.id} value={r.id}>
          {r.category} · {r.name}
        </option>
      ))}
    </select>
  );
}
export function DetailFields({ data }: { data: Row }) {
  return (
    <dl>
      {Object.entries(data).map(([k, v]) => (
        <div className="definition" key={k}>
          <dt>{label(k)}</dt>
          <dd>{String(v) || "Unknown"}</dd>
        </div>
      ))}
    </dl>
  );
}
function Discover() {
  const { dataset, go } = useWorkspace(),
    params = useSearchParams();
  const [q, setQ] = useState(params.get("q") || ""),
    [v, setV] = useState("cpu-int-v1"),
    [mode, setMode] = useState("custom"),
    [sort, setSort] = useState("samples"),
    [filters, setFilters] = useState<Row>({}),
    [advanced, setAdvanced] = useState(false),
    [cursor, setCursor] = useState(0);
  useEffect(() => setQ(params.get("q") || ""), [params]);
  useEffect(() => setCursor(0), [q, v, mode, sort, filters, dataset]);
  const args = new URLSearchParams({
    dataset,
    q,
    version: v,
    mode,
    sort,
    filters: JSON.stringify(filters),
    cursor: String(cursor),
  });
  const r = useApi("/discover?" + args),
    hw = useApi("/hardware");
  const keys = advanced ? fields : ["cpu", "gpu", "ram", "os"];
  function edit(k: string, val: string) {
    const next = { ...filters };
    if (val) next[k] = val;
    else delete next[k];
    setFilters(next);
  }
  return (
    <>
      <PageTitle
        title="Discover configurations"
        sub="Find comparable hardware and explore the settings behind each result."
      />
      <div className="panel pad stack">
        <div className="searchbox">
          <Search size={17} />
          <input
            aria-label="Search configurations"
            placeholder="Search a processor, graphics card, or operating system…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="tabs" style={{ margin: 0 }}>
          {[
            ["custom", "Custom comparison"],
            ["exact", "Exact hardware match"],
            ["similar", "Similar hardware"],
          ].map(([key, name]) => (
            <button
              key={key}
              aria-pressed={mode === key}
              onClick={() => setMode(key)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="fields-grid">
          {keys.map((k) => (
            <label className="field" key={k}>
              {label(k)}
              <input
                list={"filter-" + k}
                placeholder={"Any " + label(k).toLowerCase()}
                value={filters[k] || ""}
                onChange={(e) => edit(k, e.target.value)}
              />
              <datalist id={"filter-" + k}>
                {(k === "cpu" || k === "gpu"
                  ? hw.data
                      ?.filter((r: Row) => r.kind === k.toUpperCase())
                      .map((r: Row) => r.name)
                  : k === "ram"
                    ? ["16 GB", "32 GB", "64 GB"]
                    : k === "os"
                      ? [
                          "Windows 11",
                          "Fedora Linux",
                          "Ubuntu Linux",
                          "macOS",
                          "Android",
                          "iOS",
                        ]
                      : k === "category"
                        ? categories
                        : []
                )?.map((s: string) => (
                  <option key={s}>{s}</option>
                ))}
              </datalist>
            </label>
          ))}
        </div>
        <div className="flex">
          <button className="text-link" onClick={() => setAdvanced(!advanced)}>
            <SlidersHorizontal size={14} />
            {advanced ? "Fewer filters" : "All configuration filters"}
          </button>
          {(q || Object.keys(filters).length > 0) && (
            <button
              className="text-link right"
              onClick={() => {
                setFilters({});
                setQ("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        {mode === "similar" && (
          <p className="notice">
            Similarity uses 4 points each for CPU and GPU, 2 for memory
            capacity, and 1 per other selected field. Unknown fields earn zero
            points.
          </p>
        )}
        {mode === "exact" && (
          <p className="notice">
            Select a catalog CPU or GPU. Every selected field must match,
            including its component identity.
          </p>
        )}
      </div>
      <section className="panel mt">
        <div className="toolbar">
          <h2>{r.data?.total ?? "…"} configurations</h2>
          <div className="right flex">
            <Workload v={v} change={setV} />
            <select
              aria-label="Sort configurations"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="samples">Sample size</option>
              <option value="median">Median performance</option>
              <option value="latest">Most recent</option>
              <option value="contributors">Contributors</option>
            </select>
          </div>
        </div>
        {r.isPending || r.error ? (
          <Load error={r.error} />
        ) : (
          <>
            {mode === "similar" && Object.keys(filters).length ? (
              <div className="list">
                {r.data.items.map((g: Row) => (
                  <button
                    className="list-row"
                    key={g.key}
                    onClick={() =>
                      go(
                        "/configuration/" +
                          g.key +
                          "?version=" +
                          g.version +
                          "&dataset=" +
                          dataset,
                      )
                    }
                  >
                    <ProductMark name={g.fields.cpu || ""} />
                    <span>
                      <strong>{g.fields.cpu || "Unknown CPU"}</strong>
                      <br />
                      <small>Matched {g.matches.map(label).join(", ")}</small>
                    </span>
                    <Badge tone="cyan">{g.similarity}% match</Badge>
                  </button>
                ))}
                {!r.data.items.length && <Empty title="No matches" />}
              </div>
            ) : (
              <ConfigTable items={r.data.items} />
            )}
            <div className="toolbar">
              <small>
                {r.data.total
                  ? String(cursor + 1) +
                    "–" +
                    Math.min(cursor + 30, r.data.total) +
                    " of " +
                    r.data.total
                  : "0 records"}
              </small>
              <button
                disabled={!cursor}
                className="secondary right"
                onClick={() => setCursor(Math.max(0, cursor - 30))}
              >
                Previous
              </button>
              <button
                disabled={r.data.next == null}
                className="secondary"
                onClick={() => setCursor(r.data.next)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
function Config({ id }: { id: string }) {
  const { dataset, go, notify } = useWorkspace(),
    params = useSearchParams(),
    version = params.get("version") || "cpu-int-v1",
    r = useApi(
      "/configurations/" + id + "?dataset=" + dataset + "&version=" + version,
    );
  if (!r.data) return <Load error={r.error} />;
  const g = r.data;
  return (
    <>
      <PageTitle
        title={g.fields.cpu || "Hardware configuration"}
        sub={g.fields.gpu || "Graphics adapter unspecified"}
      >
        <Badge>
          {dataset === "demo" ? "Demo configuration" : "Public configuration"}
        </Badge>
      </PageTitle>
      <div className="split">
        <section className="panel pad">
          <h2>Configuration snapshot</h2>
          <DetailFields data={g.fields} />
        </section>
        <div className="stack">
          <section className="panel pad stack">
            <div className="section-head">
              <h2>Median performance</h2>
              <Badge tone="blue">{g.category}</Badge>
            </div>
            <div className="big-num">
              {fmt(g.median)} <small>{g.unit}</small>
            </div>
            <DetailFields
              data={{
                workload: version,
                samples: g.samples,
                contributors: g.contributors,
                "10th–90th percentiles": fmt(g.p10) + " – " + fmt(g.p90),
                "latest submission": date(g.latest),
              }}
            />
            <button
              className="primary"
              onClick={() =>
                go(
                  "/compare?keys=" +
                    id +
                    "&version=" +
                    version +
                    "&dataset=" +
                    dataset,
                )
              }
            >
              <GitCompareArrows size={15} />
              Compare this configuration
            </button>
            <button
              className="secondary"
              onClick={() => {
                const saved = stored<Row[]>("saved", []);
                if (
                  !saved.some(
                    (s) =>
                      s.key === id &&
                      s.version === version &&
                      s.dataset === dataset,
                  )
                )
                  persist("saved", [...saved, { ...g, dataset }]);
                notify("Configuration saved to My dashboard.");
              }}
            >
              <Bookmark size={14} />
              Save locally
            </button>
          </section>
        </div>
      </div>
      <section className="panel pad mt">
        <h2>Reproduce this configuration</h2>
        <p className="sub">
          Match the recorded components, software versions and power profile
          above. Run the same workload version under comparable cooling and
          background conditions. Missing settings remain unknown.
        </p>
        <Link href="/methodology" className="text-link mt">
          Read benchmark methodology
          <ArrowRight size={13} />
        </Link>
      </section>
      <section className="panel mt">
        <div className="panel-head">
          <h2>Supporting benchmark records</h2>
        </div>
        <div className="list">
          {g.runs.slice(0, 12).map((x: Row) => (
            <Link className="list-row" key={x.id} href={"/result/" + x.id}>
              <span>{x.username}</span>
              <small>{date(x.created)}</small>
              <strong className="num right">
                {fmt(x.score)} {g.unit}
              </strong>
              <ChevronRight size={14} />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
function Compare() {
  const { dataset, notify } = useWorkspace(),
    params = useSearchParams();
  const [v, setV] = useState(params.get("version") || "cpu-int-v1"),
    [keys, setKeys] = useState<string[]>(
      (params.get("keys") || "").split(",").filter(Boolean),
    ),
    [search, setSearch] = useState("");
  const options = useApi(
    "/discover?dataset=" +
      dataset +
      "&version=" +
      v +
      "&q=" +
      encodeURIComponent(search),
  );
  const r = useApi(
    "/compare?dataset=" + dataset + "&version=" + v + "&keys=" + keys.join(","),
    keys.length >= 2,
  );
  const items: Row[] = r.data?.items || [];
  function toggle(k: string) {
    setKeys(
      keys.includes(k)
        ? keys.filter((x) => x !== k)
        : keys.length < 4
          ? [...keys, k]
          : keys,
    );
  }
  return (
    <>
      <PageTitle
        title="Compare systems"
        sub="Compare two to four configurations using a single workload version."
      />
      <section className="panel pad stack">
        <div className="section-head">
          <h2>Select configurations</h2>
          <Badge>{keys.length} / 4 selected</Badge>
        </div>
        <div className="toolbar" style={{ padding: 0, border: 0 }}>
          <div className="searchbox">
            <Search size={16} />
            <input
              placeholder="Find configurations…"
              aria-label="Find configurations to compare"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Workload
            v={v}
            change={(s) => {
              setV(s);
              setKeys([]);
            }}
          />
        </div>
        <div className="scroll-list picker">
          {options.data?.items.map((g: Row) => (
            <button
              className="pick"
              aria-pressed={keys.includes(g.key)}
              disabled={!keys.includes(g.key) && keys.length === 4}
              key={g.key}
              onClick={() => toggle(g.key)}
            >
              <strong>
                {keys.includes(g.key) ? (
                  <Check size={14} />
                ) : (
                  <Plus size={14} />
                )}{" "}
                {g.fields.cpu || "Unspecified CPU"}
              </strong>
              <span>
                {g.fields.gpu} · {g.fields.ram}
              </span>
              <small>
                {g.fields.os} · {g.fields.power} · {g.samples} samples
              </small>
            </button>
          ))}
        </div>
        {options.error && <Load error={options.error} />}
      </section>
      {keys.length < 2 ? (
        <div className="panel mt">
          <Empty icon={GitCompareArrows} title="Choose two configurations">
            Select compatible systems above to compare measurements side by
            side.
          </Empty>
        </div>
      ) : !r.data ? (
        <Load error={r.error} />
      ) : (
        <section className="panel mt">
          <div className="toolbar">
            <h2>System comparison</h2>
            <button
              className="secondary right"
              onClick={async () => {
                const url = new URL(location.href);
                url.search = new URLSearchParams({
                  keys: keys.join(","),
                  version: v,
                  dataset,
                }).toString();
                try {
                  await navigator.clipboard.writeText(url.toString());
                  notify("Public comparison link copied.");
                } catch {
                  notify(url.toString());
                }
              }}
            >
              <Link2 size={14} />
              Share
            </button>
            <button
              className="secondary"
              onClick={() =>
                saveFile("superbench-comparison.json", { dataset, ...r.data })
              }
            >
              <ArrowDownToLine size={14} />
              Export
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Measurement</th>
                  {items.map((c, i) => (
                    <th key={c.key}>System {i + 1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  "Median result",
                  "Difference from first",
                  "Samples",
                  "10th–90th percentiles",
                  ...new Set(items.flatMap((g) => Object.keys(g.fields))),
                ].map((k) => (
                  <tr key={k}>
                    <th>{label(k)}</th>
                    {items.map((g) => (
                      <td key={g.key}>
                        {k === "Median result"
                          ? fmt(g.median) + " " + g.unit
                          : k === "Difference from first"
                            ? ((g.median / items[0].median - 1) * 100).toFixed(
                                1,
                              ) + "%"
                            : k === "Samples"
                              ? g.samples
                              : k === "10th–90th percentiles"
                                ? fmt(g.p10) + " – " + fmt(g.p90)
                                : g.fields[k] || "Unknown"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="notice">
            Cooling, background activity and software differences can influence
            these medians.
          </p>
        </section>
      )}
    </>
  );
}
function Hardware() {
  const [q, setQ] = useState(""),
    [kind, setKind] = useState(""),
    [selected, select] = useState<Row | null>(null);
  const { go } = useWorkspace(),
    r = useApi("/hardware?q=" + encodeURIComponent(q) + "&kind=" + kind);
  return (
    <>
      <PageTitle
        title="Hardware database"
        sub="Browse normalized component names and their vendor references."
      >
        <CatalogSuggestion />
      </PageTitle>
      <div className="panel toolbar mb">
        <div className="searchbox">
          <Search size={15} />
          <input
            aria-label="Search hardware catalog"
            placeholder="Search component names…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          aria-label="Component type"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">All components</option>
          <option>CPU</option>
          <option>GPU</option>
          <option>SoC</option>
        </select>
      </div>
      {!r.data ? (
        <Load error={r.error} />
      ) : (
        <div className="research-cards">
          {r.data.map((x: Row) => (
            <button
              className="panel research-card"
              key={x.id}
              onClick={() => select(x)}
            >
              <ProductMark name={x.name} />
              <div style={{ textAlign: "left" }}>
                <h3>{x.name}</h3>
                <small>
                  {x.vendor} · {x.kind}
                </small>
              </div>
            </button>
          ))}
          {!r.data.length && <Empty title="No components found" />}
        </div>
      )}
      {selected && (
        <Modal title={selected.name} close={() => select(null)}>
          <DetailFields
            data={{
              type: selected.kind,
              vendor: selected.vendor,
              "catalog identifier": selected.id,
              "catalog status": selected.status || "Name reference",
              "date recorded": date(selected.retrieved),
            }}
          />
          {selected.url && (
            <a
              className="text-link mt"
              href={selected.url}
              target="_blank"
              rel="noreferrer"
            >
              Vendor catalog
              <ExternalLink size={13} />
            </a>
          )}
          <button
            className="primary full mt"
            onClick={() =>
              go("/discover?q=" + encodeURIComponent(selected.name))
            }
          >
            Discover configurations
            <ArrowRight size={13} />
          </button>
        </Modal>
      )}
    </>
  );
}
function Leaderboards() {
  const [v, setV] = useState("cpu-int-v1"),
    [cat, setCat] = useState("Desktop PC"),
    [period, setPeriod] = useState("0"),
    [cpu, setCpu] = useState(""),
    [os, setOs] = useState("");
  const r = useApi(
    "/leaderboards?" +
      new URLSearchParams({ version: v, category: cat, period, cpu, os }),
  );
  return (
    <>
      <PageTitle
        title="Leaderboards"
        sub="The best eligible public result per contributor, within one benchmark category."
      />
      <section className="panel">
        <div className="toolbar">
          <Workload v={v} change={setV} />
          <select
            aria-label="Device category"
            value={cat}
            onChange={(e) => setCat(e.target.value)}
          >
            {categories.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Ranking period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="0">All time</option>
            <option value="7">This week</option>
            <option value="30">This month</option>
          </select>
          <input
            placeholder="Exact CPU model"
            aria-label="Exact CPU model"
            value={cpu}
            onChange={(e) => setCpu(e.target.value)}
          />
          <input
            placeholder="Operating system"
            aria-label="Leaderboard operating system"
            value={os}
            onChange={(e) => setOs(e.target.value)}
          />
        </div>
        {!r.data ? (
          <Load error={r.error} />
        ) : r.data.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Researcher</th>
                  <th>System</th>
                  <th>Score</th>
                  <th>Integrity</th>
                </tr>
              </thead>
              <tbody>
                {r.data.map((x: Row) => (
                  <tr key={x.id}>
                    <td>#{x.rank}</td>
                    <td>
                      <Link href={"/profiles/" + x.username}>{x.username}</Link>
                    </td>
                    <td>
                      <Link href={"/result/" + x.id}>
                        {x.fields.cpu || cat}{" "}
                        <small>
                          {x.fields.os} · {x.fields.driver || "Unknown driver"}
                        </small>
                      </Link>
                    </td>
                    <td className="num">{fmt(x.score)}</td>
                    <td>{x.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={Trophy} title="No eligible results yet">
            Publish an eligible community benchmark to participate.
            Demonstration records are excluded from every leaderboard.
          </Empty>
        )}
      </section>
      <Link
        className="primary mt"
        style={{ width: "max-content" }}
        href="/benchmark"
      >
        Run benchmark
        <ArrowRight size={14} />
      </Link>
    </>
  );
}
function Intelligence({ route }: { route: string }) {
  const { dataset } = useWorkspace(),
    [v, setV] = useState("cpu-int-v1");
  const dimension =
    route === "systems"
      ? "os"
      : route === "drivers"
        ? "driver"
        : route === "advisor"
          ? "power"
          : "updates";
  const r = useApi(
    "/intelligence?" + new URLSearchParams({ dimension, dataset, version: v }),
  );
  return (
    <>
      <PageTitle
        title={paths[route]}
        sub={
          route === "advisor"
            ? "Evidence-based reports from comparable public configurations."
            : "Compare measured results across releases on equivalent hardware."
        }
      />
      {route === "advisor" && <Advisor />}
      {route !== "advisor" && (
        <div className="tabs">
          {["drivers", "systems", "updates"].map((s) => (
            <Link
              href={"/" + s}
              className={s === route ? "active" : ""}
              key={s}
            >
              {paths[s]}
            </Link>
          ))}
        </div>
      )}
      <div className="panel toolbar">
        <Workload v={v} change={setV} />
        <Badge>Matched CPU, GPU and RAM</Badge>
      </div>
      {!r.data ? (
        <Load error={r.error} />
      ) : !r.data.items.length ? (
        <section className="panel mt">
          <Empty icon={BarChart3} title="Insufficient evidence">
            This dataset needs multiple comparable release or configuration
            groups before an analysis is available.
          </Empty>
        </section>
      ) : (
        <div className="stack mt">
          {r.data.items.map((g: Row, i: number) => (
            <section className="panel pad" key={i}>
              <div className="section-head">
                <h2>{g.hardware[0]}</h2>
                <Badge tone="cyan">
                  {dataset === "demo"
                    ? "Demo analysis"
                    : "Measured association"}
                </Badge>
              </div>
              <p className="sub">{g.hardware.slice(1).join(" · ")}</p>
              <div className="table-wrap mt">
                <table>
                  <thead>
                    <tr>
                      <th>{label(dimension)}</th>
                      <th>Median</th>
                      <th>Samples</th>
                      <th>Contributors</th>
                      <th>Evidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.variants.map((x: Row) => (
                      <tr key={x.label}>
                        <td>{x.label}</td>
                        <td className="num">
                          {fmt(x.median)} {r.data.unit}
                        </td>
                        <td>{x.n}</td>
                        <td>{x.users}</td>
                        <td>
                          <Link
                            className="text-link"
                            href={"/result/" + x.record}
                          >
                            View record
                            <ArrowUpRight size={12} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="notice mt">
                {route === "advisor"
                  ? "Repeat the same workload with each supported power profile, keeping cooling and background work constant. Restore the original profile after testing."
                  : "Differences are observational. Cooling, browser version, tuning and other variables may explain them."}{" "}
                Latest record {date(g.latest)}.
              </p>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
function TimingStats({ samples }: { samples: number[] }) {
  const sorted = [...samples].sort((a, b) => b - a);
  const low = (p: number) => {
    const slow = sorted.slice(0, Math.ceil(p * sorted.length));
    return fmt(1000 / (slow.reduce((a, b) => a + b, 0) / slow.length));
  };
  return (
    <DetailFields
      data={{
        "Captured frames": samples.length,
        "1% low FPS": low(0.01),
        "0.1% low FPS": low(0.001),
        "99th percentile frame time":
          fmt(sorted[Math.floor(sorted.length * 0.01)]) + " ms",
      }}
    />
  );
}
function Result({ id }: { id: string }) {
  const { user, notify, signIn, reload } = useWorkspace(),
    r = useApi("/runs/" + id),
    comments = useApi(
      "/community?run_id=" + id,
      r.data?.visibility === "public" && !r.data?.demo,
    );
  const [message, setMessage] = useState("");
  if (!r.data) return <Load error={r.error} />;
  const g = r.data;
  const interact = async (action: string) => {
    if (!user) {
      signIn();
      return;
    }
    try {
      const x = await api("/social/" + action + "/" + id, "POST");
      notify(
        x.active ? "Added to your account." : "Removed from your account.",
      );
    } catch (e) {
      notify((e as Error).message);
    }
  };
  return (
    <>
      <PageTitle
        title="Benchmark result"
        sub={g.version_id + " · " + date(g.created)}
      >
        <Badge tone="cyan">{g.demo ? "Demo result" : g.visibility}</Badge>
      </PageTitle>
      <div className="split">
        <section className="panel pad">
          <h2>Measured performance</h2>
          <p className="big-num mt">
            {fmt(g.score)} <small>{g.unit}</small>
          </p>
          <DetailFields
            data={{
              passes: g.passes.map(fmt).join(" / "),
              variation: (g.variation * 100).toFixed(1) + "%",
              integrity: g.status,
              contributor: g.username,
              ...Object.fromEntries(
                Object.entries(g.environment).filter(
                  ([k, v]) => v != null && !Array.isArray(v),
                ),
              ),
            }}
          />
          {g.environment.frame_times_ms?.length > 0 && (
            <TimingStats samples={g.environment.frame_times_ms} />
          )}
          {!g.demo && (
            <Link className="text-link mt" href={"/profiles/" + g.username}>
              View public profile
              <ArrowRight size={13} />
            </Link>
          )}
        </section>
        <section className="panel pad">
          <h2>Configuration snapshot</h2>
          {Object.entries(g.fields).map(([k, v]) => (
            <div className="definition" key={k}>
              <span className="muted">{label(k)}</span>
              <span>
                {String(v)}
                <br />
                <small className="provenance">{g.provenance[k]}</small>
              </span>
            </div>
          ))}
        </section>
      </div>
      {g.visibility === "public" && !g.demo && (
        <section className="panel pad mt stack">
          <div className="flex">
            <button className="secondary" onClick={() => interact("like")}>
              <ThumbsUp size={14} />
              Like
            </button>
            <button className="secondary" onClick={() => interact("bookmark")}>
              <Bookmark size={14} />
              Bookmark
            </button>
          </div>
          <h2>Research comments</h2>
          {comments.data?.map((x: Row) => (
            <p key={x.id}>
              <strong>{x.username}</strong> {x.body}
            </p>
          ))}
          <textarea
            aria-label="Research comment"
            placeholder="Add a research comment…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <button
            className="secondary"
            disabled={!message.trim()}
            onClick={async () => {
              if (!user) return signIn();
              try {
                await api("/community", "POST", { run_id: id, body: message });
                setMessage("");
                reload();
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            Post public comment
          </button>
        </section>
      )}
    </>
  );
}
export default function Research({
  route,
  id = "",
}: {
  route: string;
  id?: string;
}) {
  switch (route) {
    case "discover":
      return <Discover />;
    case "configuration":
      return <Config id={id} />;
    case "compare":
      return <Compare />;
    case "hardware":
      return <Hardware />;
    case "leaderboards":
      return <Leaderboards />;
    case "result":
      return <Result id={id} />;
    default:
      return <Intelligence route={route} />;
  }
}

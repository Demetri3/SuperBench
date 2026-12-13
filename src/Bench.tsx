"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Check,
  CircleGauge,
  Cpu,
  Database,
  FlaskConical,
  HardDrive,
  Layers3,
  LockKeyhole,
  MemoryStick,
  Monitor,
  Play,
  ScanLine,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Timer,
  Upload,
  Zap,
} from "lucide-react";
import {
  api,
  Badge,
  Empty,
  fmt,
  Modal,
  PageTitle,
  persist,
  Row,
  saveFile,
  stored,
  useApi,
  useWorkspace,
} from "./lib";
import { blank, Config, DeviceEditor } from "./device";
const suites: Record<
  string,
  { ids: string[]; passes: number; estimate: string }
> = {
  Quick: {
    ids: ["cpu-int-v1", "mem-copy-v1"],
    passes: 3,
    estimate: "About 2–8 seconds",
  },
  Standard: {
    ids: [
      "cpu-int-v1",
      "cpu-wasm-v1",
      "cpu-matrix-v1",
      "mem-copy-v1",
      "gpu-webgl-v1",
    ],
    passes: 5,
    estimate: "About 10–45 seconds",
  },
  Extended: {
    ids: [
      "cpu-int-v1",
      "cpu-multi-v1",
      "cpu-float-v1",
      "cpu-wasm-v1",
      "cpu-crypto-v1",
      "cpu-zip-v1",
      "cpu-matrix-v1",
      "cpu-physics-v1",
      "mem-copy-v1",
      "mem-random-v1",
      "gpu-webgl-v1",
    ],
    passes: 7,
    estimate: "About 30–120 seconds",
  },
  "CPU only": {
    ids: ["cpu-int-v1", "cpu-wasm-v1", "cpu-float-v1", "cpu-multi-v1"],
    passes: 3,
    estimate: "About 3–15 seconds",
  },
  "GPU only": {
    ids: ["gpu-webgl-v1"],
    passes: 3,
    estimate: "About 3–30 seconds",
  },
  "Memory only": {
    ids: ["mem-copy-v1", "mem-random-v1"],
    passes: 3,
    estimate: "About 2–8 seconds",
  },
  Sustained: {
    ids: ["cpu-wasm-v1"],
    passes: 30,
    estimate: "30 repeated measurement passes",
  },
  Custom: { ids: [], passes: 3, estimate: "Varies by selected workloads" },
};
const marks = [
  Zap,
  Activity,
  Layers3,
  Cpu,
  Monitor,
  MemoryStick,
  Timer,
  SlidersHorizontal,
];
export type LocalRun = {
  id: string;
  created: string;
  version_id: string;
  passes: number[];
  score: number;
  unit: string;
  configuration: Config;
  environment: Row;
  frames?: number[];
  uploaded?: string;
};
export const mid = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y),
    n = s.length;
  return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
export function UploadReview({
  record,
  close,
  done,
}: {
  record: LocalRun;
  close: () => void;
  done: (id: string) => void;
}) {
  const [chosen, setChosen] = useState(
      Object.keys(record.configuration.fields),
    ),
    [ticket, setTicket] = useState(""),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  useEffect(() => {
    let live = true;
    api("/benchmark-sessions", "POST")
      .then((x) => {
        if (live) setTicket(x.id);
      })
      .catch((e) => {
        if (live) setErr(e.message);
      });
    return () => {
      live = false;
    };
  }, []);
  const payload = {
    session_id: ticket,
    configuration: {
      fields: Object.fromEntries(
        chosen.map((k) => [k, record.configuration.fields[k]]),
      ),
      provenance: Object.fromEntries(
        chosen.map((k) => [k, record.configuration.provenance[k]]),
      ),
    },
    version_id: record.version_id,
    passes: record.passes,
    environment: record.environment,
    execution_consent: true,
    upload_consent: true,
  };
  return (
    <Modal title="Review private upload" close={close}>
      <p>
        Select the specifications to include. Approval sends the exact payload
        below to your private workspace.
      </p>
      <div className="flex mt">
        {Object.keys(record.configuration.fields).map((k) => (
          <label key={k} className="checkline">
            <input
              type="checkbox"
              checked={chosen.includes(k)}
              onChange={() =>
                setChosen(
                  chosen.includes(k)
                    ? chosen.filter((s) => s !== k)
                    : [...chosen, k],
                )
              }
            />
            {k}
          </label>
        ))}
      </div>
      <pre className="mt">{JSON.stringify(payload, null, 2)}</pre>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <div className="flex mt">
        <button className="secondary" onClick={close}>
          Keep local
        </button>
        <button
          className="primary"
          disabled={busy || !ticket}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await api("/runs", "POST", payload, {
                "Idempotency-Key": key,
              });
              done(r.id);
            } catch (e) {
              setErr((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <LockKeyhole size={14} />
          {busy ? "Uploading…" : "Approve private upload"}
        </button>
      </div>
    </Modal>
  );
}
export default function Bench() {
  const { user, signIn, notify, go, reload } = useWorkspace();
  const [suite, setSuite] = useState("Quick"),
    [custom, setCustom] = useState(["cpu-int-v1"]),
    [consent, setConsent] = useState(false),
    [network, setNetwork] = useState(false),
    [config, setConfig] = useState<Config>(blank),
    [edit, setEdit] = useState(false),
    [running, setRunning] = useState(false),
    [progress, setProgress] = useState(0),
    [status, setStatus] = useState(""),
    [results, setResults] = useState<LocalRun[]>([]),
    [upload, setUpload] = useState<LocalRun | null>(null);
  const defs = useApi("/definitions");
  const current = useRef<Worker | null>(null),
    stopReason = useRef(""),
    rejecter = useRef<((e: Error) => void) | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    setConfig(stored("config", blank));
    mounted.current = true;
    const hidden = () => {
      if (document.hidden && current.current)
        stop("Run interrupted because the page became hidden.");
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      mounted.current = false;
      stop("Run cancelled.");
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
  const ids = suite === "Custom" ? custom : suites[suite].ids,
    passes = suites[suite].passes;
  const hasNet = ids.some((s) => s.startsWith("network-")),
    hasStorage = ids.some((s) => s.startsWith("storage-"));
  function stop(reason: string) {
    stopReason.current = reason;
    current.current?.terminate();
    rejecter.current?.(Error(reason));
  }
  async function execute() {
    setConsent(false);
    setRunning(true);
    setProgress(0);
    setResults([]);
    setStatus("Warming up…");
    persist("benchmark-consent", true);
    stopReason.current = "";
    const collected: LocalRun[] = [];
    try {
      for (let index = 0; index < ids.length; index++) {
        const id = ids[index];
        if (stopReason.current) throw Error(stopReason.current);
        if (document.hidden)
          throw Error("Keep this tab visible during measurement.");
        const def = defs.data?.find((d: Row) => d.id === id);
        const file = "superbench-temp-" + crypto.randomUUID();
        setStatus((def?.name || id) + " · warming up");
        try {
          const result: any = await new Promise((resolve, reject) => {
            const w = new Worker("/bench-worker.js");
            current.current = w;
            rejecter.current = reject;
            const timeout = setTimeout(
              () =>
                reject(
                  Error("Workload exceeded its 90-second safety timeout."),
                ),
              90000,
            );
            const end = (fn: () => void) => {
              clearTimeout(timeout);
              fn();
            };
            rejecter.current = (e) => end(() => reject(e));
            w.onerror = () =>
              end(() =>
                reject(
                  Error("Worker failed. This workload may be unavailable."),
                ),
              );
            w.onmessage = (e) => {
              if (e.data.error) end(() => reject(Error(e.data.error)));
              else if (e.data.result) end(() => resolve(e.data.result));
              else {
                setStatus(
                  (def?.name || id) +
                    " · pass " +
                    e.data.progress +
                    " of " +
                    passes,
                );
                setProgress(
                  ((index + e.data.progress / passes) / ids.length) * 100,
                );
              }
            };
            w.postMessage({ id, passes, file });
          });
          const item: LocalRun = {
            id: crypto.randomUUID(),
            created: new Date().toISOString(),
            version_id: id,
            passes: result.passes,
            score: mid(result.passes),
            unit: def?.unit || "",
            configuration: structuredClone(config),
            frames: result.frames,
            environment: {
              duration_ms: result.duration_ms,
              interrupted: false,
              client: config.fields.browser || "Browser version unreported",
              graphics_api:
                id === "gpu-webgl-v1"
                  ? "WebGL 2"
                  : id === "gpu-webgpu-v1"
                    ? "WebGPU"
                    : "None",
              rendering: "Unknown",
              resolution: id === "gpu-webgl-v1" ? "640 × 360" : "N/A",
              workers: id === "cpu-multi-v1" ? 2 : 1,
            },
          };
          if (id === "gpu-webgl-v1")
            item.environment.frame_times_ms = result.frames;
          if (id.startsWith("network-"))
            item.environment.endpoint =
              "Same-origin SuperBench network endpoint";
          if (id === "network-latency-v1")
            item.environment.request_times_ms = result.frames;
          collected.push(item);
        } finally {
          current.current?.terminate();
          current.current = null;
          rejecter.current = null;
          if (id.startsWith("storage-"))
            try {
              await (await navigator.storage.getDirectory()).removeEntry(file);
            } catch {}
        }
      }
      if (stopReason.current) throw Error(stopReason.current);
      persist(
        "history",
        [...collected, ...stored<LocalRun[]>("history", [])].slice(0, 200),
      );
      if (mounted.current) {
        setResults(collected);
        setStatus("Benchmark complete. Results are stored on this device.");
      }
    } catch (e) {
      if (mounted.current) setStatus((e as Error).message);
    } finally {
      if (mounted.current) setRunning(false);
    }
  }
  return (
    <>
      <PageTitle
        title="Run benchmark"
        sub="Measure reproducible workloads locally and choose what to share."
      >
        <Badge tone="cyan">Local workspace</Badge>
      </PageTitle>
      <div className="split">
        <section className="panel pad stack">
          <div className="section-head">
            <h2>Benchmark suite</h2>
            <FlaskConical size={18} color="var(--blue)" />
          </div>
          <div className="picker">
            {Object.entries(suites).map(([name, val], i) => {
              const Icon = marks[i];
              return (
                <button
                  key={name}
                  className="pick"
                  disabled={running}
                  aria-pressed={name === suite}
                  onClick={() => setSuite(name)}
                >
                  <strong>
                    <Icon size={16} />
                    {name}
                  </strong>
                  <span>{val.estimate}</span>
                </button>
              );
            })}
          </div>
          {suite === "Custom" && (
            <div className="stack">
              <h3>Select workloads</h3>
              {defs.data
                ?.filter((d: Row) => !d.id.startsWith("native-"))
                .map((d: Row) => (
                  <label key={d.id} className="checkline">
                    <input
                      disabled={running}
                      type="checkbox"
                      checked={custom.includes(d.id)}
                      onChange={() =>
                        setCustom(
                          custom.includes(d.id)
                            ? custom.filter((s) => s !== d.id)
                            : [...custom, d.id],
                        )
                      }
                    />
                    {d.name} <small>{d.category}</small>
                  </label>
                ))}
            </div>
          )}
        </section>
        <div className="stack" style={{ alignContent: "start" }}>
          <section className="panel pad stack">
            <h2>Run summary</h2>
            <div className="definition">
              <span>Suite</span>
              <strong>{suite}</strong>
            </div>
            <div className="definition">
              <span>Workloads</span>
              <strong>{ids.length}</strong>
            </div>
            <div className="definition">
              <span>Measurement passes</span>
              <strong>{passes} per workload</strong>
            </div>
            <div className="definition">
              <span>Result visibility</span>
              <span className="flex">
                <LockKeyhole size={13} />
                Local only
              </span>
            </div>
            {running ? (
              <>
                <progress max={100} value={progress} />
                <button
                  className="secondary"
                  onClick={() => stop("Benchmark cancelled. Workers stopped.")}
                >
                  <Square size={14} />
                  Cancel benchmark
                </button>
              </>
            ) : (
              <button
                className="primary"
                disabled={!ids.length || !defs.data}
                onClick={() => {
                  setNetwork(false);
                  setConsent(true);
                }}
              >
                <Play size={14} />
                Start benchmark
              </button>
            )}
            <p role="status" className="sub">
              {status ||
                "Keep this tab visible and close background workloads for more consistent measurements."}
            </p>
          </section>
          <section className="panel pad stack">
            <h2>Device configuration</h2>
            <p className="sub">
              {config.fields.cpu || "Processor unspecified"} ·{" "}
              {config.fields.category || "Unknown category"}
            </p>
            <button
              className="secondary"
              disabled={running}
              onClick={() => setEdit(true)}
            >
              <SlidersHorizontal size={14} />
              Review specifications
            </button>
          </section>
        </div>
      </div>
      {results.length > 0 && (
        <section className="panel pad mt">
          <div className="section-head">
            <h2>Local results</h2>
            <button
              className="secondary"
              onClick={() =>
                saveFile("superbench-results.json", {
                  schema_version: 1,
                  runs: results,
                })
              }
            >
              <ArrowDownToLine size={14} />
              Export JSON
            </button>
          </div>
          {results.map((r) => (
            <div className="result-card" key={r.id}>
              <div className="section-head">
                <div>
                  <h3>
                    {defs.data?.find((d: Row) => d.id === r.version_id)?.name}
                  </h3>
                  <small>{r.passes.length} passes · Median</small>
                </div>
                <strong className="num">
                  {fmt(r.score)} {r.unit}
                </strong>
              </div>
              <div className="flex mt">
                <button
                  className="secondary"
                  onClick={() =>
                    r.uploaded
                      ? go("/result/" + r.uploaded)
                      : !user
                        ? signIn()
                        : setUpload(r)
                  }
                >
                  <Upload size={13} />
                  {r.uploaded ? "View private result" : "Review upload"}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
      {consent && (
        <Modal
          title="Allow this benchmark run?"
          close={() => setConsent(false)}
        >
          <p>
            Run {ids.length} selected workload{ids.length === 1 ? "" : "s"} with
            a warm-up and {passes} measurement passes. This may increase heat,
            fan speed and battery use. You can cancel at any time. Hiding the
            tab stops the run.
          </p>
          <p className="mt">
            Measurements stay in this browser until you approve an upload.
            Estimated duration is {suites[suite].estimate.toLowerCase()}.
          </p>
          {hasStorage && (
            <p className="notice mt">
              The storage workload uses one 4 MiB temporary browser-managed file
              and removes it after the run.
            </p>
          )}
          {hasNet && (
            <label className="checkline mt">
              <input
                type="checkbox"
                checked={network}
                onChange={(e) => setNetwork(e.target.checked)}
              />
              I approve data transfer to this SuperBench endpoint, up to 4 MiB
              per selected network workload including warm-up.
            </label>
          )}
          <div className="flex mt">
            <button
              className="secondary"
              onClick={() => {
                setConsent(false);
                persist("benchmark-consent", false);
              }}
            >
              Decline
            </button>
            <button
              className="primary"
              disabled={hasNet && !network}
              onClick={execute}
            >
              Allow and run locally
              <Play size={13} />
            </button>
          </div>
        </Modal>
      )}
      {edit && (
        <Modal title="Local device profile" close={() => setEdit(false)}>
          <DeviceEditor
            value={config}
            onChange={(v) => {
              setConfig(v);
              persist("config", v);
            }}
          />
          <button className="primary full mt" onClick={() => setEdit(false)}>
            Done
          </button>
        </Modal>
      )}
      {upload && (
        <UploadReview
          record={upload}
          close={() => setUpload(null)}
          done={(id) => {
            const mark = (r: LocalRun) =>
              r.id === upload.id ? { ...r, uploaded: id } : r;
            setResults(results.map(mark));
            persist("history", stored<LocalRun[]>("history", []).map(mark));
            setUpload(null);
            reload();
            notify(
              "Uploaded privately. Manage visibility in Benchmark history.",
            );
          }}
        />
      )}
    </>
  );
}

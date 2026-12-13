"use client";
import React, { useEffect, useState } from "react";
import {
  Check,
  Download,
  FileUp,
  Plus,
  ScanLine,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  api,
  categories,
  fields,
  Modal,
  label,
  persist,
  Row,
  saveFile,
  stored,
  useApi,
  useWorkspace,
} from "./lib";
export type Config = {
  fields: Record<string, string>;
  provenance: Record<string, string>;
};
export const blank: Config = {
  fields: { category: "Desktop PC" },
  provenance: { category: "User-entered" },
};
export async function inspect(): Promise<Config> {
  const nav = navigator as any;
  const f: Record<string, string> = {},
    p: Record<string, string> = {};
  const add = (k: string, v: unknown, kind = "Browser-reported") => {
    if (v !== undefined && v !== null && v !== "") {
      f[k] = String(v).slice(0, 100);
      p[k] = kind;
    }
  };
  add("threads", nav.hardwareConcurrency);
  if (nav.deviceMemory)
    add("ram", nav.deviceMemory + " GB (approximate)", "Estimated");
  add("os", nav.userAgentData?.platform || undefined);
  add("resolution", screen.width + " × " + screen.height);
  const ua = nav.userAgent;
  const version = ua.match(/(?:Edg|Firefox|Chrome|Version)\/[\d.]+/g);
  if (version) add("browser", version[version.length - 1]);
  if (nav.userAgentData?.getHighEntropyValues) {
    try {
      const info = await nav.userAgentData.getHighEntropyValues([
        "architecture",
        "model",
      ]);
      add("architecture", info.architecture);
      add("model", info.model);
    } catch {}
  }
  try {
    const adapter = await nav.gpu?.requestAdapter();
    if (adapter) {
      add("graphics_api", "WebGPU");
      add("gpu", adapter.info?.description);
    }
  } catch {}
  const gl = document.createElement("canvas").getContext("webgl2");
  if (gl) {
    if (!f.graphics_api) add("graphics_api", "WebGL 2");
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (ext && !f.gpu) add("gpu", gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  add("wasm", typeof WebAssembly === "object" ? "Supported" : "Unavailable");
  if (!document.hidden) {
    const frames: number[] = [];
    await new Promise<void>((resolve) => {
      let raf = 0;
      const stop = () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(stop, 800);
      function tick(t: number) {
        frames.push(t);
        if (frames.length < 12) raf = requestAnimationFrame(tick);
        else stop();
      }
      raf = requestAnimationFrame(tick);
    });
    if (frames.length >= 5) {
      const d = frames
          .slice(1)
          .map((n, i) => n - frames[i])
          .sort((a, b) => a - b),
        ms = d[Math.floor(d.length / 2)];
      if (ms > 0) add("refresh", Math.round(1000 / ms) + " Hz", "Estimated");
    }
  }
  return { fields: f, provenance: p };
}
export function DeviceEditor({
  value,
  onChange,
}: {
  value: Config;
  onChange: (v: Config) => void;
}) {
  const { notify } = useWorkspace();
  const [scan, setScan] = useState(false),
    [scanning, setScanning] = useState(false),
    [more, setMore] = useState(false);
  const hw = useApi("/hardware");
  const edit = (k: string, v: string, kind = "User-entered") => {
    const f = { ...value.fields },
      p = { ...value.provenance };
    if (v) {
      f[k] = v;
      p[k] = kind;
    } else {
      delete f[k];
      delete p[k];
    }
    onChange({ fields: f, provenance: p });
  };
  const show = more
    ? fields
    : [
        ...new Set([
          "category",
          "cpu",
          "gpu",
          "ram",
          "os",
          "driver",
          ...Object.keys(value.fields),
        ]),
      ];
  return (
    <div className="stack">
      <div className="section-head">
        <h2>Device specifications</h2>
        <button
          className="secondary"
          disabled={scanning}
          onClick={() => setScan(true)}
        >
          <ScanLine size={15} />
          {scanning ? "Scanning locally…" : "Scan My Device"}
        </button>
      </div>
      <p className="sub">
        Enter known specifications or inspect this browser with permission.
        Leave unknown values blank.
      </p>
      <div className="fields-grid">
        {show.map((k) => (
          <label key={k} className="field">
            {label(k)}
            {k === "category" ? (
              <select
                value={value.fields[k] || ""}
                onChange={(e) => edit(k, e.target.value)}
              >
                <option value="">Unknown</option>
                {categories.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            ) : (
              <input
                maxLength={100}
                list={"spec-" + k}
                value={value.fields[k] || ""}
                placeholder="Unknown"
                onChange={(e) => edit(k, e.target.value)}
              />
            )}
            <datalist id={"spec-" + k}>
              {hw.data
                ?.filter((r: Row) => r.kind === k.toUpperCase())
                .map((r: Row) => (
                  <option key={r.id}>{r.name}</option>
                ))}
            </datalist>
            <span className="flex">
              <small className="provenance">
                {value.fields[k] ? value.provenance[k] : "Unavailable"}
              </small>
              {value.fields[k] &&
                !["User-entered", "User-confirmed"].includes(
                  value.provenance[k],
                ) && (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => edit(k, value.fields[k], "User-confirmed")}
                  >
                    Confirm
                  </button>
                )}
            </span>
          </label>
        ))}
      </div>
      <button className="text-link" onClick={() => setMore(!more)}>
        {more ? "Show fewer fields" : "Show all specifications"}
      </button>
      {scan && (
        <Modal
          title="Inspect device specifications?"
          close={() => setScan(false)}
        >
          <p>
            SuperBench will read browser-reported thread count, approximate
            memory, platform hints, exposed graphics adapter, screen size,
            refresh timing and WebAssembly support. These fields help match
            comparable systems.
          </p>
          <p className="mt">
            Exact CPU model, physical cores, installed RAM, VRAM and OS build
            often require manual confirmation. The scan stays on this device.
            You can edit or remove every field.
          </p>
          <div className="flex mt">
            <button
              className="secondary"
              onClick={() => {
                setScan(false);
                persist("scan-consent", false);
              }}
            >
              Enter manually
            </button>
            <button
              className="primary"
              onClick={async () => {
                setScan(false);
                setScanning(true);
                persist("scan-consent", true);
                try {
                  const found = await inspect();
                  onChange({
                    fields: { ...value.fields, ...found.fields },
                    provenance: { ...value.provenance, ...found.provenance },
                  });
                  notify("Local scan complete. Review the reported fields.");
                } catch (e) {
                  notify("Device inspection was interrupted.");
                } finally {
                  setScanning(false);
                }
              }}
            >
              Allow local scan
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function importConfig(x: any): Config {
  if (
    x?.schema_version !== 1 ||
    !x.configuration?.fields ||
    typeof x.configuration.fields !== "object"
  )
    throw Error("Choose a version 1 SuperBench configuration JSON file.");
  const f: Record<string, string> = {},
    p: Record<string, string> = {};
  for (const [k, v] of Object.entries(x.configuration.fields)) {
    if (!fields.includes(k) || typeof v !== "string" || v.length > 100)
      throw Error("The import contains an unsupported field.");
    if (k === "category" && !categories.includes(v))
      throw Error("Unsupported device category.");
    f[k] = v;
    p[k] = "User-entered";
  }
  return { fields: f, provenance: p };
}

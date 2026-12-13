"use client";
import React, { createContext, useContext, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  SearchX,
  X,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
export type Row = Record<string, any>;
export type Dataset = "demo" | "community";
export const Ctx = createContext<{
  dataset: Dataset;
  setDataset: (s: Dataset) => void;
  user: Row | null;
  go: (s: string) => void;
  signIn: () => void;
  notify: (s: string) => void;
  reload: () => void;
}>({
  dataset: "community",
  setDataset: () => {},
  user: null,
  go: () => {},
  signIn: () => {},
  notify: () => {},
  reload: () => {},
});
export const useWorkspace = () => useContext(Ctx);
export async function api(
  path: string,
  method = "GET",
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const r = await fetch("/api/v1" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "X-SuperBench-Client": "1",
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...headers,
    },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
  const v = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Error(
      typeof v.detail === "string"
        ? v.detail
        : "The request could not be completed.",
    );
  return v;
}
export function useApi(path: string, enabled = true) {
  const { user } = useWorkspace();
  return useQuery({
    queryKey: ["api", user?.id || "visitor", path],
    queryFn: () => api(path),
    enabled,
    staleTime: 45000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
export function saveFile(name: string, value: unknown) {
  const u = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 500);
}
export function stored<T>(key: string, initial: T): T {
  try {
    return JSON.parse(localStorage.getItem("sb-" + key) || "null") ?? initial;
  } catch {
    return initial;
  }
}
export function persist(key: string, data: unknown) {
  localStorage.setItem("sb-" + key, JSON.stringify(data));
}
export const fmt = (v: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(v);
export const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const paths: Record<string, string> = {
  "": "Overview",
  discover: "Discover configurations",
  benchmark: "Run benchmark",
  compare: "Compare systems",
  hardware: "Hardware database",
  leaderboards: "Leaderboards",
  drivers: "Driver performance",
  systems: "Operating system performance",
  updates: "Update intelligence",
  community: "Community",
  profiles: "User profiles",
  advisor: "Performance advisor",
  dashboard: "My dashboard",
  devices: "My devices",
  history: "Benchmark history",
  notifications: "Notifications",
  download: "Download SuperBench",
  settings: "Settings",
  privacy: "Privacy center",
  documentation: "Documentation",
  methodology: "Benchmark methodology",
  terms: "Terms of service",
  "privacy-policy": "Privacy policy",
  admin: "Administration",
  configuration: "Configuration detail",
  result: "Benchmark result",
};
export const labels: Record<string, string> = {
  category: "Device category",
  cpu: "Processor",
  gpu: "Graphics card",
  gpu2: "Secondary GPU",
  ram: "Memory capacity",
  os: "Operating system",
  driver: "Graphics driver",
  model: "Device model",
  power: "Power profile",
  ram_speed: "Memory speed",
  bios: "BIOS / UEFI",
  ram_type: "Memory type",
  soc: "System-on-chip",
  xmp: "XMP / EXPO",
  rebar: "Resizable BAR",
  overclock: "Overclocking",
  undervolt: "Undervolting",
  os_build: "OS build",
  vram: "Graphics memory",
  cpu_clock: "CPU frequency",
  cores: "Physical cores",
  threads: "Logical threads",
};
export const label = (k: string) =>
  labels[k] || k.replaceAll("_", " ").replace(/^./, (v) => v.toUpperCase());
export const categories = [
  "Desktop PC",
  "Laptop",
  "Smartphone",
  "Tablet",
  "Handheld gaming PC",
  "Workstation",
  "Server",
  "Virtual machine",
  "Other",
];
export const fields =
  "category manufacturer model cpu gpu gpu2 architecture cores threads cpu_clock vram ram ram_type ram_speed memory_timings channels motherboard bios storage storage_capacity resolution refresh os os_build distro kernel driver chipset updates graphics_api power cooling rebar overclock undervolt xmp virtualization soc variant security_patch rom thermal battery charging browser wasm".split(
    " ",
  );
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-inner">
        <div className="section-head">
          <h2>{title}</h2>
          <button className="iconbtn" aria-label="Close dialog" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Empty({
  title,
  children,
  icon: Icon = SearchX,
}: {
  title: string;
  children?: React.ReactNode;
  icon?: typeof SearchX;
}) {
  return (
    <div className="empty">
      <Icon size={27} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
export function Gate({ children }: { children: React.ReactNode }) {
  const { user, signIn } = useWorkspace();
  return user ? (
    <>{children}</>
  ) : (
    <div className="panel">
      <Empty title="Your personal workspace" icon={LockKeyhole}>
        Sign in to access your private records and account controls.
      </Empty>
      <div className="center-action">
        <button className="primary" onClick={signIn}>
          Sign in to SuperBench
        </button>
      </div>
    </div>
  );
}
export function Load({ error }: { error?: Error | null }) {
  return error ? (
    <p role="alert" className="error">
      <AlertCircle size={17} />
      {error.message}
    </p>
  ) : (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={18} />
      Loading records…
    </div>
  );
}
export function PageTitle({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </div>
  );
}
export function Badge({
  children,
  tone = "",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function ProductMark({ name }: { name: string }) {
  let amd = name.startsWith("AMD"),
    intel = name.startsWith("Intel");
  return (
    <span
      className={"product-mark " + (amd ? "amd" : intel ? "intel" : "nvidia")}
      aria-hidden="true"
    >
      {amd ? (
        <svg viewBox="0 0 24 24">
          <path
            fill="currentColor"
            d="M5 3h16v16l-5-5V8h-6zM3 9l5 5v2h3l5 5H3z"
          />
        </svg>
      ) : intel ? (
        <b>intel</b>
      ) : (
        <svg viewBox="0 0 24 24">
          <path
            d="M2 12q9-13 20-1-9 13-20 1m5 0q5 7 10 0-5-5-10 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      )}
    </span>
  );
}
export function ConfigTable({ items }: { items: Row[] }) {
  const { go, dataset } = useWorkspace();
  return items.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Configuration</th>
            <th>Operating system</th>
            <th>Workload</th>
            <th>Samples</th>
            <th className="align-right">Median result</th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.key + r.version}>
              <td>
                <button
                  className="product-cell"
                  onClick={() =>
                    go(
                      "/configuration/" +
                        r.key +
                        "?version=" +
                        r.version +
                        "&dataset=" +
                        dataset,
                    )
                  }
                >
                  <ProductMark name={r.fields.cpu || ""} />
                  <span>
                    <strong>{r.fields.cpu || "Unspecified processor"}</strong>
                    <small>{r.fields.gpu || "Unspecified GPU"}</small>
                  </span>
                </button>
              </td>
              <td>{r.fields.os || "Unknown"}</td>
              <td>
                <Badge tone={r.category === "GPU" ? "cyan" : "blue"}>
                  {r.category}
                </Badge>
              </td>
              <td className="num">{r.samples}</td>
              <td className="num align-right">
                {fmt(r.median)} <small>{r.unit}</small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty title="No matching configurations">
      Public submissions matching these filters will appear here.
    </Empty>
  );
}

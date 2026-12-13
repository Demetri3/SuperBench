"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  BookOpen,
  Boxes,
  ChartColumnIncreasing,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  Command,
  Compass,
  Cpu,
  Database,
  FlaskConical,
  GitCompareArrows,
  History,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Monitor,
  PanelTop,
  Play,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserRound,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  Ctx,
  Dataset,
  Modal,
  Row,
  api,
  paths,
  stored,
  persist,
  useApi,
  Load,
} from "./lib";
import Overview from "./Overview";
import Research from "./Research";
import Bench from "./Bench";
import Personal from "./Personal";
const groups = [
  {
    name: "Workspace",
    items: [
      ["", "Overview", LayoutDashboard],
      ["discover", "Discover configurations", Compass],
      ["benchmark", "Run benchmark", Activity],
      ["compare", "Compare systems", GitCompareArrows],
    ],
  },
  {
    name: "Research",
    items: [
      ["hardware", "Hardware database", Cpu],
      ["leaderboards", "Leaderboards", Trophy],
      ["drivers", "Performance insights", ChartColumnIncreasing],
      ["community", "Community", Users],
    ],
  },
  {
    name: "Personal",
    items: [
      ["dashboard", "My dashboard", PanelTop],
      ["devices", "My devices", Monitor],
      ["history", "Benchmark history", History],
      ["advisor", "Performance advisor", Sparkles],
    ],
  },
];
export default function Workspace({ path }: { path: string }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { refetchOnWindowFocus: false, refetchOnReconnect: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Shell path={path} />
    </QueryClientProvider>
  );
}
function Shell({ path }: { path: string }) {
  const router = useRouter(),
    qc = useQueryClient();
  const route = path.split("/")[0];
  const [dataset, setSource] = useState<Dataset>("community"),
    [auth, setAuth] = useState(false),
    [search, setSearch] = useState(false),
    [menu, setMenu] = useState(false),
    [sourceMenu, setSourceMenu] = useState(false),
    [toast, setToast] = useState(""),
    [q, setQ] = useState("");
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const status = useApi("/status"),
    me = useApi("/me");
  const user = me.data || null;
  const library = useApi("/hardware?q=" + encodeURIComponent(q), search);
  useEffect(() => {
    let theme = stored("theme", "dark");
    document.documentElement.dataset.theme = theme;
    const dest = new URLSearchParams(location.search).get("dataset");
    let initial =
      dest ||
      stored("dataset", status.data?.demo_available ? "demo" : "community");
    setSource(
      initial === "demo" && status.data?.demo_available ? "demo" : "community",
    );
  }, [status.data, path]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
      if (e.key === "Escape") {
        setMenu(false);
        setSourceMenu(false);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const go = (url: string) => {
    setMenu(false);
    setSearch(false);
    setSourceMenu(false);
    router.push(url);
    window.scrollTo(0, 0);
  };
  const notify = (s: string) => {
    setToast(s);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setToast(""), 4500);
  };
  function setDataset(s: Dataset) {
    persist("dataset", s);
    setSource(s);
    setSourceMenu(false);
    if (location.search.includes("dataset=")) {
      const url = new URL(location.href);
      url.searchParams.set("dataset", s);
      router.replace(url.pathname + url.search);
    }
  }
  const reload = () => {
    qc.invalidateQueries();
  };
  const title = paths[route] || "Page unavailable";
  return (
    <Ctx.Provider
      value={{
        dataset,
        setDataset,
        user,
        go,
        signIn: () => setAuth(true),
        notify,
        reload,
      }}
    >
      <a href="#main" className="skip">
        Skip to content
      </a>
      <div className="app-shell">
        {menu && (
          <button
            aria-label="Close navigation"
            className="nav-shade"
            onClick={() => setMenu(false)}
          />
        )}
        <aside className={"sidebar" + (menu ? " opened" : "")}>
          <Link className="brand" href="/" onClick={() => setMenu(false)}>
            <svg className="brand-icon" viewBox="0 0 39 39" aria-hidden="true">
              <path d="M18 3 3 22h15l-9 14L36 12H22l8-9z" fill="#438bff" />
              <path d="M21 19 9 36l27-24z" fill="#3cc9fa" />
            </svg>
            <span>
              Super<span>Bench</span>
            </span>
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            {groups.map((g) => (
              <div className="nav-group" key={g.name}>
                <p>{g.name}</p>
                {g.items.map(([url, name, Icon]: any) => (
                  <Link
                    key={url}
                    className={
                      "nav-item " +
                      (route === url ||
                      (url === "drivers" &&
                        ["updates", "systems"].includes(route))
                        ? "selected"
                        : "")
                    }
                    aria-current={route === url ? "page" : undefined}
                    href={"/" + url}
                    onClick={() => setMenu(false)}
                  >
                    <Icon size={17} />
                    {name}
                    {url === "discover" && <i className="nav-accent" />}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <Link className="download-link" href="/download">
              <ArrowDownToLine size={16} />
              Download SuperBench
            </Link>
            <div className="bottom-nav">
              <Link href="/settings">
                <Settings2 size={15} />
                Settings
              </Link>
              <Link href="/documentation">
                <BookOpen size={15} />
                Docs
              </Link>
            </div>
            <button
              className="account-control"
              onClick={() => (user ? go("/dashboard") : setAuth(true))}
            >
              <span className="avatar">
                <UserRound size={17} />
              </span>
              <span>
                <strong>{user ? user.username : "Guest workspace"}</strong>
                <small>{user ? "Personal account" : "Sign in to sync"}</small>
              </span>
              <ChevronsUpDown size={14} />
            </button>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <button
              className="iconbtn menu-toggle"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumb">
              <PanelTop size={15} />
              <span>Workspace</span>
              <ChevronRight size={12} />
              <b>{title}</b>
            </div>
            <div className="top-right">
              <button
                className="search-trigger"
                aria-label="Search hardware and configurations"
                onClick={() => setSearch(true)}
              >
                <Search size={15} />
                <span>Search hardware, configurations...</span>
                <kbd>⌘ K</kbd>
              </button>
              <div className="dataset-wrap">
                <button
                  className="dataset-button"
                  onClick={() => setSourceMenu(!sourceMenu)}
                  aria-expanded={sourceMenu}
                >
                  <FlaskConical size={14} />
                  <span>
                    {dataset === "demo" ? "Demo dataset" : "Community data"}
                  </span>
                  <ChevronDown size={12} />
                </button>
                {sourceMenu && (
                  <>
                    <button
                      className="dropdown-shade"
                      aria-label="Close dataset menu"
                      onClick={() => setSourceMenu(false)}
                    />
                    <div className="dropdown">
                      <strong>Research dataset</strong>
                      {[
                        "community",
                        ...(status.data?.demo_available ? ["demo"] : []),
                      ].map((s) => (
                        <button
                          key={s}
                          onClick={() => setDataset(s as Dataset)}
                        >
                          <span>
                            {s === "demo"
                              ? "Demonstration records"
                              : "Public community records"}
                          </span>
                          {dataset === s && <Check size={14} />}
                        </button>
                      ))}
                      <p>
                        Demo records are synthetic and excluded from rankings.
                      </p>
                    </div>
                  </>
                )}
              </div>
              <span className="top-divider" />
              <Link
                className="iconbtn"
                aria-label="Notifications"
                href="/notifications"
              >
                <Bell size={17} />
              </Link>
            </div>
          </header>
          <main id="main" className="content" key={path}>
            {route === "" ? (
              <Overview />
            ) : route === "benchmark" ? (
              <Bench />
            ) : [
                "discover",
                "compare",
                "hardware",
                "leaderboards",
                "drivers",
                "systems",
                "updates",
                "configuration",
                "result",
                "advisor",
              ].includes(route) ? (
              <Research route={route} id={path.split("/")[1]} />
            ) : (
              <Personal route={route} id={path.split("/")[1]} />
            )}
          </main>
          <footer className="workspace-footer">
            <span>© 2026 Dion Demetrius · SuperBench</span>
            <nav aria-label="Legal">
              <Link href="/terms">Terms</Link>
              <Link href="/privacy-policy">Privacy policy</Link>
            </nav>
          </footer>
        </div>
      </div>
      {auth && (
        <Auth
          close={() => setAuth(false)}
          success={() => {
            reload();
            setAuth(false);
            notify("Account updated.");
          }}
        />
      )}
      {search && (
        <Modal title="Search the workspace" close={() => setSearch(false)}>
          <form
            className="searchbox"
            onSubmit={(e) => {
              e.preventDefault();
              go("/discover?q=" + encodeURIComponent(q));
            }}
          >
            <Search size={17} />
            <input
              autoFocus
              placeholder="Search hardware and configurations"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button className="iconbtn" aria-label="Search configurations">
              <ArrowRight size={16} />
            </button>
          </form>
          <div className="search-section">Hardware database</div>
          {library.data?.slice(0, 5).map((r: Row) => (
            <button
              className="search-option"
              key={r.id}
              onClick={() => go("/discover?q=" + encodeURIComponent(r.name))}
            >
              <Cpu size={16} />
              {r.name}
              <ChevronRight size={14} />
            </button>
          ))}
          <button
            className="primary full"
            onClick={() => go("/discover?q=" + encodeURIComponent(q))}
          >
            Search configurations
            <ArrowRight size={15} />
          </button>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </Ctx.Provider>
  );
}
function Auth({ close, success }: { close: () => void; success: () => void }) {
  const [mode, setMode] = useState("login"),
    [form, setForm] = useState<Row>({}),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  const available = useApi(
    "/auth/availability?name=" + encodeURIComponent(form.username || ""),
    mode === "register" && (form.username || "").length >= 3,
  );
  const change = (name: string) => {
    setMode(name);
    setErr("");
    setMsg("");
  };
  const need =
    mode === "register"
      ? ["username", "email", "password"]
      : mode === "login"
        ? ["username", "password"]
        : mode === "recover"
          ? ["email"]
          : ["token", "password"];
  return (
    <Modal
      title={
        {
          login: "Sign in to SuperBench",
          register: "Create your account",
          recover: "Recover your account",
          reset: "Set a new password",
        }[mode] || ""
      }
      close={close}
    >
      <form
        className="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr("");
          setBusy(true);
          try {
            const v = await api(
              "/auth/" + mode,
              "POST",
              Object.fromEntries(need.map((k) => [k, form[k]])),
            );
            if (mode === "recover") {
              setMode("reset");
              setMsg(v.message);
            } else if (mode === "reset") {
              setMode("login");
              setMsg("Password updated. Sign in with your new password.");
            } else success();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {need.map((k) => (
          <label key={k}>
            {k === "token"
              ? "Email recovery code"
              : k[0].toUpperCase() + k.slice(1)}
            <input
              required
              type={
                k === "password" ? "password" : k === "email" ? "email" : "text"
              }
              value={form[k] || ""}
              minLength={k === "password" ? 10 : 1}
              autoComplete={
                k === "password"
                  ? mode === "login"
                    ? "current-password"
                    : "new-password"
                  : k === "token"
                    ? "one-time-code"
                    : k
              }
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
            {k === "username" && mode === "register" && available.data && (
              <small>
                {available.data.available
                  ? "Username available"
                  : "Choose another username"}
              </small>
            )}
          </label>
        ))}
        {mode === "register" && (
          <p className="muted">
            Use at least 10 characters for your password. Verify your email
            before publishing.
          </p>
        )}
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
        {msg && <p role="status">{msg}</p>}
        <button className="primary" disabled={busy}>
          {busy
            ? "Please wait…"
            : {
                login: "Sign in",
                register: "Create account",
                recover: "Email recovery code",
                reset: "Update password",
              }[mode]}
        </button>
      </form>
      <div className="auth-links">
        <button onClick={() => change(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Create an account" : "Back to sign in"}
        </button>
        {mode === "login" && (
          <button onClick={() => change("recover")}>Forgot password?</button>
        )}
      </div>
    </Modal>
  );
}

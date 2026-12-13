"use client";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AccountOptions from "./AccountOptions";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  FileJson,
  Flag,
  History,
  KeyRound,
  LockKeyhole,
  MessageSquare,
  Monitor,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import {
  api,
  Badge,
  ConfigTable,
  date,
  Empty,
  fmt,
  Gate,
  label,
  Load,
  Modal,
  PageTitle,
  paths,
  persist,
  Row,
  saveFile,
  stored,
  useApi,
  useWorkspace,
} from "./lib";
import { blank, Config, DeviceEditor, importConfig } from "./device";
import { LocalRun, UploadReview } from "./Bench";
function useLocal<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState(initial);
  useEffect(() => {
    setV(stored(key, initial));
  }, [key]);
  return [
    v,
    (value: T) => {
      persist(key, value);
      setV(value);
    },
  ];
}
function Confirm({
  title,
  body,
  action,
  close,
  danger = false,
}: {
  title: string;
  body: string;
  action: () => void | Promise<void>;
  close: () => void;
  danger?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  return (
    <Modal title={title} close={close}>
      <p>{body}</p>
      {err && <p className="error">{err}</p>}
      <div className="flex mt">
        <button className="secondary" disabled={busy} onClick={close}>
          Cancel
        </button>
        <button
          className={danger ? "secondary danger" : "primary"}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await action();
              close();
            } catch (e) {
              setErr((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Working…" : "Confirm"}
        </button>
      </div>
    </Modal>
  );
}
function Devices() {
  const { user, signIn, notify, reload } = useWorkspace(),
    [config, setConfig] = useLocal<Config>("config", blank),
    [name, setName] = useState("My research device"),
    [review, setReview] = useState(false),
    [remove, setRemove] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null),
    remote = useApi("/devices", !!user);
  const payload = {
    name,
    fields: Object.fromEntries(selected.map((k) => [k, config.fields[k]])),
    provenance: Object.fromEntries(
      selected.map((k) => [k, config.provenance[k]]),
    ),
  };
  return (
    <>
      <PageTitle
        title="My devices"
        sub="Build a local profile, import a configuration, or save a private device to your account."
      />
      <div className="split">
        <section className="panel pad">
          <DeviceEditor value={config} onChange={setConfig} />
        </section>
        <div className="stack" style={{ alignContent: "start" }}>
          <section className="panel pad stack">
            <h2>Local device profile</h2>
            <label className="field">
              Device nickname
              <input
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <p className="sub">
              Edits are saved in this browser. Export your profile to use it on
              another device.
            </p>
            <div className="flex">
              <button
                className="secondary"
                onClick={() =>
                  saveFile("superbench-device.json", {
                    schema_version: 1,
                    configuration: config,
                  })
                }
              >
                <Download size={14} />
                Export JSON
              </button>
              <button
                className="secondary"
                onClick={() => file.current?.click()}
              >
                <Upload size={14} />
                Import JSON
              </button>
            </div>
            <input
              hidden
              ref={file}
              type="file"
              accept="application/json,.json"
              onChange={async (e) => {
                const selected = e.target.files?.[0];
                if (!selected) return;
                try {
                  if (selected.size > 64000)
                    throw Error("Configuration file exceeds 64 KB.");
                  setConfig(importConfig(JSON.parse(await selected.text())));
                  notify("Configuration imported locally.");
                } catch (err) {
                  notify((err as Error).message);
                }
                e.target.value = "";
              }}
            />
            <button
              className="primary"
              disabled={!name.trim()}
              onClick={() => {
                if (!user) return signIn();
                setSelected(Object.keys(config.fields));
                setReview(true);
              }}
            >
              <LockKeyhole size={14} />
              Review device upload
            </button>
          </section>
          <section className="panel pad">
            <h2>Registered devices</h2>
            {!user ? (
              <p className="sub">
                Sign in to see devices saved to your account.
              </p>
            ) : !remote.data ? (
              <Load error={remote.error} />
            ) : remote.data.length ? (
              remote.data.map((r: Row) => (
                <div className="list-row" key={r.id}>
                  <Monitor size={15} />
                  <button
                    onClick={() => {
                      setConfig(r.fields);
                      setName(r.name);
                      notify("Loaded into local editor.");
                    }}
                  >
                    {r.name}
                    <small> · {r.category}</small>
                  </button>
                  <button
                    className="iconbtn right"
                    aria-label={"Delete " + r.name}
                    onClick={() => setRemove(r.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            ) : (
              <p className="sub">Your private device library is empty.</p>
            )}
          </section>
        </div>
      </div>
      {review && (
        <Modal title="Review device upload" close={() => setReview(false)}>
          <p>Approve the fields to store privately in your account.</p>
          <div className="flex mt">
            {Object.keys(config.fields).map((k) => (
              <label className="checkline" key={k}>
                <input
                  checked={selected.includes(k)}
                  type="checkbox"
                  onChange={() =>
                    setSelected(
                      selected.includes(k)
                        ? selected.filter((x) => x !== k)
                        : [...selected, k],
                    )
                  }
                />
                {label(k)}
              </label>
            ))}
          </div>
          <pre className="mt">{JSON.stringify(payload, null, 2)}</pre>
          <button
            className="primary full mt"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api("/devices?upload_consent=true", "POST", payload);
                reload();
                setReview(false);
                notify("Device stored privately.");
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Approve private device upload
          </button>
        </Modal>
      )}
      {remove && (
        <Confirm
          title="Delete registered device?"
          body="This removes the device profile. Existing benchmark snapshots can be deleted separately in history."
          danger
          close={() => setRemove("")}
          action={async () => {
            await api("/devices/" + remove, "DELETE");
            reload();
          }}
        />
      )}
    </>
  );
}
function HistoryPage() {
  const { user, signIn, reload, notify } = useWorkspace();
  const [history, setHistory] = useLocal<LocalRun[]>("history", []),
    [upload, setUpload] = useState<LocalRun | null>(null),
    [vis, setVis] = useState<Row | null>(null),
    [next, setNext] = useState("private"),
    [remove, setRemove] = useState<Row | null>(null);
  const r = useApi("/runs", !!user);
  return (
    <>
      <PageTitle
        title="Benchmark history"
        sub="Review local measurements and manage the visibility of uploaded results."
      />
      <section className="panel pad">
        <div className="section-head">
          <h2>Local measurements</h2>
          <Badge>{history.length} results</Badge>
        </div>
        {history.length ? (
          history.map((x) => (
            <div className="list-row" key={x.id}>
              <div>
                <strong>{x.version_id}</strong>
                <br />
                <small>
                  {date(x.created)} · {x.passes.length} passes
                </small>
              </div>
              <span className="num right">
                {fmt(x.score)} {x.unit}
              </span>
              <button
                className="iconbtn"
                aria-label="Export measurement"
                onClick={() => saveFile("superbench-run.json", x)}
              >
                <Download size={15} />
              </button>
              <button
                className="iconbtn"
                aria-label="Review upload"
                onClick={() => (user ? setUpload(x) : signIn())}
              >
                <Upload size={15} />
              </button>
              <button
                className="iconbtn"
                aria-label="Remove local result"
                onClick={() => setRemove({ id: x.id, local: true })}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))
        ) : (
          <Empty title="No local measurements yet" icon={History}>
            Run a benchmark to start your performance history.
          </Empty>
        )}
        <Link href="/benchmark" className="text-link mt">
          Run benchmark
          <ArrowRight size={14} />
        </Link>
      </section>
      <section className="panel pad mt">
        <h2>Account submissions</h2>
        {!user ? (
          <button className="secondary mt" onClick={signIn}>
            Sign in to view submissions
          </button>
        ) : !r.data ? (
          <Load error={r.error} />
        ) : r.data.length ? (
          r.data.map((x: Row) => (
            <div className="list-row" key={x.id}>
              <Link href={"/result/" + x.id}>
                {x.version_id}
                <br />
                <small>
                  {date(x.created)} · {fmt(x.score)}
                </small>
              </Link>
              <button
                className="secondary right"
                onClick={() => {
                  setVis(x);
                  setNext(x.visibility);
                }}
              >
                {x.visibility}
              </button>
              <button
                className="iconbtn"
                aria-label="Delete submission"
                onClick={() => setRemove(x)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        ) : (
          <Empty title="No uploaded results" icon={LockKeyhole}>
            Approved uploads are private by default.
          </Empty>
        )}
      </section>
      {upload && (
        <UploadReview
          record={upload}
          close={() => setUpload(null)}
          done={(id) => {
            setHistory(
              history.map((r) =>
                r.id === upload.id ? { ...r, uploaded: id } : r,
              ),
            );
            setUpload(null);
            reload();
            notify("Private result uploaded.");
          }}
        />
      )}
      {vis && (
        <Modal title="Change result visibility" close={() => setVis(null)}>
          <p>
            Public results appear in discovery and may qualify for rankings.
            Anyone who receives an unlisted link can read it. Private results
            are available only to you.
          </p>
          <label className="field mt">
            Visibility
            <select value={next} onChange={(e) => setNext(e.target.value)}>
              <option>private</option>
              <option>unlisted</option>
              <option>public</option>
            </select>
          </label>
          <button
            className="primary full mt"
            onClick={async () => {
              try {
                await api("/runs/" + vis.id + "/visibility", "PUT", {
                  visibility: next,
                  publish_consent: next !== "private",
                });
                reload();
                setVis(null);
                notify("Visibility updated.");
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            {next === "private"
              ? "Make private"
              : "Approve " + next + " sharing"}
          </button>
        </Modal>
      )}
      {remove && (
        <Confirm
          title="Delete this measurement?"
          body={
            remove.local
              ? "This removes the measurement from this browser."
              : "This removes the server submission, its measurements and its ranking eligibility."
          }
          danger
          close={() => setRemove(null)}
          action={async () => {
            if (remove.local)
              setHistory(history.filter((x) => x.id !== remove.id));
            else {
              await api("/runs/" + remove.id, "DELETE");
              reload();
            }
          }}
        />
      )}
    </>
  );
}
function Settings() {
  const { user, notify, reload, signIn } = useWorkspace();
  const [theme, setTheme] = useLocal("theme", "dark"),
    [code, setCode] = useState(""),
    [bio, setBio] = useState(""),
    [pair, setPair] = useState(""),
    [logout, setLogout] = useState(false);
  const prof = useApi("/profiles/" + user?.username, !!user);
  useEffect(() => {
    if (prof.data) setBio(prof.data.bio || "");
  }, [prof.data]);
  return (
    <>
      <PageTitle
        title="Settings"
        sub="Manage appearance, account details and native application access."
      />
      <div className="split">
        <section className="panel pad stack" style={{ alignSelf: "start" }}>
          <h2>Appearance</h2>
          <label className="field">
            Interface theme
            <select
              value={theme}
              onChange={(e) => {
                setTheme(e.target.value);
                document.documentElement.dataset.theme = e.target.value;
              }}
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
              <option value="system">Follow system</option>
            </select>
          </label>
          <Link href="/privacy" className="text-link">
            Privacy and consent controls
            <ArrowRight size={14} />
          </Link>
        </section>
        <section className="panel pad stack">
          <h2>Account settings</h2>
          {!user ? (
            <button className="primary" onClick={signIn}>
              Sign in
            </button>
          ) : (
            <>
              <strong>{user.username}</strong>
              <Badge tone={user.verified ? "cyan" : ""}>
                {user.verified
                  ? "Email verified"
                  : "Email verification required"}
              </Badge>
              {!user.verified && (
                <form
                  className="form-stack"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api("/auth/verify", "POST", { token: code });
                      reload();
                      notify("Email address verified.");
                    } catch (e) {
                      notify((e as Error).message);
                    }
                  }}
                >
                  <label>
                    Email verification code
                    <input
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </label>
                  <button className="secondary">Verify email</button>
                </form>
              )}
              <label className="field">
                Public biography
                <textarea
                  value={bio}
                  maxLength={350}
                  onChange={(e) => setBio(e.target.value)}
                />
              </label>
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    await api("/profile", "PUT", { bio });
                    reload();
                    notify("Public biography saved.");
                  } catch (e) {
                    notify((e as Error).message);
                  }
                }}
              >
                Save public biography
              </button>
              <label className="field">
                Public profile picture · 2 MB maximum
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const data = new FormData();
                    data.append("file", file);
                    try {
                      await api("/profile/image", "POST", data);
                      reload();
                      notify("Profile picture updated.");
                    } catch (err) {
                      notify((err as Error).message);
                    }
                  }}
                />
              </label>
              <Link className="text-link" href={"/profiles/" + user.username}>
                View public profile
                <ArrowUpRight size={14} />
              </Link>
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    setPair((await api("/link/code", "POST")).code);
                  } catch (e) {
                    notify((e as Error).message);
                  }
                }}
              >
                <KeyRound size={14} />
                Generate one-time pairing code
              </button>
              {pair && (
                <div>
                  <small>
                    Enter this code only in your trusted client within 5
                    minutes.
                  </small>
                  <pre>{pair}</pre>
                </div>
              )}
              <AccountOptions />
              <button className="secondary" onClick={() => setLogout(true)}>
                Sign out
              </button>
            </>
          )}
        </section>
      </div>
      {logout && (
        <Confirm
          title="Sign out of SuperBench?"
          body="Your local device profile and measurements will remain in this browser."
          close={() => setLogout(false)}
          action={async () => {
            await api("/auth/logout", "POST");
            reload();
          }}
        />
      )}
    </>
  );
}
function Privacy() {
  const { user, notify, reload, signIn } = useWorkspace(),
    [remove, setRemove] = useState(false),
    [scan, setScan] = useLocal("scan-consent", false),
    [bench, setBench] = useLocal("benchmark-consent", false),
    [clear, setClear] = useState(false);
  const records = useApi("/consents", !!user);
  const account = async (stage: string, granted: boolean) => {
    try {
      await api("/consents", "POST", { stage, granted });
      reload();
      notify("Permission updated.");
    } catch (e) {
      notify((e as Error).message);
    }
  };
  return (
    <>
      <PageTitle
        title="Privacy center"
        sub="Review permissions, export your records and remove saved information."
      />
      <div className="split">
        <section className="panel pad stack">
          <div className="title-icon">
            <ShieldCheck size={18} />
            <h2>Device permissions</h2>
          </div>
          <p className="sub">
            Each scan and benchmark requires fresh permission. Revocation stops
            future permission reuse. Previously stored records can be removed
            below.
          </p>
          {[
            ["Local specification scan", scan, () => setScan(false)],
            ["Local benchmark execution", bench, () => setBench(false)],
          ].map(([name, on, fn]: any) => (
            <div className="list-row" key={name}>
              <span>{name}</span>
              <Badge>{on ? "Last run allowed" : "No permission"}</Badge>
              {on && (
                <button className="text-link right" onClick={fn}>
                  Revoke
                </button>
              )}
            </div>
          ))}
          <button
            className="secondary"
            onClick={() =>
              saveFile("superbench-local-export.json", {
                schema_version: 1,
                configuration: stored("config", blank),
                history: stored("history", []),
                saved: stored("saved", []),
              })
            }
          >
            <Download size={14} />
            Export local data
          </button>
          <button className="secondary danger" onClick={() => setClear(true)}>
            Clear local research data
          </button>
          <Link className="text-link" href="/privacy-policy">
            Read privacy policy
            <ArrowRight size={14} />
          </Link>
        </section>
        <section className="panel pad stack">
          <h2>Stored account data</h2>
          {!user ? (
            <>
              <p className="sub">
                Sign in to review uploads, consent records and account deletion
                options.
              </p>
              <button className="secondary" onClick={signIn}>
                Sign in
              </button>
            </>
          ) : (
            <>
              <Link href="/history" className="text-link">
                Manage result visibility and deletion
                <ArrowRight size={14} />
              </Link>
              <Link href="/devices" className="text-link">
                Review registered devices
                <ArrowRight size={14} />
              </Link>
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    saveFile(
                      "superbench-account-export.json",
                      await api("/privacy/export"),
                    );
                  } catch (e) {
                    notify((e as Error).message);
                  }
                }}
              >
                <Download size={14} />
                Download personal data
              </button>
              <h3>Optional permissions</h3>
              {["research", "alerts"].map((s) => {
                const latest = records.data?.find((r: Row) => r.stage === s);
                return (
                  <label className="checkline" key={s}>
                    <input
                      type="checkbox"
                      checked={!!latest?.granted}
                      onChange={(e) => account(s, e.target.checked)}
                    />
                    {s === "research"
                      ? "Allow future research processing"
                      : "Subscribe to hardware update alerts"}
                  </label>
                );
              })}
              <h3>Consent history</h3>
              <div className="scroll-list">
                {records.data?.length ? (
                  records.data.map((r: Row) => (
                    <div className="definition" key={r.id}>
                      <span>
                        {label(r.stage)} · {r.granted ? "Granted" : "Revoked"}
                      </span>
                      <small>{date(r.created)}</small>
                    </div>
                  ))
                ) : (
                  <p className="sub">No consent records yet.</p>
                )}
              </div>
              <button
                className="secondary danger"
                onClick={() => setRemove(true)}
              >
                Delete account and personal data
              </button>
            </>
          )}
        </section>
      </div>
      {clear && (
        <Confirm
          title="Clear local research data?"
          body="This permanently removes local measurements, device specifications, saved configurations and local permissions from this browser."
          close={() => setClear(false)}
          danger
          action={() => {
            [
              "history",
              "config",
              "saved",
              "scan-consent",
              "benchmark-consent",
            ].forEach((k) => localStorage.removeItem("sb-" + k));
            setScan(false);
            setBench(false);
            notify("Local research data cleared.");
          }}
        />
      )}
      {remove && (
        <Confirm
          title="Permanently delete your account?"
          body="Your devices, uploads, profile picture, contributions and active sessions will be deleted. Backup expiry follows the deployment retention policy."
          danger
          close={() => setRemove(false)}
          action={async () => {
            await api("/account", "DELETE");
            reload();
            notify("Account deleted.");
          }}
        />
      )}
    </>
  );
}
function Social({ route, id }: { route: string; id?: string }) {
  const { user, notify, signIn, reload, go } = useWorkspace();
  const [name, setName] = useState(""),
    [post, setPost] = useState(false),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [report, setReport] = useState(""),
    [reason, setReason] = useState("");
  const r = useApi(
    route === "community"
      ? "/community"
      : "/profiles/" + encodeURIComponent(id || ""),
    route === "community" || !!id,
  );
  async function action(path: string, data?: Row) {
    if (!user) {
      signIn();
      return false;
    }
    try {
      let x = await api(path, "POST", data);
      notify(x.active === false ? "Removed." : "Saved.");
      reload();
      return true;
    } catch (e) {
      notify((e as Error).message);
      return false;
    }
  }
  return (
    <>
      <PageTitle
        title={
          route === "community"
            ? "Community"
            : id
              ? String(id)
              : "User profiles"
        }
        sub={
          route === "community"
            ? "Share reproducible findings and discuss hardware performance."
            : "Public research contributions and published benchmark records."
        }
      >
        {route === "community" && (
          <button
            className="primary"
            onClick={() => (user ? setPost(true) : signIn())}
          >
            <Plus size={14} />
            New discussion
          </button>
        )}
      </PageTitle>
      {route === "community" ? (
        <section className="panel pad">
          <h2>Research discussions</h2>
          {!r.data ? (
            <Load error={r.error} />
          ) : !r.data.length ? (
            <Empty icon={MessageSquare} title="No discussions yet">
              Start a discussion with a measured observation or a reproducible
              configuration.
            </Empty>
          ) : (
            r.data.map((x: Row) => (
              <article className="result-card" key={x.id}>
                <h3>{x.title}</h3>
                <p className="sub">{x.body}</p>
                <div className="flex mt">
                  <Link href={"/profiles/" + x.username} className="text-link">
                    {x.username}
                  </Link>
                  <small>{date(x.created)}</small>
                  <button
                    className="text-link right"
                    onClick={() => (user ? setReport(x.id) : signIn())}
                  >
                    <Flag size={12} />
                    Report
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      ) : !id ? (
        <form
          className="panel pad form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            go("/profiles/" + encodeURIComponent(name.toLowerCase()));
          }}
        >
          <label>
            Find a public username
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button className="primary">View profile</button>
        </form>
      ) : !r.data ? (
        <Load error={r.error} />
      ) : (
        <section className="panel pad stack">
          <div className="flex">
            {r.data.image ? (
              <img
                src={"/api/v1/profiles/" + id + "/image"}
                width={48}
                height={48}
                alt="Profile picture"
              />
            ) : (
              <span className="avatar">
                <UserRound size={18} />
              </span>
            )}
            <h2>{r.data.username}</h2>
            <Badge>{r.data.followers} followers</Badge>
          </div>
          <p className="sub">
            {r.data.bio || "This researcher has not added a biography."}
          </p>
          {user?.username !== id && (
            <div className="flex">
              <button
                className="secondary"
                onClick={() => action("/social/follow/" + r.data.id)}
              >
                Toggle follow
              </button>
              <button
                className="secondary"
                onClick={() => action("/social/block/" + r.data.id)}
              >
                Toggle block
              </button>
            </div>
          )}
          <h3>Public benchmarks</h3>
          {r.data.runs.length ? (
            r.data.runs.map((x: Row) => (
              <Link className="list-row" key={x.id} href={"/result/" + x.id}>
                {x.version_id}
                <span className="num right">{fmt(x.score)}</span>
              </Link>
            ))
          ) : (
            <Empty title="No public benchmarks" />
          )}
        </section>
      )}
      {post && (
        <Modal title="New public discussion" close={() => setPost(false)}>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await action("/community", { title, body })) {
                setPost(false);
                setTitle("");
                setBody("");
              }
            }}
          >
            <label>
              Title
              <input
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Research finding
              <textarea
                required
                maxLength={2000}
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            <button className="primary">Publish discussion</button>
          </form>
        </Modal>
      )}
      {report && (
        <Modal title="Report discussion" close={() => setReport("")}>
          <label className="field">
            Reason
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button
            className="primary mt"
            disabled={reason.trim().length < 3}
            onClick={async () => {
              if (
                await action("/community/" + report + "/report", { reason })
              ) {
                setReport("");
                setReason("");
              }
            }}
          >
            Send report
          </button>
        </Modal>
      )}
    </>
  );
}
function Dashboard() {
  const { user, go } = useWorkspace();
  const [saved, setSaved] = useLocal<Row[]>("saved", []),
    [history] = useLocal<LocalRun[]>("history", []);
  return (
    <>
      <PageTitle
        title="My dashboard"
        sub={
          user
            ? "Research workspace for " + user.username
            : "Your local research workspace."
        }
      />
      <div className="quick-links">
        {[
          ["My devices", "/devices"],
          ["Benchmark history · " + history.length + " local", "/history"],
          ["Privacy center", "/privacy"],
          ["Account settings", "/settings"],
        ].map(([s, url]) => (
          <button key={url} className="panel" onClick={() => go(url)}>
            {s}
            <ArrowUpRight size={14} />
          </button>
        ))}
      </div>
      <section className="panel pad">
        <h2>Saved configurations</h2>
        {!saved.length ? (
          <Empty title="No saved configurations">
            Save a configuration from its detail page to return to it here.
          </Empty>
        ) : (
          saved.map((g, i) => (
            <div className="list-row" key={i}>
              <Link
                href={
                  "/configuration/" +
                  g.key +
                  "?version=" +
                  g.version +
                  "&dataset=" +
                  g.dataset
                }
              >
                {g.fields.cpu} · {g.fields.os}
                <br />
                <small>{g.dataset} dataset</small>
              </Link>
              <button
                className="iconbtn right"
                onClick={() => setSaved(saved.filter((_, j) => i !== j))}
                aria-label="Remove saved configuration"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </section>
    </>
  );
}
function Inbox({ admin }: { admin: boolean }) {
  const { user, notify, reload } = useWorkspace();
  const r = useApi(
    admin ? "/admin/reports" : "/notifications",
    !!user && (!admin || user.role === "admin"),
  );
  return (
    <>
      <PageTitle
        title={admin ? "Administrative dashboard" : "Notifications"}
        sub={
          admin
            ? "Review reported community content."
            : "Updates about your research account."
        }
      />
      <Gate>
        {admin && user?.role !== "admin" ? (
          <div className="panel">
            <Empty icon={LockKeyhole} title="Administrator access required" />
          </div>
        ) : (
          <section className="panel pad">
            {!r.data ? (
              <Load error={r.error} />
            ) : !r.data.length ? (
              <Empty
                icon={admin ? ShieldCheck : Bell}
                title={admin ? "No open reports" : "You're all caught up"}
              />
            ) : (
              <>
                {r.data.map((x: Row) => (
                  <div className="list-row" key={x.id}>
                    <span>{admin ? x.reason + " · " + x.body : x.message}</span>
                    {admin ? (
                      ["hide", "dismiss"].map((a) => (
                        <button
                          className="secondary"
                          key={a}
                          onClick={async () => {
                            try {
                              await api(
                                "/admin/reports/" + x.id + "/" + a,
                                "POST",
                              );
                              reload();
                            } catch (e) {
                              notify((e as Error).message);
                            }
                          }}
                        >
                          {label(a)}
                        </button>
                      ))
                    ) : (
                      <small className="right">
                        {x.is_read ? "Read" : "New"}
                      </small>
                    )}
                  </div>
                ))}
                {!admin && (
                  <button
                    className="secondary mt"
                    onClick={async () => {
                      await api("/notifications/read", "POST");
                      reload();
                    }}
                  >
                    Mark all as read
                  </button>
                )}
              </>
            )}
          </section>
        )}
      </Gate>
    </>
  );
}
const guides: Record<string, [string, string][]> = {
  methodology: [
    [
      "Versioned workloads",
      "SuperBench records the workload identity, fixed parameters, pass values, duration, units, client-reported conditions and scoring version. One untimed warm-up precedes each measured series. All measurements describe the browser environment.",
    ],
    [
      "Scoring and integrity",
      "The score is the median measured throughput across passes. Relative spread is (maximum − minimum) / median. Interrupted runs are discarded. A spread above 20% excludes the result from ranking. Client reports are self-reported.",
    ],
    [
      "Comparable groups",
      "Rankings use a single workload and scoring version, a device category, and one best public result per contributor. Higher throughput ranks first. Equal scores use the earliest submission, then the record identifier. Unknown GPU render paths are excluded from competitive rankings.",
    ],
    [
      "Graphics and frame times",
      "The WebGL 2 fragment workload renders at 640 × 360. Each of 32 frames is synchronized by a one-pixel readback. Local exports retain frame durations. Average FPS is frames divided by elapsed seconds. For 1% and 0.1% lows, divide 1000 by the average of the slowest ceil(N × fraction) frame times in milliseconds. Small samples limit tail estimates.",
    ],
    [
      "Interpreting results",
      "Inspect sample size, independent contributors, version, cooling, browser and power profile. Percentile bands describe sample dispersion. They are not confidence intervals. WebGPU compute, WebGL rendering, native workloads and network measurements require separate comparisons.",
    ],
  ],
  "privacy-policy": [
    [
      "Permission and local processing",
      "Device inspection, benchmark execution, upload, publication and optional research processing each have separate controls. Browser inspection begins only after a consent dialog. Your local history and specifications stay in browser storage until you approve an upload.",
    ],
    [
      "Information stored",
      "Account creation stores the supplied email, normalized username and a password hash. Selected uploads include reviewed hardware fields, provenance, workload measurements and timing metadata. Public profiles can include a biography, picture and publicly shared research.",
    ],
    [
      "Connection metadata",
      "Web requests expose an IP address and ordinary HTTP metadata to the application and hosting provider. The development API disables access logs and uses short-lived, salted in-memory abuse-control keys. Check deployment proxy and backup retention settings before launch. SuperBench includes no advertising trackers.",
    ],
    [
      "Sharing and removal",
      "Private records are available to the owner. Unlisted records are available to anyone with the link. Public records participate in discovery. The Privacy center supports export, optional consent revocation and account deletion. Deleting an account removes active relational records and its profile image. Backups expire under the deployment retention policy.",
    ],
    [
      "Policy review",
      "This development policy documents the implementation. An operator must publish its identity, contact and rights-request process, jurisdiction-specific notices and retention schedule before a public launch.",
    ],
  ],
  terms: [
    [
      "Using SuperBench",
      "Submit measurements you have permission to share. Label hardware and conditions accurately. Keep personal identifiers, file paths and confidential information out of custom fields and community posts.",
    ],
    [
      "Community research",
      "Respect other researchers and their work. Fabricated measurements, impersonation, harassment and ranking manipulation are grounds for moderation. Report inappropriate public content from its discussion.",
    ],
    [
      "Performance advice",
      "Benchmark results depend on software, hardware, temperature and background activity. Recommendations are observational. You control any changes to your system.",
    ],
    [
      "Development terms",
      "These terms describe the development workspace. The operating entity, applicable law and legally reviewed public service terms must be supplied before public deployment.",
    ],
  ],
  documentation: [
    [
      "Start a hardware comparison",
      "Open Discover configurations and select components from the hardware catalog. Exact matching requires selected components to agree. Similarity weights give CPU and GPU four points each and memory two points. Open a configuration to inspect evidence, save it, or compare it with other systems.",
    ],
    [
      "Measure locally",
      "Choose a suite on Run benchmark. Review its workloads and approve execution. The worker stops on cancellation or if the tab becomes hidden. View locally saved results in Benchmark history.",
    ],
    [
      "Share deliberately",
      "Sign in, verify your email, and review a result’s upload payload. Uploading stores a private result. A separate visibility control in Benchmark history lets you approve public or unlisted sharing.",
    ],
    [
      "Native integration",
      "The versioned REST contract supports account pairing, configuration exchange, private submission and account controls. Generate a five-minute one-time code in Settings and exchange it on the native client. Only registered workload schemas may be submitted.",
    ],
  ],
};
function Docs({ route }: { route: string }) {
  return (
    <>
      <PageTitle
        title={paths[route]}
        sub={
          route === "documentation"
            ? "Guides, API contracts and research methods."
            : undefined
        }
      />
      <div className="tabs">
        {["documentation", "methodology", "privacy-policy", "terms"].map(
          (k) => (
            <Link
              className={route === k ? "active" : ""}
              key={k}
              href={"/" + k}
            >
              {paths[k]}
            </Link>
          ),
        )}
      </div>
      <article className="panel pad prose">
        {guides[route].map(([heading, text]) => (
          <section key={heading}>
            <h3>{heading}</h3>
            <p>{text}</p>
          </section>
        ))}
        <div className="flex mt">
          <a href="/api/v1/openapi.json" className="secondary">
            <FileJson size={14} />
            OpenAPI specification
          </a>
          <Link href="/privacy" className="secondary">
            <ShieldCheck size={14} />
            Privacy center
          </Link>
        </div>
      </article>
      {route === "documentation" && (
        <div className="panel pad mt">
          <h2>Workspace directory</h2>
          <div className="quick-links">
            {Object.entries(paths)
              .filter(([k]) => !["configuration", "result", ""].includes(k))
              .map(([k, n]) => (
                <Link className="text-link" key={k} href={"/" + k}>
                  {n}
                  <ArrowRight size={12} />
                </Link>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
function DownloadPage() {
  return (
    <>
      <PageTitle
        title="Download SuperBench"
        sub="Use the browser benchmark engine today and connect compatible clients through the shared API."
      />
      <section className="panel pad stack">
        <h2>Browser edition</h2>
        <p className="sub">
          Run local measurements in a modern browser. No installation is
          required.
        </p>
        <Link
          href="/benchmark"
          className="primary"
          style={{ width: "max-content" }}
        >
          Open benchmark runner
          <ArrowRight size={14} />
        </Link>
      </section>
      <section className="panel pad mt stack">
        <h2>Native applications</h2>
        <p className="sub">
          Signed SuperBench binaries for Windows, macOS, Linux, Android and iOS
          have not been released. Developers can integrate using the versioned
          API and local JSON format.
        </p>
        <div className="flex">
          <a
            className="secondary"
            download="superbench-openapi.json"
            href="/api/v1/openapi.json"
          >
            <Download size={14} />
            Download API contract
          </a>
          <Link className="secondary" href="/settings">
            Account pairing
            <ArrowRight size={14} />
          </Link>
        </div>
      </section>
    </>
  );
}
export default function Personal({
  route,
  id,
}: {
  route: string;
  id?: string;
}) {
  if (guides[route]) return <Docs route={route} />;
  switch (route) {
    case "devices":
      return <Devices />;
    case "history":
      return <HistoryPage />;
    case "privacy":
      return <Privacy />;
    case "settings":
      return <Settings />;
    case "community":
    case "profiles":
      return <Social route={route} id={id} />;
    case "dashboard":
      return <Dashboard />;
    case "notifications":
    case "admin":
      return <Inbox admin={route === "admin"} />;
    case "download":
      return <DownloadPage />;
    default:
      return (
        <div className="panel">
          <Empty title="Page unavailable">
            <Link href="/">Return to overview</Link>
          </Empty>
        </div>
      );
  }
}

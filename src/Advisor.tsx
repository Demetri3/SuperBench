"use client";
import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FileBarChart2, ShieldCheck } from "lucide-react";
import {
  api,
  Badge,
  Empty,
  fmt,
  Modal,
  Row,
  useApi,
  useWorkspace,
} from "./lib";
export default function Advisor() {
  const { user, notify, signIn } = useWorkspace(),
    runs = useApi("/runs", !!user);
  const [id, setId] = useState(""),
    [consent, setConsent] = useState(false),
    [report, setReport] = useState<Row | null>(null),
    [busy, setBusy] = useState(false);
  return (
    <section className="panel pad stack mb">
      <div className="section-head">
        <h2>Your performance report</h2>
        <Badge>Statistical advisor</Badge>
      </div>
      <p className="sub">
        Compare one of your measurements against independent contributors with
        matching hardware. Analysis runs on the SuperBench server.
      </p>
      {!user ? (
        <button
          className="secondary"
          style={{ width: "max-content" }}
          onClick={signIn}
        >
          Sign in to select a result
        </button>
      ) : (
        <>
          <label className="field">
            Private account result
            <select
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setReport(null);
              }}
            >
              <option value="">Choose a benchmark</option>
              {runs.data?.map((r: Row) => (
                <option key={r.id} value={r.id}>
                  {r.version_id} · {fmt(r.score)} · {r.created.slice(0, 10)}
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            disabled={!id || busy}
            style={{ width: "max-content" }}
            onClick={() => setConsent(true)}
          >
            Review analysis request
          </button>
        </>
      )}
      {consent && (
        <Modal
          title="Allow private statistical analysis?"
          close={() => setConsent(false)}
        >
          <p>
            The server will read the selected result, CPU, GPU, RAM and device
            category to compare contributor medians. The report is stored in
            your account. Processing stays within SuperBench.
          </p>
          <pre>
            {JSON.stringify({ run_id: id, research_consent: true }, null, 2)}
          </pre>
          <button
            className="primary full"
            onClick={async () => {
              setConsent(false);
              setBusy(true);
              try {
                setReport(
                  await api("/advisor", "POST", {
                    run_id: id,
                    research_consent: true,
                  }),
                );
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Approve and generate report
          </button>
        </Modal>
      )}
      {report && (
        <div className="panel pad stack">
          <div className="section-head">
            <h3>{report.status}</h3>
            <Badge>{report.contributors} contributors</Badge>
          </div>
          <p className="sub">{report.finding}</p>
          {report.baseline !== undefined && (
            <p>
              Reference median <b className="num">{fmt(report.baseline)}</b> ·
              95% bootstrap interval {report.interval.map(fmt).join(" – ")} ·
              Observed difference {report.difference_pct}%
            </p>
          )}
          <p>{report.action}</p>
          {report.quality && <p className="notice">{report.quality}</p>}
          <div className="flex">
            <Link className="text-link" href={"/result/" + report.run_id}>
              Your measurement
              <ArrowUpRight size={13} />
            </Link>
            <Link className="text-link" href="/methodology">
              Methodology
              <ArrowUpRight size={13} />
            </Link>
            {report.references.map((s: string, i: number) => (
              <Link className="text-link" key={s} href={"/result/" + s}>
                Reference {i + 1}
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

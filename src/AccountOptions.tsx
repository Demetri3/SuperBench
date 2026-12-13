"use client";
import React, { useState } from "react";
import { api, Modal, useApi, useWorkspace } from "./lib";
export default function AccountOptions() {
  const { user, notify, reload } = useWorkspace(),
    pref = useApi("/preferences", !!user);
  const [name, setName] = useState(""),
    [confirm, setConfirm] = useState(false);
  return (
    <>
      <h3>Social preferences</h3>
      {[
        ["allow_follows", "Allow followers"],
        ["allow_comments", "Allow comments on my public results"],
      ].map(([k, t]) => (
        <label className="checkline" key={k}>
          <input
            type="checkbox"
            checked={!!pref.data?.[k]}
            disabled={!pref.data}
            onChange={async (e) => {
              try {
                await api("/preferences", "PUT", {
                  ...pref.data,
                  [k]: e.target.checked,
                });
                reload();
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          />
          {t}
        </label>
      ))}
      <button className="secondary" onClick={() => setConfirm(true)}>
        Change username
      </button>
      {confirm && (
        <Modal
          title="Change your public username?"
          close={() => setConfirm(false)}
        >
          <p>
            You can change your username once every 30 days. Your public profile
            link will change.
          </p>
          <label className="field mt">
            New username
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <button
            className="primary full mt"
            disabled={name.length < 3}
            onClick={async () => {
              try {
                await api("/profile/username", "PUT", { name });
                reload();
                setConfirm(false);
                notify("Username updated.");
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            Confirm username change
          </button>
        </Modal>
      )}
    </>
  );
}

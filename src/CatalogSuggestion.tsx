"use client";
import React, { useState } from "react";
import { Plus } from "lucide-react";
import { api, Modal, useWorkspace } from "./lib";
export default function CatalogSuggestion() {
  const { user, signIn, notify, reload } = useWorkspace();
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [kind, setKind] = useState("CPU"),
    [vendor, setVendor] = useState("");
  return (
    <>
      <button
        className="secondary"
        onClick={() => (user ? setOpen(true) : signIn())}
      >
        <Plus size={14} />
        Suggest component
      </button>
      {open && (
        <Modal
          title="Suggest a public catalog entry"
          close={() => setOpen(false)}
        >
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api("/hardware/suggestions", "POST", {
                  name,
                  kind,
                  vendor,
                  submission_consent: true,
                });
                reload();
                setOpen(false);
                notify("Catalog entry submitted for review.");
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            <p>
              These product details will be visible in the hardware catalog with
              a pending review status.
            </p>
            <label>
              Component category
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {[
                  "CPU",
                  "GPU",
                  "SOC",
                  "RAM",
                  "Motherboard",
                  "Storage",
                  "Smartphone",
                  "Tablet",
                  "Laptop",
                  "Handheld",
                  "OS",
                  "Driver",
                  "Firmware",
                  "Update",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Product name
              <input
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Manufacturer
              <input
                maxLength={60}
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
              />
            </label>
            <button className="primary">Publish suggestion for review</button>
          </form>
        </Modal>
      )}
    </>
  );
}

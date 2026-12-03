"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";
import { Field, Modal } from "./kit";
import { ClientForm } from "./forms";
import { matchText, useStore } from "@/lib/store";
import type { DocKind } from "@/lib/model";

export function NewDocDialog({ kind, onClose }: { kind: Exclude<DocKind, "avoir">; onClose: () => void }) {
  const { db, newDoc } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [clientId, setClientId] = useState("");
  const [carId, setCarId] = useState("");
  const [creating, setCreating] = useState(false);
  const clients = useMemo(
    () =>
      db.clients
        .filter((c) => matchText(`${c.name} ${c.phone} ${db.cars.filter((x) => x.clientId === c.id).map((x) => x.plate).join(" ")}`, q))
        .sort((a, b) => a.name.localeCompare(b.name, "fr"))
        .slice(0, 40),
    [db, q],
  );
  const cars = db.cars.filter((c) => c.clientId === clientId);

  const create = () => {
    const car = cars.find((c) => c.id === carId);
    const id = newDoc({ kind, clientId, carId: car?.id, km: car?.km });
    if (id) router.push(`/facturation/${id}`);
    onClose();
  };

  return (
    <>
      <Modal
        title={kind === "devis" ? "Nouveau devis" : "Nouvelle facture"}
        onClose={onClose}
        footer={
          <>
            <button className="btn btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button className="btn btn-primary" disabled={!clientId} onClick={create}>
              <Icon name="FilePlus" size={18} /> Créer le brouillon
            </button>
          </>
        }
      >
        <div className="row">
          <div className="search" style={{ position: "relative", flex: 1 }}>
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un client (nom, téléphone, plaque)" aria-label="Rechercher un client" />
          </div>
          <button className="btn btn-secondary" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={18} /> Client
          </button>
        </div>
        <div className="picker" role="listbox" aria-label="Clients">
          {clients.map((c) => (
            <button
              key={c.id}
              role="option"
              aria-selected={clientId === c.id}
              style={clientId === c.id ? { borderColor: "var(--ink)", boxShadow: "0 0 0 1px var(--ink)" } : undefined}
              onClick={() => {
                setClientId(c.id);
                setCarId(db.cars.find((x) => x.clientId === c.id)?.id ?? "");
              }}
            >
              <span>
                <strong>{c.name}</strong>
                <small>{c.phone}</small>
              </span>
              {clientId === c.id && <Icon name="Check" size={18} />}
            </button>
          ))}
        </div>
        {clientId && (
          <Field label="Véhicule concerné">
            <select className="select" value={carId} onChange={(e) => setCarId(e.target.value)}>
              <option value="">Sans véhicule (vente comptoir)</option>
              {cars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.brand} {c.model} · {c.plate || "sans plaque"}
                </option>
              ))}
            </select>
          </Field>
        )}
      </Modal>
      {creating && (
        <ClientForm
          onClose={() => setCreating(false)}
          onSaved={(c) => {
            setClientId(c.id);
            setQ(c.name);
          }}
        />
      )}
    </>
  );
}

"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { Badge, Empty, download, SearchBox, toCsv } from "@/components/kit";
import { ClientForm } from "@/components/forms";
import { matchText, useStore } from "@/lib/store";
import { clientStats } from "@/lib/stats";
import { eur } from "@/lib/money";
import { fmtDate } from "@/lib/dates";

type Filter = "all" | "particulier" | "professionnel" | "due";

export default function ClientsPage() {
  const { db } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filter>("all");
  const [creating, setCreating] = useState(false);

  const rows = useMemo(
    () =>
      db.clients
        .map((c) => ({ c, s: clientStats(db, c.id), cars: db.cars.filter((x) => x.clientId === c.id) }))
        .filter(({ c, s, cars }) => {
          if (f === "due" && s.due <= 0) return false;
          if ((f === "particulier" || f === "professionnel") && c.kind !== f) return false;
          return matchText(`${c.name} ${c.phone} ${c.email} ${c.city} ${cars.map((x) => `${x.plate} ${x.brand} ${x.model}`).join(" ")}`, q);
        })
        .sort((a, b) => a.c.name.localeCompare(b.c.name, "fr")),
    [db, q, f],
  );

  const exportCsv = () =>
    download(
      "clients.csv",
      toCsv([
        ["Nom", "Type", "Téléphone", "E-mail", "Adresse", "Code postal", "Ville", "Consentement SMS", "Consentement e-mail", "CA HT", "Reste dû"],
        ...rows.map(({ c, s }) => [c.name, c.kind, c.phone, c.email, c.address, c.zip, c.city, c.consentSms ? "oui" : "non", c.consentEmail ? "oui" : "non", s.revenue, s.due]),
      ]),
      "text/csv",
    );

  return (
    <>
      <PageHeader title="Clients" />
      <div className="pad">
        <div className="toolbar">
          <SearchBox value={q} onChange={setQ} placeholder="Nom, téléphone, plaque, ville…" />
          <div className="seg" role="group" aria-label="Filtrer">
            {(
              [
                ["all", "Tous"],
                ["particulier", "Particuliers"],
                ["professionnel", "Pros"],
                ["due", "Avec impayés"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>
                {l}
              </button>
            ))}
          </div>
          <span className="grow" />
          <button className="btn btn-secondary" onClick={exportCsv}>
            <Icon name="Download" size={18} /> Exporter
          </button>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={18} /> Nouveau client
          </button>
        </div>
        <p className="muted mt" style={{ fontSize: 13 }}>
          {rows.length} client{rows.length > 1 ? "s" : ""}
        </p>
        <div className="mt" style={{ marginTop: 10, paddingBottom: 40 }}>
          {rows.length === 0 ? (
            <Empty icon="UserRound">Aucun client ne correspond.</Empty>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Contact</th>
                    <th>Véhicules</th>
                    <th>Dernier passage</th>
                    <th className="r">CA HT</th>
                    <th className="r">Reste dû</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ c, s, cars }) => (
                    <tr key={c.id} className="click" onClick={() => router.push(`/clients/${c.id}`)}>
                      <td>
                        <strong>{c.name}</strong>
                        <small>
                          {c.kind === "professionnel" ? "Professionnel" : "Particulier"}
                          {c.city ? ` · ${c.city}` : ""}
                        </small>
                      </td>
                      <td className="nowrap">
                        {c.phone || "—"}
                        <small>{c.email}</small>
                      </td>
                      <td>
                        {cars.slice(0, 2).map((x) => (
                          <div key={x.id} className="nowrap">
                            {x.brand} {x.model} <span className="mono muted">{x.plate}</span>
                          </div>
                        ))}
                        {cars.length > 2 && <small>+ {cars.length - 2} autre(s)</small>}
                      </td>
                      <td className="nowrap">{s.last ? fmtDate(s.last) : "—"}</td>
                      <td className="r mono">{eur(s.revenue, 0)}</td>
                      <td className="r">{s.due > 0 ? <Badge tone="amber">{eur(s.due)}</Badge> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      {creating && <ClientForm onClose={() => setCreating(false)} onSaved={(c) => router.push(`/clients/${c.id}`)} />}
    </>
  );
}

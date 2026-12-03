"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { Empty, SearchBox } from "@/components/kit";
import { dueBadge } from "@/components/DueBadge";
import { CarForm } from "@/components/forms";
import { VehicleImage } from "@/components/CarImage";
import { matchText, useStore } from "@/lib/store";
import { byId } from "@/lib/engine";
import { daysBetween, today } from "@/lib/dates";
import { FUELS } from "@/lib/model";

type Filter = "all" | "ct" | "service";

export default function ParcPage() {
  const { db, settings } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filter>("all");
  const [creating, setCreating] = useState(false);
  const on = today();

  const rows = useMemo(
    () =>
      db.cars
        .filter((c) => {
          const cli = byId(db.clients, c.clientId);
          if (f === "ct" && !(c.ctDue && daysBetween(on, c.ctDue) <= settings.reminders.ctDays)) return false;
          if (f === "service" && !((c.serviceDue && daysBetween(on, c.serviceDue) <= settings.reminders.serviceDays) || (c.serviceKm && c.serviceKm - c.km <= 1000))) return false;
          return matchText(`${c.plate} ${c.plate.replace(/-/g, "")} ${c.brand} ${c.model} ${c.version} ${c.vin} ${cli?.name ?? ""}`, q);
        })
        .sort((a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model)),
    [db, q, f, on, settings.reminders],
  );

  return (
    <>
      <PageHeader title="Fiches véhicules" />
      <div className="pad" style={{ paddingBottom: 40 }}>
        <div className="toolbar">
          <SearchBox value={q} onChange={setQ} placeholder="Plaque, VIN, marque, propriétaire…" />
          <div className="seg" role="group" aria-label="Filtrer">
            {(
              [
                ["all", "Tous"],
                ["ct", "CT à venir"],
                ["service", "Révision à venir"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>
                {l}
              </button>
            ))}
          </div>
          <span className="grow" />
          <button className="btn btn-primary" onClick={() => setCreating(true)} disabled={!db.clients.length} title={db.clients.length ? "" : "Créez d'abord un client"}>
            <Icon name="Plus" size={18} /> Nouveau véhicule
          </button>
        </div>
        <p className="muted mt" style={{ fontSize: 13, marginBottom: 10 }}>
          {rows.length} véhicule{rows.length > 1 ? "s" : ""}
        </p>
        {rows.length === 0 ? (
          <Empty icon="Car">Aucun véhicule ne correspond.</Empty>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: 96 }} />
                  <th>Véhicule</th>
                  <th>Immatriculation</th>
                  <th>Propriétaire</th>
                  <th className="r">Kilométrage</th>
                  <th>Contrôle technique</th>
                  <th>Révision</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="click" onClick={() => router.push(`/parc/${c.id}`)}>
                    <td>
                      <VehicleImage v={c} />
                    </td>
                    <td>
                      <strong>
                        {c.brand} {c.model}
                      </strong>
                      <small>
                        {[c.version, c.year, FUELS.find((x) => x.id === c.fuel)?.label].filter(Boolean).join(" · ")}
                      </small>
                    </td>
                    <td className="mono nowrap">{c.plate || "—"}</td>
                    <td>{byId(db.clients, c.clientId)?.name ?? "—"}</td>
                    <td className="r mono nowrap">{c.km.toLocaleString("fr-FR")} km</td>
                    <td className="nowrap">{dueBadge(c.ctDue, settings.reminders.ctDays) ?? "—"}</td>
                    <td className="nowrap">
                      {dueBadge(c.serviceDue, settings.reminders.serviceDays) ?? "—"}
                      {c.serviceKm ? <small>{c.serviceKm.toLocaleString("fr-FR")} km</small> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {creating && <CarForm onClose={() => setCreating(false)} onSaved={(c) => router.push(`/parc/${c.id}`)} />}
    </>
  );
}

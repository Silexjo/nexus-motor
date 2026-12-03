"use client";

import { Icon } from "@/components/Icon";
import { VehicleBrowser } from "@/components/VehicleBrowser";
import { VehicleImage } from "@/components/CarImage";
import { StatusPill } from "@/components/VehicleCard";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import type { Vehicle } from "@/lib/types";
import { Kpi } from "@/components/kit";
import { quoteState, reminders } from "@/lib/engine";
import { receivables } from "@/lib/stats";
import { eur, sign, totals } from "@/lib/money";
import { today } from "@/lib/dates";
import Link from "next/link";

function MiniList({ list, empty, onOpen }: { list: Vehicle[]; empty: string; onOpen: (id: string) => void }) {
  if (!list.length) return <p className="muted" style={{ padding: "10px 0" }}>{empty}</p>;
  return (
    <ul className="rlist">
      {list.map((v) => (
        <li key={v.id}>
          <button onClick={() => onOpen(v.id)}>
            <span className="th">
              <VehicleImage v={v} />
            </span>
            <span className="bd">
              <strong>
                {v.brand} {v.model} · {v.plate}
              </strong>
              <span>
                {v.block ?? v.client} · RDV {v.promised}
              </span>
            </span>
            <StatusPill v={v} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const { vehicles, db } = useStore();
  const { openVehicle } = useUi();
  const on = today();
  const monthHT = db.docs
    .filter((d) => (d.kind === "facture" || d.kind === "avoir") && d.status !== "brouillon" && d.date.startsWith(on.slice(0, 7)))
    .reduce((s, d) => s + sign(d) * totals(d.lines).ht, 0);
  const rec = receivables(db);
  const pending = db.docs.filter((d) => d.kind === "devis" && quoteState(d, on) === "envoye");
  const todo = reminders(db, on);
  const active = vehicles.filter((v) => v.stage !== "cloture");
  const watch = active.filter((v) => v.late || v.urgent || v.block);
  const ready = active.filter((v) => v.stage === "pret" || v.stage === "facturation");
  const revenue = active.reduce((s, v) => s + v.amount, 0);

  return (
    <>
      <VehicleBrowser title="Tableau de bord" showDate />
      <div className="pad">
        <div className="kpis">
          <Kpi label="Facturé ce mois (HT)" value={eur(monthHT, 0)} icon="ChartLine" href="/pilotage" />
          <Kpi label="À encaisser" value={eur(rec.reduce((s, r) => s + r.due, 0), 0)} icon="CircleDollarSign" sub={`${rec.length} facture(s)`} tone={rec.length ? "warn" : undefined} href="/facturation" />
          <Kpi label="Devis en attente" value={pending.length} icon="Hourglass" sub={eur(pending.reduce((s, d) => s + totals(d.lines).ttc, 0), 0) + " TTC"} href="/facturation" />
          <Kpi label="Relances à faire" value={todo.length} icon="Bell" sub={todo[0]?.label ?? "Rien à relancer"} tone={todo.length ? "warn" : "good"} href="/communication" />
        </div>
        <div className="lower">
          <section className="card" aria-labelledby="watch-t">
            <div className="card-h">
              <h3 id="watch-t">À surveiller</h3>
              <span className="muted" style={{ fontSize: 13 }}>
                {watch.length} point{watch.length > 1 ? "s" : ""} d&apos;attention
              </span>
            </div>
            <div className="card-b">
              <MiniList list={watch} empty="Rien à signaler : l'atelier est à jour." onOpen={openVehicle} />
            </div>
          </section>
          <section className="card" aria-labelledby="ready-t">
            <div className="card-h">
              <h3 id="ready-t">Prêts à restituer</h3>
              <span className="muted mono" style={{ fontSize: 13 }}>
                <Icon name="Receipt" size={14} /> {revenue.toLocaleString("fr-FR")} € en cours
              </span>
            </div>
            <div className="card-b">
              <MiniList list={ready} empty="Aucun véhicule prêt pour le moment." onOpen={openVehicle} />
              <p style={{ marginTop: 10, fontSize: 13 }}>
                <Link href="/communication">Voir toutes les relances →</Link>
              </p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

"use client";

import { Icon } from "@/components/Icon";
import { VehicleBrowser } from "@/components/VehicleBrowser";
import { VehicleImage } from "@/components/CarImage";
import { StatusPill } from "@/components/VehicleCard";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import type { Vehicle } from "@/lib/types";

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
  const { vehicles } = useStore();
  const { openVehicle } = useUi();
  const active = vehicles.filter((v) => v.stage !== "cloture");
  const watch = active.filter((v) => v.late || v.urgent || v.block);
  const ready = active.filter((v) => v.stage === "pret" || v.stage === "facturation");
  const revenue = active.reduce((s, v) => s + v.amount, 0);

  return (
    <>
      <VehicleBrowser title="Tableau de bord" showDate />
      <div className="pad">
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
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

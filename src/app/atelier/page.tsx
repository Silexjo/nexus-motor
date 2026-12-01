"use client";

import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { VehicleImage } from "@/components/CarImage";
import { StatusPill } from "@/components/VehicleCard";
import { GROUPS } from "@/lib/stages";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";

const GROUP_ICON: Record<string, string> = {
  reception: "ClipboardList",
  diagnostic: "Stethoscope",
  attente: "Hourglass",
  reparation: "Wrench",
  controle: "ShieldCheck",
  pret: "KeyRound",
};

export default function AtelierPage() {
  const { vehicles } = useStore();
  const { openVehicle } = useUi();
  return (
    <>
      <PageHeader title="Interventions" />
      <div className="pad">
        <div className="kanban" role="list" aria-label="Véhicules par étape">
          {GROUPS.map((g) => {
            const list = vehicles.filter((v) => g.stages.includes(v.stage));
            return (
              <section key={g.id} className="kcol" role="listitem" aria-label={`${g.label}, ${list.length} véhicule(s)`}>
                <h3>
                  <Icon name={GROUP_ICON[g.id]} size={18} />
                  {g.label}
                  <span className="n">{list.length}</span>
                </h3>
                {list.map((v) => (
                  <button key={v.id} className="kcard" onClick={() => openVehicle(v.id)}>
                    <span className="km" style={{ display: "grid" }}>
                      <VehicleImage v={v} />
                      <span className="pl3">{v.plate}</span>
                    </span>
                    <span className="kb">
                      <strong>
                        {v.brand} {v.model}
                      </strong>
                      <span>
                        {v.client} · {v.mech}
                      </span>
                      <StatusPill v={v} />
                    </span>
                  </button>
                ))}
                {!list.length && <p className="muted" style={{ fontSize: 13, padding: "6px 4px" }}>Aucun véhicule</p>}
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}

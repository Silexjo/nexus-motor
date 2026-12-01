"use client";

import { useMemo } from "react";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { VehicleImage } from "@/components/CarImage";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";

export default function ClientsPage() {
  const { vehicles } = useStore();
  const { openVehicle } = useUi();
  const clients = useMemo(() => {
    const map = new Map<string, typeof vehicles>();
    for (const v of vehicles) map.set(v.client, [...(map.get(v.client) ?? []), v]);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr"));
  }, [vehicles]);

  return (
    <>
      <PageHeader title="Clients" />
      <div className="pad" style={{ marginTop: 24 }}>
        <div className="cgrid">
          {clients.map(([name, list]) => (
            <section key={name} className="card" aria-label={name}>
              <div className="card-h">
                <h3>{name}</h3>
                <span className="muted" style={{ fontSize: 13 }}>
                  <Icon name="Phone" size={14} /> {list[0].phone}
                </span>
              </div>
              <div className="card-b">
                <ul className="rlist">
                  {list.map((v) => (
                    <li key={v.id}>
                      <button onClick={() => openVehicle(v.id)}>
                        <span className="th">
                          <VehicleImage v={v} />
                        </span>
                        <span className="bd">
                          <strong>
                            {v.brand} {v.model}
                          </strong>
                          <span>
                            {v.plate} · {v.km.toLocaleString("fr-FR")} km
                          </span>
                        </span>
                        <Icon name="ChevronRight" size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}

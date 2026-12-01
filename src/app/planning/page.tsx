"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/Shell";
import { VehicleImage } from "@/components/CarImage";
import { MECHANICS } from "@/lib/stages";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";

const START = 8;
const END = 18;
const hh = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

export default function PlanningPage() {
  const { vehicles } = useStore();
  const { openVehicle } = useUi();
  const [nowH, setNowH] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNowH(d.getHours() + d.getMinutes() / 60);
    };
    tick();
    const id = window.setInterval(tick, 60000);
    return () => window.clearInterval(id);
  }, []);

  const pos = (h: number) => ((Math.min(Math.max(h, START), END) - START) / (END - START)) * 100;
  const showNow = nowH !== null && nowH >= START && nowH <= END;

  return (
    <>
      <PageHeader title="Planning" showDate />
      <div className="pad" style={{ marginTop: 24 }}>
        <section className="card" aria-label="Planning de la journée par mécanicien">
          <div className="card-h">
            <h3>Journée en cours</h3>
            <span className="muted" style={{ fontSize: 13 }}>Un bloc = un véhicule sur son créneau</span>
          </div>
          <div className="card-b tline">
            <div className="tl-in">
              <div className="tl-hours" aria-hidden="true">
                <span />
                {Array.from({ length: END - START }, (_, i) => (
                  <span key={i}>{String(START + i).padStart(2, "0")}h</span>
                ))}
              </div>
              {MECHANICS.map((m) => (
                <div className="tl-row" key={m}>
                  <div className="lab">{m}</div>
                  <div className="tl-track">
                    {vehicles
                      .filter((v) => v.mech === m && v.slot && v.stage !== "cloture")
                      .map((v) => {
                        const [a, b] = v.slot as [number, number];
                        const left = pos(a);
                        const width = Math.max(pos(b) - left, 9);
                        const cls = v.stage === "reparation" || v.stage === "controle" || v.stage === "diagnostic" ? "cur" : v.stage === "pret" || v.stage === "facturation" ? "done" : "";
                        return (
                          <button
                            key={v.id}
                            className={`tl-blk ${cls}`}
                            style={{ left: `${left}%`, width: `${width}%` }}
                            onClick={() => openVehicle(v.id)}
                            title={`${v.brand} ${v.model} · ${hh(a)}–${hh(b)}`}
                          >
                            <span style={{ width: 64, flex: "none" }}>
                              <VehicleImage v={v} />
                            </span>
                            <span>
                              {v.brand} {v.model} · {v.plate}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              ))}
              {showNow && nowH !== null && (
                <div
                  className="tl-now"
                  data-t={hh(nowH)}
                  style={{ left: `calc(90px + (100% - 90px) * ${pos(nowH) / 100})` }}
                  aria-hidden="true"
                />
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

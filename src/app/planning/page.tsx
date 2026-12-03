"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/Shell";
import { Icon } from "@/components/Icon";
import { addDays, fmtDateLong, today } from "@/lib/dates";
import { VehicleImage } from "@/components/CarImage";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";

const hh = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

export default function PlanningPage() {
  const { vehicles, settings } = useStore();
  const MECHANICS = settings.workshop.mechanics;
  const { openVehicle } = useUi();
  const [nowH, setNowH] = useState<number | null>(null);
  const [day, setDay] = useState(today());
  const START = settings.workshop.openHour;
  const END = Math.max(START + 1, settings.workshop.closeHour);
  const onDay = (v: { day?: string }) => (v.day ?? today()) === day;
  const unplanned = vehicles.filter((v) => onDay(v) && !v.slot && v.stage !== "cloture");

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
  const showNow = day === today() && nowH !== null && nowH >= START && nowH <= END;

  return (
    <>
      <PageHeader title="Planning" />
      <div className="pad" style={{ marginTop: 24 }}>
        <section className="card" aria-label="Planning de la journée par mécanicien">
          <div className="card-h">
            <div className="row">
              <button className="btn btn-secondary btn-sm" aria-label="Jour précédent" onClick={() => setDay(addDays(day, -1))}>
                <Icon name="ChevronLeft" size={16} />
              </button>
              <h3 style={{ textTransform: "capitalize", minWidth: 220, textAlign: "center" }}>{fmtDateLong(day)}</h3>
              <button className="btn btn-secondary btn-sm" aria-label="Jour suivant" onClick={() => setDay(addDays(day, 1))}>
                <Icon name="ChevronRight" size={16} />
              </button>
              {day !== today() && (
                <button className="btn btn-ghost btn-sm" onClick={() => setDay(today())}>
                  Aujourd&apos;hui
                </button>
              )}
              <input className="input sm" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Choisir un jour" style={{ width: 150 }} />
            </div>
            <span className="muted" style={{ fontSize: 13 }}>Un bloc = un véhicule sur son créneau · cliquez pour modifier</span>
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
                      .filter((v) => v.mech === m && v.slot && v.stage !== "cloture" && onDay(v))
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
        {unplanned.length > 0 && (
          <section className="card mt">
            <div className="card-h">
              <h3>Sans créneau ce jour</h3>
            </div>
            <div className="card-b row">
              {unplanned.map((v) => (
                <button key={v.id} className="btn btn-secondary btn-sm" onClick={() => openVehicle(v.id)}>
                  {v.brand} {v.model} · {v.plate}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

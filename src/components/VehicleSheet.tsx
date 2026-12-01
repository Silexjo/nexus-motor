"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./Icon";
import { VehicleImage, photoOf } from "./CarImage";
import { StatusPill } from "./VehicleCard";
import { EDGES, STAGE, STAGES } from "@/lib/stages";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { brandMark } from "@/lib/catalog";

const eur = (n: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const hm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;

/** Fiche véhicule : avancement, tâches, informations, journal. */
export function VehicleSheet() {
  const { sheetId, closeVehicle } = useUi();
  const { vehicles, moveStage, toggleTask, notify } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const v = vehicles.find((x) => x.id === sheetId);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeVehicle();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [closeVehicle]);

  if (!v) return null;
  const cur = STAGE[v.stage];
  const next = EDGES[v.stage];
  const done = v.tasks.filter((t) => t.done).length;
  const pct = v.tasks.length ? Math.round((done / v.tasks.length) * 100) : 0;

  return (
    <>
      <button className="scrim" aria-label="Fermer la fiche" onClick={closeVehicle} />
      <div
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`Fiche ${v.brand} ${v.model}`}
        tabIndex={-1}
        ref={ref}
      >
        <div className="d-hero">
          <div className="d-top">
            <div>
              <small>
                {v.id} · {brandMark(v.brand)}
              </small>
              <h2>
                {v.brand} {v.model}
                {v.year ? <span className="muted" style={{ fontWeight: 500 }}> · {v.year}</span> : null}
              </h2>
              <div className="meta">
                <span className="pl3">{v.plate}</span>
                {!photoOf(v) && (
                  <>
                    <span>{v.colorName}</span>
                    <span>·</span>
                  </>
                )}
                <span>{v.km.toLocaleString("fr-FR")} km</span>
              </div>
            </div>
            <button className="icon-btn" onClick={closeVehicle} aria-label="Fermer">
              <Icon name="X" size={22} />
            </button>
          </div>
          <VehicleImage v={v} />
        </div>

        <div className="d-body">
          <div>
            <div className="sec-t">
              <span>Avancement</span>
              <StatusPill v={v} />
            </div>
            <div className="stepper" role="list" aria-label="Étapes de l'atelier">
              {STAGES.map((s) => (
                <div
                  key={s.id}
                  role="listitem"
                  className={`st ${s.idx < cur.idx ? "done" : s.idx === cur.idx ? "cur" : ""}`}
                  aria-current={s.idx === cur.idx ? "step" : undefined}
                >
                  <span className="dot">
                    <Icon name={s.idx < cur.idx ? "Check" : s.icon} size={15} strokeWidth={2.2} />
                  </span>
                  {s.short}
                </div>
              ))}
            </div>
          </div>

          {v.block && (
            <div className="block">
              <Icon name="TriangleAlert" size={16} />
              {v.block}
            </div>
          )}

          {next.length > 0 && (
            <div className="actions">
              {next.map((to, i) => (
                <button
                  key={to}
                  className={`btn ${i === 0 ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => {
                    moveStage(v.id, to);
                    notify(`${v.brand} ${v.model} → ${STAGE[to].label}`, "ok");
                  }}
                >
                  {STAGE[to].label}
                  <Icon name="ChevronRight" size={16} />
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="sec-t">
              <span>Travaux demandés</span>
              <span className="muted mono" style={{ fontSize: 12 }}>
                {done}/{v.tasks.length}
              </span>
            </div>
            <div className="prog" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement des travaux">
              <i style={{ width: `${pct}%` }} />
            </div>
            <ul className="tasks" style={{ marginTop: 6 }}>
              {v.tasks.map((t, i) => (
                <li key={i}>
                  <label>
                    <input type="checkbox" checked={t.done} onChange={() => toggleTask(v.id, i)} />
                    <span>{t.t}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="sec-t">Demande du client</div>
            <p style={{ fontSize: 14, color: "var(--text-2)" }}>{v.request}</p>
          </div>

          <div className="info-grid">
            <div><small>Client</small><b>{v.client}</b></div>
            <div><small>Téléphone</small><b>{v.phone}</b></div>
            <div><small>Mécanicien</small><b>{v.mech}</b></div>
            <div><small>Pont</small><b>{v.pont ? `Pont ${v.pont}` : "—"}</b></div>
            <div><small>Dépôt</small><b>{v.arrival}</b></div>
            <div><small>Restitution prévue</small><b>{v.promised}</b></div>
            <div><small>Temps estimé / passé</small><b className="mono">{hm(v.est)} / {hm(v.spent)}</b></div>
            <div><small>Montant</small><b className="mono">{v.amount ? eur(v.amount) : "À chiffrer"}</b></div>
          </div>

          <div>
            <div className="sec-t">Journal</div>
            <ul className="log">
              {v.log.map((l, i) => (
                <li key={i}>
                  <time>{l.t}</time>
                  {l.m}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="d-foot">Fiche de démonstration · les changements restent sur cet appareil.</div>
      </div>
    </>
  );
}

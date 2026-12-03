"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageComposer } from "./MessageComposer";
import { DocBadge } from "./docs";
import { byId, DOC_LABEL } from "@/lib/engine";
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
  const { vehicles, moveStage, toggleTask, notify, db, newDoc, toInvoice, updateVehicle, settings } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [msg, setMsg] = useState(false);
  const [task, setTask] = useState("");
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
  const quote = byId(db.docs, v.quoteId);
  const invoice = byId(db.docs, v.invoiceId);
  const go = (path: string) => {
    closeVehicle();
    router.push(path);
  };
  const makeQuote = () => {
    if (!v.clientId) return notify("Reliez d'abord un client à ce véhicule.", "bad");
    const id = newDoc({ kind: "devis", clientId: v.clientId, carId: v.carId, orId: v.id, km: v.km });
    if (id) go(`/facturation/${id}`);
  };
  const makeInvoice = () => {
    if (!v.clientId) return notify("Reliez d'abord un client à ce véhicule.", "bad");
    const id = quote && quote.status !== "brouillon" && quote.status !== "refuse" ? toInvoice(quote.id) : newDoc({ kind: "facture", clientId: v.clientId, carId: v.carId, orId: v.id, km: v.km });
    if (id) go(`/facturation/${id}`);
  };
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
            <div className="sec-t">Devis et facture</div>
            <div className="actions" style={{ marginTop: 6 }}>
              {quote ? (
                <button className="btn btn-secondary" onClick={() => go(`/facturation/${quote.id}`)}>
                  <Icon name="FileText" size={16} /> {DOC_LABEL.devis} {quote.number || "brouillon"} <DocBadge db={db} doc={quote} />
                </button>
              ) : (
                <button className="btn btn-secondary" onClick={makeQuote}>
                  <Icon name="FilePlus" size={16} /> Créer le devis
                </button>
              )}
              {invoice ? (
                <button className="btn btn-secondary" onClick={() => go(`/facturation/${invoice.id}`)}>
                  <Icon name="Receipt" size={16} /> Facture {invoice.number || "brouillon"} <DocBadge db={db} doc={invoice} />
                </button>
              ) : (
                <button className="btn btn-secondary" onClick={makeInvoice}>
                  <Icon name="Receipt" size={16} /> Facturer
                </button>
              )}
              {v.clientId && (
                <button className="btn btn-secondary" onClick={() => setMsg(true)}>
                  <Icon name="Send" size={16} /> Prévenir le client
                </button>
              )}
            </div>
            <div className="row" style={{ marginTop: 8, fontSize: 13 }}>
              {v.clientId && (
                <button className="linkish" onClick={() => go(`/clients/${v.clientId}`)}>
                  Fiche client
                </button>
              )}
              {v.carId && (
                <button className="linkish" onClick={() => go(`/parc/${v.carId}`)}>
                  Fiche véhicule et historique
                </button>
              )}
            </div>
          </div>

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
            <form
              className="row"
              style={{ marginTop: 8 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!task.trim()) return;
                updateVehicle(v.id, { tasks: [...v.tasks, { t: task.trim(), done: false }] });
                setTask("");
              }}
            >
              <input className="input" style={{ flex: 1 }} value={task} onChange={(e) => setTask(e.target.value)} placeholder="Ajouter une tâche" aria-label="Nouvelle tâche" />
              <button className="btn btn-secondary" type="submit">
                <Icon name="Plus" size={16} />
              </button>
            </form>
          </div>

          <div>
            <div className="sec-t">Demande du client</div>
            <p style={{ fontSize: 14, color: "var(--text-2)" }}>{v.request}</p>
          </div>

          <div className="info-grid">
            <div><small>Client</small><b>{v.client}</b></div>
            <div><small>Téléphone</small><b>{v.phone}</b></div>
            <div>
              <small>Mécanicien</small>
              <select className="select sm" value={v.mech} onChange={(e) => updateVehicle(v.id, { mech: e.target.value })} aria-label="Mécanicien">
                {[...new Set([...settings.workshop.mechanics, v.mech])].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <small>Pont</small>
              <select className="select sm" value={v.pont} onChange={(e) => updateVehicle(v.id, { pont: Number(e.target.value) })} aria-label="Pont">
                <option value={0}>—</option>
                {Array.from({ length: settings.workshop.lifts }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Pont {i + 1}
                  </option>
                ))}
              </select>
            </div>
            <div><small>Dépôt</small><b>{v.arrival}</b></div>
            <div>
              <small>Jour au planning</small>
              <input className="input sm" type="date" value={v.day ?? ""} onChange={(e) => updateVehicle(v.id, { day: e.target.value || undefined })} aria-label="Jour au planning" />
            </div>
            <div>
              <small>Créneau</small>
              <span style={{ display: "flex", gap: 4 }}>
                <select
                  className="select sm"
                  aria-label="Début"
                  value={v.slot ? v.slot[0] : ""}
                  onChange={(e) => {
                    const a = e.target.value === "" ? null : Number(e.target.value);
                    updateVehicle(v.id, { slot: a === null ? null : [a, Math.max(a + 0.5, v.slot ? a + (v.slot[1] - v.slot[0]) : a + Math.max(0.5, v.est / 60))] });
                  }}
                >
                  <option value="">—</option>
                  {Array.from({ length: (settings.workshop.closeHour - settings.workshop.openHour) * 2 }, (_, i) => settings.workshop.openHour + i / 2).map((h) => (
                    <option key={h} value={h}>
                      {String(Math.floor(h)).padStart(2, "0")}:{h % 1 ? "30" : "00"}
                    </option>
                  ))}
                </select>
                {v.slot && (
                  <select
                    className="select sm"
                    aria-label="Durée"
                    value={v.slot[1] - v.slot[0]}
                    onChange={(e) => updateVehicle(v.id, { slot: [v.slot![0], v.slot![0] + Number(e.target.value)] })}
                  >
                    {[0.5, 1, 1.5, 2, 3, 4, 5, 6, 8].map((d) => (
                      <option key={d} value={d}>
                        {d} h
                      </option>
                    ))}
                  </select>
                )}
              </span>
            </div>
            <div>
              <small>Restitution prévue</small>
              <input className="input sm" value={v.promised} onChange={(e) => updateVehicle(v.id, { promised: e.target.value })} aria-label="Restitution prévue" />
            </div>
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
        <div className="d-foot">Ordre de réparation {v.id} · enregistré sur cet appareil.</div>
      </div>
      {msg && v.clientId && <MessageComposer clientId={v.clientId} carId={v.carId} docId={v.invoiceId ?? v.quoteId} template={v.stage === "accord" ? "devis" : "pret"} onClose={() => setMsg(false)} />}
    </>
  );
}

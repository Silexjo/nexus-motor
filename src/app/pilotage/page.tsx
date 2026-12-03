"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/Shell";
import { Kpi } from "@/components/kit";
import { useStore } from "@/lib/store";
import { monthly, periodStats, receivables } from "@/lib/stats";
import { byId } from "@/lib/engine";
import { eur, num } from "@/lib/money";
import { addMonths, fmtMonth, today } from "@/lib/dates";

type Period = "month" | "quarter" | "year";

export default function PilotagePage() {
  const { db, settings } = useStore();
  const [period, setPeriod] = useState<Period>("quarter");
  const on = today();
  const from = period === "month" ? on.slice(0, 7) + "-01" : period === "quarter" ? addMonths(on.slice(0, 7) + "-01", -2) : on.slice(0, 4) + "-01-01";
  const prevFrom = period === "month" ? addMonths(from, -1) : period === "quarter" ? addMonths(from, -3) : addMonths(from, -12);
  const prevTo = addMonths(on, period === "month" ? -1 : period === "quarter" ? -3 : -12);

  const s = useMemo(() => periodStats(db, from, on, on), [db, from, on]);
  const p = useMemo(() => periodStats(db, prevFrom, prevTo, on), [db, prevFrom, prevTo, on]);
  const months = useMemo(() => monthly(db, on, 12), [db, on]);
  const max = Math.max(1, ...months.map((m) => m.labor + m.parts + m.other));
  const rec = receivables(db);
  const diff = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)} % vs période précédente` : "—");

  // Charge de l'atelier aujourd'hui, par mécanicien
  const mechs = settings.workshop.mechanics.map((m) => {
    const list = db.vehicles.filter((v) => v.mech === m && v.stage !== "cloture");
    const est = list.reduce((x, v) => x + v.est, 0);
    const spent = list.reduce((x, v) => x + v.spent, 0);
    return { m, n: list.length, est, spent, over: list.filter((v) => v.spent > v.est).length };
  });
  const dayMin = (settings.workshop.closeHour - settings.workshop.openHour) * 60;
  const topMax = Math.max(1, ...s.topClients.map(([, v]) => v));

  return (
    <>
      <PageHeader title="Pilotage" />
      <div className="pad" style={{ paddingBottom: 40 }}>
        <div className="toolbar">
          <div className="seg" role="group" aria-label="Période">
            {(
              [
                ["month", "Ce mois"],
                ["quarter", "3 derniers mois"],
                ["year", "Cette année"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="kpis">
          <Kpi label="Chiffre d'affaires HT" value={eur(s.ht, 0)} icon="ChartLine" sub={diff(s.ht, p.ht)} />
          <Kpi label="Panier moyen HT" value={eur(s.basket, 0)} icon="Receipt" sub={`${s.invoices} facture(s)`} />
          <Kpi label="Heures facturées" value={num(s.hours, 1)} icon="Clock" sub={`Taux réel ${eur(s.effectiveRate, 0)}/h (affiché ${eur(settings.billing.laborRate, 0)})`} />
          <Kpi label="Devis acceptés" value={s.conversion === null ? "—" : `${s.conversion} %`} icon="Handshake" sub={`${s.quotes} devis émis`} tone={s.conversion !== null && s.conversion < 50 ? "warn" : undefined} />
          <Kpi label="Main-d'œuvre HT" value={eur(s.labor, 0)} icon="Wrench" sub={s.ht ? `${Math.round((s.labor / s.ht) * 100)} % du CA` : undefined} />
          <Kpi label="Pièces HT" value={eur(s.parts, 0)} icon="Package" sub={`Marge ${eur(s.partsMargin, 0)}${s.parts ? ` (${Math.round((s.partsMargin / s.parts) * 100)} %)` : ""}`} />
          <Kpi label="À encaisser" value={eur(rec.reduce((x, r) => x + r.due, 0), 0)} icon="CircleDollarSign" tone={rec.length ? "warn" : "good"} sub={`${rec.length} facture(s)`} href="/facturation" />
          <Kpi label="Marge brute estimée" value={eur(s.labor + s.partsMargin, 0)} icon="Gauge" sub="Main-d'œuvre + marge pièces" />
        </div>

        <section className="card mt2">
          <div className="card-h">
            <h3>Chiffre d&apos;affaires HT sur 12 mois</h3>
            <div className="legend" aria-hidden="true">
              <span>
                <i style={{ background: "var(--ink)" }} />
                Main-d&apos;œuvre
              </span>
              <span>
                <i style={{ background: "var(--copper)" }} />
                Pièces et divers
              </span>
            </div>
          </div>
          <div className="card-b">
            <div className="bars" role="img" aria-label="Histogramme du chiffre d'affaires mensuel, détail dans le tableau ci-dessous">
              {months.map((m) => {
                const total = m.labor + m.parts + m.other;
                return (
                  <div className="bar" key={m.key} title={`${fmtMonth(m.key)} : ${eur(total, 0)} HT (main-d'œuvre ${eur(m.labor, 0)}, pièces et divers ${eur(m.parts + m.other, 0)})`}>
                    <span className="v">{total ? `${Math.round(total / 100) / 10} k` : ""}</span>
                    <span className="stackb" style={{ height: `${(Math.max(0, total) / max) * 100}%` }}>
                      <span className="seg1" style={{ height: `${total ? (m.labor / total) * 100 : 0}%` }} />
                      <span className="seg2" style={{ height: `${total ? ((m.parts + m.other) / total) * 100 : 0}%` }} />
                    </span>
                    <span className="x">{fmtMonth(m.key)}</span>
                  </div>
                );
              })}
            </div>
            <details style={{ marginTop: 14 }}>
              <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 13 }}>Voir les chiffres</summary>
              <div className="tbl-wrap" style={{ marginTop: 10 }}>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Mois</th>
                      <th className="r">Factures</th>
                      <th className="r">Main-d&apos;œuvre HT</th>
                      <th className="r">Pièces et divers HT</th>
                      <th className="r">Total HT</th>
                      <th className="r">Encaissé TTC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m) => (
                      <tr key={m.key}>
                        <td style={{ textTransform: "capitalize" }}>{fmtMonth(m.key)}</td>
                        <td className="r mono">{m.invoices}</td>
                        <td className="r mono">{eur(m.labor, 0)}</td>
                        <td className="r mono">{eur(m.parts + m.other, 0)}</td>
                        <td className="r mono">{eur(m.ht, 0)}</td>
                        <td className="r mono">{eur(m.cashed, 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </section>

        <div className="lower" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
          <section className="card">
            <div className="card-h">
              <h3>Meilleurs clients (période)</h3>
            </div>
            <div className="card-b">
              {s.topClients.length === 0 && <p className="muted">Pas encore de facture sur la période.</p>}
              {s.topClients.map(([id, v]) => (
                <div className="hbar" key={id}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{byId(db.clients, id)?.name ?? "Client supprimé"}</span>
                  <span className="track">
                    <span className="fill" style={{ width: `${(Math.max(0, v) / topMax) * 100}%`, display: "block" }} />
                  </span>
                  <b>{eur(v, 0)}</b>
                </div>
              ))}
            </div>
          </section>
          <section className="card">
            <div className="card-h">
              <h3>Charge de l&apos;atelier</h3>
              <span className="muted" style={{ fontSize: 13 }}>Temps prévu des véhicules en cours</span>
            </div>
            <div className="card-b">
              {mechs.map((x) => (
                <div className="hbar" key={x.m}>
                  <span>
                    {x.m} <small className="muted">({x.n} véh.)</small>
                  </span>
                  <span className="track">
                    <span className="fill" style={{ width: `${Math.min(100, (x.est / dayMin) * 100)}%`, display: "block", background: x.est > dayMin ? "var(--red)" : "var(--ink)" }} />
                  </span>
                  <b>
                    {Math.round(x.est / 60)} h / {Math.round(dayMin / 60)} h
                  </b>
                </div>
              ))}
              <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                {mechs.reduce((a, x) => a + x.over, 0)} intervention(s) dépassent le temps prévu.
              </p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

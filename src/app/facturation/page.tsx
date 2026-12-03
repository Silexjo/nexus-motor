"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { download, Kpi, SearchBox, toCsv } from "@/components/kit";
import { DocsTable } from "@/components/docs";
import { NewDocDialog } from "@/components/NewDocDialog";
import { matchText, useStore } from "@/lib/store";
import { balance, byId, docState, DOC_LABEL, quoteState, STATE_LABEL } from "@/lib/engine";
import { eur, paid, sign, totals } from "@/lib/money";
import { fmtDate, today } from "@/lib/dates";
import { receivables } from "@/lib/stats";
import { PAY_METHODS } from "@/lib/model";

type Tab = "factures" | "devis" | "avoirs" | "encaisser" | "brouillons";

export default function FacturationPage() {
  const { db } = useStore();
  const [tab, setTab] = useState<Tab>("factures");
  const [q, setQ] = useState("");
  const [month, setMonth] = useState("");
  const [creating, setCreating] = useState<null | "devis" | "facture">(null);
  const on = today();

  const months = useMemo(() => [...new Set(db.docs.map((d) => d.date.slice(0, 7)))].sort().reverse(), [db.docs]);

  const list = useMemo(() => {
    return db.docs
      .filter((d) => {
        if (tab === "brouillons") {
          if (d.status !== "brouillon") return false;
        } else if (tab === "encaisser") {
          if (!(d.kind === "facture" && d.status !== "brouillon" && balance(db, d) > 0.005)) return false;
        } else {
          const k = tab === "factures" ? "facture" : tab === "devis" ? "devis" : "avoir";
          if (d.kind !== k || d.status === "brouillon") return false;
        }
        if (month && !d.date.startsWith(month)) return false;
        const cli = byId(db.clients, d.clientId);
        const car = byId(db.cars, d.carId);
        return matchText(`${d.number} ${cli?.name ?? ""} ${car?.plate ?? ""} ${car?.brand ?? ""} ${car?.model ?? ""} ${d.lines.map((l) => l.label).join(" ")}`, q);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
  }, [db, tab, q, month]);

  const rec = receivables(db);
  const pending = db.docs.filter((d) => d.kind === "devis" && quoteState(d, on) === "envoye");
  const thisMonth = db.docs.filter((d) => (d.kind === "facture" || d.kind === "avoir") && d.status !== "brouillon" && d.date.startsWith(on.slice(0, 7)));
  const monthHT = thisMonth.reduce((s, d) => s + sign(d) * totals(d.lines).ht, 0);
  const late = rec.filter((x) => docState(db, x.d, on) === "en_retard");

  /** Journal des ventes pour l'expert-comptable. */
  const exportSales = () => {
    const sales = db.docs
      .filter((d) => (d.kind === "facture" || d.kind === "avoir") && d.status !== "brouillon" && (!month || d.date.startsWith(month)))
      .sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number));
    const rates = [...new Set(sales.flatMap((d) => d.lines.map((l) => l.vat)))].sort((a, b) => b - a);
    download(
      `journal-ventes${month ? "-" + month : ""}.csv`,
      toCsv([
        ["Date", "Numéro", "Type", "Client", "Total HT", ...rates.map((r) => `TVA ${r} %`), "Total TTC", "Réglé", "Reste dû", "Modes de règlement", "Empreinte"],
        ...sales.map((d) => {
          const t = totals(d.lines);
          const s = sign(d);
          return [
            fmtDate(d.date),
            d.number,
            DOC_LABEL[d.kind],
            d.snapshot?.client.name ?? byId(db.clients, d.clientId)?.name ?? "",
            s * t.ht,
            ...rates.map((r) => s * (t.vatRows.find((x) => x.rate === r)?.vat ?? 0)),
            s * t.ttc,
            paid(d),
            d.kind === "facture" ? balance(db, d) : 0,
            [...new Set(d.payments.map((p) => PAY_METHODS.find((m) => m.id === p.method)?.label ?? p.method))].join(", "),
            d.hash ?? "",
          ];
        }),
      ]),
      "text/csv",
    );
  };

  const tabs: [Tab, string, number?][] = [
    ["factures", "Factures"],
    ["devis", "Devis"],
    ["avoirs", "Avoirs"],
    ["encaisser", "À encaisser", rec.length],
    ["brouillons", "Brouillons", db.docs.filter((d) => d.status === "brouillon").length],
  ];

  return (
    <>
      <PageHeader title="Devis & factures" />
      <div className="pad" style={{ paddingBottom: 40 }}>
        <div className="kpis">
          <Kpi label="Facturé ce mois (HT)" value={eur(monthHT, 0)} icon="ChartLine" sub={`${thisMonth.filter((d) => d.kind === "facture").length} facture(s)`} />
          <Kpi label="À encaisser (TTC)" value={eur(rec.reduce((s, x) => s + x.due, 0), 0)} icon="CircleDollarSign" tone={rec.length ? "warn" : undefined} sub={`${rec.length} facture(s)`} />
          <Kpi label="En retard" value={late.length} icon="TriangleAlert" tone={late.length ? "bad" : "good"} sub={late.length ? eur(late.reduce((s, x) => s + x.due, 0)) : "Aucune"} />
          <Kpi label="Devis en attente" value={pending.length} icon="Hourglass" sub={eur(pending.reduce((s, d) => s + totals(d.lines).ttc, 0), 0) + " TTC"} />
        </div>

        <div className="toolbar">
          <div className="seg" role="tablist" aria-label="Type de document">
            {tabs.map(([k, l, n]) => (
              <button key={k} role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>
                {l}
                {n ? ` (${n})` : ""}
              </button>
            ))}
          </div>
          <span className="grow" />
          <button className="btn btn-secondary" onClick={() => setCreating("devis")}>
            <Icon name="FilePlus" size={18} /> Devis
          </button>
          <button className="btn btn-primary" onClick={() => setCreating("facture")}>
            <Icon name="Plus" size={18} /> Facture
          </button>
        </div>
        <div className="toolbar" style={{ marginTop: 12 }}>
          <SearchBox value={q} onChange={setQ} placeholder="Numéro, client, plaque, prestation…" />
          <select className="select" style={{ width: "auto" }} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mois">
            <option value="">Toutes les périodes</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(new Date(m + "-01T12:00:00"))}
              </option>
            ))}
          </select>
          <span className="grow" />
          <button className="btn btn-secondary" onClick={exportSales}>
            <Icon name="Download" size={18} /> Journal des ventes (CSV)
          </button>
        </div>
        <p className="muted" style={{ fontSize: 13, margin: "14px 0 10px" }}>
          {list.length} document{list.length > 1 ? "s" : ""}
          {tab === "devis" &&
            ` · ${list.filter((d) => ["accepte", "transforme"].includes(quoteState(d, on))).length} accepté(s), ${list.filter((d) => quoteState(d, on) === "envoye").length} en attente`}
        </p>
        <DocsTable docs={list} empty={tab === "brouillons" ? "Aucun brouillon en cours." : "Aucun document pour ces critères."} />
        <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>
          Statuts : {Object.values(STATE_LABEL).slice(0, 6).map((s) => s.label).join(", ")}. Une facture émise ne se supprime pas : on l&apos;annule par un avoir.
        </p>
      </div>
      {creating && <NewDocDialog kind={creating} onClose={() => setCreating(null)} />}
    </>
  );
}

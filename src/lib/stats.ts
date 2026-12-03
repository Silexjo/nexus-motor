import { addMonths, monthKey } from "./dates";
import { balance, quoteState } from "./engine";
import type { Db, Doc, ID } from "./model";
import { r2, sign, totals } from "./money";

const issued = (d: Doc) => d.status !== "brouillon";
const isSale = (d: Doc) => (d.kind === "facture" || d.kind === "avoir") && issued(d);

export function clientStats(db: Db, clientId: ID) {
  const docs = db.docs.filter((d) => d.clientId === clientId);
  const sales = docs.filter(isSale);
  return {
    revenue: r2(sales.reduce((s, d) => s + sign(d) * totals(d.lines).ht, 0)),
    due: r2(docs.filter((d) => d.kind === "facture").reduce((s, d) => s + Math.max(0, balance(db, d)), 0)),
    last: sales.reduce((m, d) => (d.date > m ? d.date : m), ""),
    cars: db.cars.filter((c) => c.clientId === clientId).length,
    count: sales.filter((d) => d.kind === "facture").length,
  };
}

export function carHistory(db: Db, carId: ID) {
  return db.docs
    .filter((d) => d.carId === carId && d.kind === "facture" && issued(d))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface MonthRow {
  key: string;
  labor: number;
  parts: number;
  other: number;
  ht: number;
  cashed: number;
  invoices: number;
}

/** Chiffre d'affaires HT par mois (factures − avoirs) et encaissements TTC. */
export function monthly(db: Db, on: string, months = 12): MonthRow[] {
  const keys = Array.from({ length: months }, (_, i) => monthKey(addMonths(on.slice(0, 7) + "-01", i - months + 1)));
  const rows = new Map(keys.map((k) => [k, { key: k, labor: 0, parts: 0, other: 0, ht: 0, cashed: 0, invoices: 0 }]));
  for (const d of db.docs) {
    if (isSale(d)) {
      const row = rows.get(monthKey(d.date));
      if (row) {
        const t = totals(d.lines);
        const s = sign(d);
        row.labor += s * t.labor;
        row.parts += s * t.parts;
        row.other += s * t.other;
        row.ht += s * t.ht;
        if (d.kind === "facture") row.invoices++;
      }
    }
    for (const p of d.payments) {
      const row = rows.get(monthKey(p.date));
      if (row) row.cashed += p.amount;
    }
  }
  return keys.map((k) => {
    const r = rows.get(k)!;
    return { ...r, labor: r2(r.labor), parts: r2(r.parts), other: r2(r.other), ht: r2(r.ht), cashed: r2(r.cashed) };
  });
}

export function periodStats(db: Db, from: string, to: string, on: string) {
  const inRange = (d: string) => d >= from && d <= to;
  const sales = db.docs.filter((d) => isSale(d) && inRange(d.date));
  let ht = 0;
  let labor = 0;
  let parts = 0;
  let hours = 0;
  let margin = 0;
  for (const d of sales) {
    const t = totals(d.lines);
    const s = sign(d);
    ht += s * t.ht;
    labor += s * t.labor;
    parts += s * t.parts;
    hours += s * t.hours;
    margin += s * t.partsMargin;
  }
  const invoices = sales.filter((d) => d.kind === "facture");
  const quotes = db.docs.filter((d) => d.kind === "devis" && issued(d) && inRange(d.date));
  const decided = quotes.filter((q) => ["accepte", "refuse", "transforme"].includes(quoteState(q, on)));
  const won = decided.filter((q) => q.status !== "refuse");
  const byClient = new Map<ID, number>();
  for (const d of sales) byClient.set(d.clientId, (byClient.get(d.clientId) ?? 0) + sign(d) * totals(d.lines).ht);
  return {
    ht: r2(ht),
    labor: r2(labor),
    parts: r2(parts),
    hours: r2(hours),
    partsMargin: r2(margin),
    invoices: invoices.length,
    basket: invoices.length ? r2(ht / invoices.length) : 0,
    effectiveRate: hours ? r2(labor / hours) : 0,
    quotes: quotes.length,
    conversion: decided.length ? Math.round((won.length / decided.length) * 100) : null,
    topClients: [...byClient.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
  };
}

export function receivables(db: Db) {
  return db.docs
    .filter((d) => d.kind === "facture" && issued(d))
    .map((d) => ({ d, due: balance(db, d) }))
    .filter((x) => x.due > 0.005);
}

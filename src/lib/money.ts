import type { Doc, DocLine } from "./model";

/** Arrondi au centime (évite les erreurs de virgule flottante). */
export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const eur = (n: number, digits = 2) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);

export const num = (n: number, digits = 2) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(n);

/** Montant HT d'une ligne après remise, arrondi au centime. */
export const lineHT = (l: Pick<DocLine, "qty" | "unitPrice" | "discount">) =>
  r2(l.qty * l.unitPrice * (1 - (l.discount || 0) / 100));

export interface VatRow {
  rate: number;
  base: number;
  vat: number;
}

export interface Totals {
  ht: number;
  vat: number;
  ttc: number;
  vatRows: VatRow[];
  labor: number;
  parts: number;
  other: number;
  hours: number;
  /** Marge brute sur les pièces (prix d'achat connus) */
  partsMargin: number;
}

/** Totaux d'un document : TVA calculée par taux sur la somme des bases (méthode usuelle). */
export function totals(lines: DocLine[]): Totals {
  const byRate = new Map<number, number>();
  let labor = 0;
  let parts = 0;
  let other = 0;
  let hours = 0;
  let partsMargin = 0;
  for (const l of lines) {
    const ht = lineHT(l);
    byRate.set(l.vat, r2((byRate.get(l.vat) ?? 0) + ht));
    if (l.kind === "mo") {
      labor += ht;
      hours += l.qty;
    } else if (l.kind === "piece") {
      parts += ht;
      if (typeof l.buyPrice === "number") partsMargin += ht - l.buyPrice * l.qty;
    } else other += ht;
  }
  const vatRows = [...byRate.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, base]) => ({ rate, base, vat: r2((base * rate) / 100) }));
  const ht = r2(vatRows.reduce((s, x) => s + x.base, 0));
  const vat = r2(vatRows.reduce((s, x) => s + x.vat, 0));
  return {
    ht,
    vat,
    ttc: r2(ht + vat),
    vatRows,
    labor: r2(labor),
    parts: r2(parts),
    other: r2(other),
    hours: r2(hours),
    partsMargin: r2(partsMargin),
  };
}

/** Signe comptable : un avoir vient en déduction du chiffre d'affaires. */
export const sign = (d: Pick<Doc, "kind">) => (d.kind === "avoir" ? -1 : 1);

export const paid = (d: Pick<Doc, "payments">) => r2(d.payments.reduce((s, p) => s + p.amount, 0));

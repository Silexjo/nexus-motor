/**
 * Règles métier (fonctions pures sur la base) : documents, numérotation,
 * chaînage d'intégrité, encaissements, stock, relances.
 * Le store React se contente d'appeler ces fonctions ; les tests les couvrent.
 */
import { addDays, daysBetween, nowStamp } from "./dates";
import type {
  Car,
  Client,
  Db,
  Doc,
  DocKind,
  DocLine,
  Forfait,
  ID,
  Message,
  Part,
  PayMethod,
  Payment,
  StockMove,
  TemplateId,
} from "./model";
import { paid, r2, totals } from "./money";
import { sha256 } from "./sha256";

let seq = 0;
export const uid = (p: string) =>
  `${p}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const GENESIS = "0".repeat(64);

/* ---------------- Lecture ---------------- */

export const byId = <T extends { id: ID }>(list: T[], id?: ID) => (id ? list.find((x) => x.id === id) : undefined);

export const clientOf = (db: Db, d: { clientId: ID }) => byId(db.clients, d.clientId);
export const carOf = (db: Db, d: { carId?: ID }) => byId(db.cars, d.carId);

export const DOC_LABEL: Record<DocKind, string> = { devis: "Devis", facture: "Facture", avoir: "Avoir" };

/** Avoirs émis rattachés à une facture. */
export const creditsFor = (db: Db, invoiceId: ID) =>
  db.docs.filter((d) => d.kind === "avoir" && d.sourceId === invoiceId && d.status !== "brouillon");

/** Reste à payer d'une facture émise (TTC − encaissements − avoirs). */
export function balance(db: Db, doc: Doc): number {
  if (doc.kind !== "facture" || doc.status === "brouillon") return 0;
  const credits = creditsFor(db, doc.id).reduce((s, a) => s + totals(a.lines).ttc, 0);
  return r2(totals(doc.lines).ttc - paid(doc) - credits);
}

export type InvoiceState = "brouillon" | "a_payer" | "partielle" | "payee" | "annulee" | "en_retard";
export type QuoteState = "brouillon" | "envoye" | "accepte" | "refuse" | "transforme" | "expire";

export function invoiceState(db: Db, doc: Doc, on: string): InvoiceState {
  if (doc.status === "brouillon") return "brouillon";
  const ttc = totals(doc.lines).ttc;
  const credits = creditsFor(db, doc.id).reduce((s, a) => s + totals(a.lines).ttc, 0);
  if (credits >= ttc - 0.005) return "annulee";
  const due = balance(db, doc);
  if (due <= 0.005) return "payee";
  // Paiement « à réception » : tolérance de 7 jours avant de parler de retard
  const grace = doc.dueDate === doc.date ? 7 : 0;
  if (doc.dueDate && daysBetween(doc.dueDate, on) > grace) return "en_retard";
  return paid(doc) > 0 ? "partielle" : "a_payer";
}

export function quoteState(doc: Doc, on: string): QuoteState {
  if (doc.status === "brouillon") return "brouillon";
  if (doc.status === "emis") return doc.validUntil && daysBetween(doc.validUntil, on) > 0 ? "expire" : "envoye";
  return doc.status as QuoteState;
}

export const STATE_LABEL: Record<InvoiceState | QuoteState | "emis", { label: string; tone: string }> = {
  brouillon: { label: "Brouillon", tone: "gray" },
  a_payer: { label: "À encaisser", tone: "amber" },
  partielle: { label: "Partiellement réglée", tone: "amber" },
  payee: { label: "Réglée", tone: "green" },
  annulee: { label: "Annulée par avoir", tone: "gray" },
  en_retard: { label: "En retard", tone: "red" },
  envoye: { label: "Envoyé", tone: "blue" },
  accepte: { label: "Accepté", tone: "green" },
  refuse: { label: "Refusé", tone: "red" },
  transforme: { label: "Facturé", tone: "purple" },
  expire: { label: "Expiré", tone: "gray" },
  emis: { label: "Émis", tone: "blue" },
};

export function docState(db: Db, doc: Doc, on: string) {
  if (doc.kind === "facture") return invoiceState(db, doc, on);
  if (doc.kind === "devis") return quoteState(doc, on);
  return doc.status === "brouillon" ? "brouillon" : "emis";
}

/* ---------------- Numérotation ---------------- */

export function prefixFor(db: Db, kind: DocKind) {
  const b = db.settings.billing;
  return kind === "devis" ? b.quotePrefix : kind === "facture" ? b.invoicePrefix : b.creditPrefix;
}

/** Numéro suivant sans trou : « F-2026-0007 ». Attribué uniquement à l'émission. */
export function nextNumber(db: Db, kind: DocKind, date: string): { number: string; counters: Db["counters"] } {
  const year = date.slice(0, 4);
  const key = `${kind}-${year}`;
  const n = (db.counters[key] ?? 0) + 1;
  return {
    number: `${prefixFor(db, kind)}-${year}-${String(n).padStart(4, "0")}`,
    counters: { ...db.counters, [key]: n },
  };
}

/* ---------------- Chaînage d'intégrité ---------------- */

export function docPayload(d: Doc, prevHash: string) {
  return JSON.stringify({
    k: d.kind,
    n: d.number,
    d: d.date,
    c: d.clientId,
    s: d.snapshot,
    src: d.sourceId ?? null,
    l: d.lines.map((l) => [l.kind, l.ref, l.label, l.qty, l.unitPrice, l.vat, l.discount]),
    t: totals(d.lines).ttc,
    p: prevHash,
  });
}

export function paymentPayload(docNumber: string, p: Payment, prevHash: string) {
  return JSON.stringify({ n: docNumber, d: p.date, a: p.amount, m: p.method, p: prevHash });
}

/** Vérifie la chaîne des documents émis et celle des encaissements. */
export function verifyChain(db: Db): { ok: boolean; checked: number; errors: string[] } {
  const errors: string[] = [];
  const issued = db.docs.filter((d) => d.hash);
  const docByPrev = new Map(issued.map((d) => [d.prevHash ?? "", d]));
  let prev = GENESIS;
  let seen = 0;
  while (docByPrev.has(prev)) {
    const d = docByPrev.get(prev)!;
    if (sha256(docPayload(d, d.prevHash ?? "")) !== d.hash) errors.push(`${d.number} : contenu modifié après émission`);
    prev = d.hash!;
    seen++;
  }
  if (seen !== issued.length) errors.push("Document émis hors chaîne (ajouté, supprimé ou réordonné)");
  if (issued.length && prev !== db.chain.docs) errors.push("Dernier document émis absent ou supprimé");

  const pays = db.docs.flatMap((d) => d.payments.map((p) => ({ d, p })));
  // Ordre d'enregistrement : on reconstruit la chaîne en suivant prevHash
  const byPrev = new Map(pays.map((x) => [x.p.prevHash, x]));
  let cur = GENESIS;
  let count = 0;
  while (byPrev.has(cur)) {
    const { d, p } = byPrev.get(cur)!;
    if (sha256(paymentPayload(d.number, p, p.prevHash)) !== p.hash)
      errors.push(`Encaissement du ${p.date} (${d.number}) modifié`);
    cur = p.hash;
    count++;
  }
  if (count !== pays.length) errors.push("Encaissement hors chaîne (ajouté ou supprimé manuellement)");
  if (pays.length && cur !== db.chain.payments) errors.push("Dernier encaissement absent ou supprimé");
  return { ok: errors.length === 0, checked: issued.length + pays.length, errors };
}

/* ---------------- Documents ---------------- */

export function newLine(db: Db, patch: Partial<DocLine> = {}): DocLine {
  const kind = patch.kind ?? "mo";
  return {
    id: uid("l"),
    kind,
    ref: "",
    label: "",
    qty: 1,
    unit: kind === "mo" ? "h" : "u",
    unitPrice: kind === "mo" ? db.settings.billing.laborRate : 0,
    vat: db.settings.billing.vatRate,
    discount: 0,
    ...patch,
  };
}

export function lineFromPart(db: Db, p: Part, qty = 1): DocLine {
  return newLine(db, {
    kind: "piece",
    ref: p.ref,
    label: p.brand ? `${p.label} (${p.brand})` : p.label,
    qty,
    unit: "u",
    unitPrice: p.sellPrice,
    vat: p.vat,
    partId: p.id,
    buyPrice: p.buyPrice,
  });
}

export function linesFromForfait(db: Db, f: Forfait): DocLine[] {
  return f.lines.map((l) => {
    const part = l.partId ? byId(db.parts, l.partId) : undefined;
    return {
      ...l,
      id: uid("l"),
      unitPrice: l.kind === "mo" && !l.unitPrice ? db.settings.billing.laborRate : l.unitPrice,
      buyPrice: part ? part.buyPrice : l.buyPrice,
    };
  });
}

export interface NewDocInput {
  kind: DocKind;
  clientId: ID;
  carId?: ID;
  orId?: ID;
  km?: number;
  lines?: DocLine[];
  date: string;
  sourceId?: ID;
  note?: string;
}

export function createDoc(db: Db, input: NewDocInput): [Db, Doc] {
  const doc: Doc = {
    id: uid("doc"),
    kind: input.kind,
    number: "",
    status: "brouillon",
    date: input.date,
    clientId: input.clientId,
    carId: input.carId,
    orId: input.orId,
    km: input.km,
    lines: input.lines ?? [],
    note: input.note ?? "",
    internal: "",
    sourceId: input.sourceId,
    payments: [],
    createdAt: nowStamp(),
  };
  let vehicles = db.vehicles;
  if (input.orId)
    vehicles = vehicles.map((v) =>
      v.id === input.orId ? { ...v, [input.kind === "devis" ? "quoteId" : "invoiceId"]: doc.id } : v,
    );
  return [{ ...db, docs: [doc, ...db.docs], vehicles }, doc];
}

export class RuleError extends Error {}

export function updateDraft(db: Db, id: ID, patch: Partial<Doc>): Db {
  const d = byId(db.docs, id);
  if (!d) throw new RuleError("Document introuvable");
  if (d.status !== "brouillon") throw new RuleError("Un document émis ne peut plus être modifié. Faites un avoir.");
  return { ...db, docs: db.docs.map((x) => (x.id === id ? { ...x, ...patch, id: x.id, number: x.number } : x)) };
}

export function deleteDraft(db: Db, id: ID): Db {
  const d = byId(db.docs, id);
  if (!d) return db;
  if (d.status !== "brouillon") throw new RuleError("Un document émis ne peut pas être supprimé.");
  return {
    ...db,
    docs: db.docs.filter((x) => x.id !== id),
    vehicles: db.vehicles.map((v) =>
      v.quoteId === id ? { ...v, quoteId: undefined } : v.invoiceId === id ? { ...v, invoiceId: undefined } : v,
    ),
  };
}

/** Émet un document : numéro définitif, copie figée, empreinte chaînée, mouvements de stock. */
export function issueDoc(db: Db, id: ID, on: string): Db {
  const d = byId(db.docs, id);
  if (!d) throw new RuleError("Document introuvable");
  if (d.status !== "brouillon") throw new RuleError("Document déjà émis");
  if (!d.lines.length) throw new RuleError("Ajoutez au moins une ligne avant d'émettre.");
  if (d.lines.some((l) => !l.label.trim())) throw new RuleError("Chaque ligne doit avoir un libellé.");
  if (d.kind === "avoir") {
    const src = byId(db.docs, d.sourceId);
    if (!src || src.kind !== "facture" || src.status === "brouillon")
      throw new RuleError("Un avoir doit être rattaché à une facture émise.");
    const already = creditsFor(db, src.id).reduce((s, a) => s + totals(a.lines).ttc, 0);
    if (totals(d.lines).ttc > totals(src.lines).ttc - already + 0.005)
      throw new RuleError("Le montant de l'avoir dépasse le montant restant de la facture.");
  }
  const client = clientOf(db, d);
  if (!client) throw new RuleError("Client introuvable");
  const car = carOf(db, d);
  const { number, counters } = nextNumber(db, d.kind, on);
  const issued: Doc = {
    ...d,
    number,
    status: "emis",
    date: on,
    issuedAt: nowStamp(),
    sentAt: d.kind === "devis" ? nowStamp() : d.sentAt,
    dueDate: d.kind === "facture" ? addDays(on, db.settings.billing.paymentDays) : undefined,
    validUntil: d.kind === "devis" ? addDays(on, db.settings.billing.quoteValidityDays) : undefined,
    snapshot: {
      client: {
        name: client.name,
        kind: client.kind,
        address: client.address,
        zip: client.zip,
        city: client.city,
        phone: client.phone,
        email: client.email,
        siret: client.siret,
        vatNumber: client.vatNumber,
      },
      car: car
        ? { plate: car.plate, brand: car.brand, model: car.model, version: car.version, vin: car.vin, firstReg: car.firstReg }
        : undefined,
      km: d.km,
    },
    prevHash: db.chain.docs,
  };
  issued.hash = sha256(docPayload(issued, issued.prevHash!));

  let next: Db = {
    ...db,
    counters,
    docs: db.docs.map((x) => (x.id === id ? issued : x)),
    chain: { ...db.chain, docs: issued.hash },
  };

  // Stock : une facture sort les pièces, un avoir les réintègre.
  if (d.kind !== "devis") {
    const dir = d.kind === "facture" ? -1 : 1;
    const moves: StockMove[] = d.lines
      .filter((l) => l.partId && l.qty)
      .map((l) => ({
        id: uid("mv"),
        partId: l.partId!,
        date: on,
        qty: dir * l.qty,
        reason: d.kind === "facture" ? "vente" : "avoir",
        docId: d.id,
        note: number,
      }));
    if (moves.length) {
      const delta = new Map<ID, number>();
      for (const m of moves) delta.set(m.partId, (delta.get(m.partId) ?? 0) + m.qty);
      next = {
        ...next,
        moves: [...moves, ...next.moves],
        parts: next.parts.map((p) => (delta.has(p.id) ? { ...p, stock: r2(p.stock + delta.get(p.id)!) } : p)),
      };
    }
  }

  // Devis transformé quand sa facture est émise
  if (d.kind === "facture" && d.sourceId) {
    next = {
      ...next,
      docs: next.docs.map((x) =>
        x.id === d.sourceId && x.kind === "devis" ? { ...x, status: "transforme", decidedAt: x.decidedAt ?? nowStamp() } : x,
      ),
    };
  }

  // Ordre de réparation : montant et étape mis à jour
  if (d.orId) {
    const t = totals(d.lines);
    next = {
      ...next,
      vehicles: next.vehicles.map((v) =>
        v.id === d.orId
          ? {
              ...v,
              amount: Math.round(t.ttc),
              log: [{ t: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), m: `${DOC_LABEL[d.kind]} ${number} émis` }, ...v.log],
            }
          : v,
      ),
    };
  }
  return next;
}

export function decideQuote(db: Db, id: ID, decision: "accepte" | "refuse"): Db {
  const d = byId(db.docs, id);
  if (!d || d.kind !== "devis") throw new RuleError("Devis introuvable");
  if (d.status !== "emis") throw new RuleError("Seul un devis envoyé peut être accepté ou refusé.");
  return {
    ...db,
    docs: db.docs.map((x) => (x.id === id ? { ...x, status: decision, decidedAt: nowStamp() } : x)),
  };
}

/** Crée la facture (brouillon) à partir d'un devis. */
export function invoiceFromQuote(db: Db, quoteId: ID, on: string): [Db, Doc] {
  const q = byId(db.docs, quoteId);
  if (!q || q.kind !== "devis") throw new RuleError("Devis introuvable");
  if (q.status === "brouillon") throw new RuleError("Émettez d'abord le devis.");
  const existing = db.docs.find((x) => x.kind === "facture" && x.sourceId === q.id);
  if (existing) return [db, existing];
  const base = q.status === "emis" ? decideQuote(db, quoteId, "accepte") : db;
  return createDoc(base, {
    kind: "facture",
    clientId: q.clientId,
    carId: q.carId,
    orId: q.orId,
    km: q.km,
    date: on,
    sourceId: q.id,
    lines: q.lines.map((l) => ({ ...l, id: uid("l") })),
    note: q.note,
  });
}

/** Crée un avoir (brouillon) sur une facture émise, par défaut pour le reste non couvert. */
export function creditFromInvoice(db: Db, invoiceId: ID, on: string): [Db, Doc] {
  const inv = byId(db.docs, invoiceId);
  if (!inv || inv.kind !== "facture" || inv.status === "brouillon") throw new RuleError("Facture émise introuvable");
  return createDoc(db, {
    kind: "avoir",
    clientId: inv.clientId,
    carId: inv.carId,
    km: inv.km,
    date: on,
    sourceId: inv.id,
    lines: inv.lines.map((l) => ({ ...l, id: uid("l") })),
    note: `Avoir sur la facture ${inv.number}`,
  });
}

export function addPayment(
  db: Db,
  invoiceId: ID,
  input: { amount: number; method: PayMethod; date: string; note?: string },
): Db {
  const inv = byId(db.docs, invoiceId);
  if (!inv || inv.kind !== "facture" || inv.status === "brouillon") throw new RuleError("Facture émise introuvable");
  const amount = r2(input.amount);
  if (!(amount > 0)) throw new RuleError("Montant invalide");
  const due = balance(db, inv);
  if (amount > due + 0.005) throw new RuleError(`Le montant dépasse le reste à payer (${due.toFixed(2)} €).`);
  const p: Payment = {
    id: uid("pay"),
    date: input.date,
    amount,
    method: input.method,
    note: input.note ?? "",
    prevHash: db.chain.payments,
    hash: "",
  };
  p.hash = sha256(paymentPayload(inv.number, p, p.prevHash));
  return {
    ...db,
    docs: db.docs.map((x) => (x.id === invoiceId ? { ...x, payments: [...x.payments, p] } : x)),
    chain: { ...db.chain, payments: p.hash },
  };
}

/* ---------------- Clients, véhicules, stock ---------------- */

export function upsert<T extends { id: ID }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list];
}

export function canDeleteClient(db: Db, id: ID) {
  return !db.docs.some((d) => d.clientId === id && d.status !== "brouillon");
}

export function deleteClient(db: Db, id: ID): Db {
  if (!canDeleteClient(db, id)) throw new RuleError("Ce client a des documents émis : il doit être conservé.");
  const carIds = new Set(db.cars.filter((c) => c.clientId === id).map((c) => c.id));
  return {
    ...db,
    clients: db.clients.filter((c) => c.id !== id),
    cars: db.cars.filter((c) => c.clientId !== id),
    docs: db.docs.filter((d) => d.clientId !== id),
    messages: db.messages.filter((m) => m.clientId !== id),
    vehicles: db.vehicles.map((v) => (v.clientId === id ? { ...v, clientId: undefined, carId: v.carId && carIds.has(v.carId) ? undefined : v.carId } : v)),
  };
}

export function stockMove(db: Db, partId: ID, qty: number, reason: "reception" | "ajustement", on: string, note = "", buyPrice?: number): Db {
  const p = byId(db.parts, partId);
  if (!p) throw new RuleError("Pièce introuvable");
  if (!qty) return db;
  const move: StockMove = { id: uid("mv"), partId, date: on, qty, reason, note };
  return {
    ...db,
    moves: [move, ...db.moves],
    parts: db.parts.map((x) =>
      x.id === partId ? { ...x, stock: r2(x.stock + qty), buyPrice: typeof buyPrice === "number" && buyPrice > 0 ? buyPrice : x.buyPrice } : x,
    ),
  };
}

export const lowStock = (db: Db) => db.parts.filter((p) => p.stock <= p.minStock);

/* ---------------- Messages et relances ---------------- */

export function fillTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}

export interface Reminder {
  id: string;
  kind: TemplateId;
  label: string;
  detail: string;
  urgency: number;
  clientId: ID;
  carId?: ID;
  docId?: ID;
  date?: string;
}

/** Relances à faire, triées par urgence (plus le chiffre est petit, plus c'est urgent). */
export function reminders(db: Db, on: string): Reminder[] {
  const out: Reminder[] = [];
  const r = db.settings.reminders;
  const lastSent = (key: string) => db.messages.some((m) => `${m.template}:${m.carId ?? m.docId}` === key && daysBetween(m.date.slice(0, 10), on) < 20);

  for (const c of db.cars) {
    if (c.ctDue) {
      const left = daysBetween(on, c.ctDue);
      if (left <= r.ctDays && !lastSent(`rappel_ct:${c.id}`))
        out.push({
          id: `ct-${c.id}`,
          kind: "rappel_ct",
          label: left < 0 ? "Contrôle technique dépassé" : "Contrôle technique à prévoir",
          detail: left < 0 ? `Échéance passée de ${-left} j` : `Dans ${left} j`,
          urgency: left,
          clientId: c.clientId,
          carId: c.id,
          date: c.ctDue,
        });
    }
    const svcLeft = c.serviceDue ? daysBetween(on, c.serviceDue) : null;
    const kmLeft = c.serviceKm ? c.serviceKm - c.km : null;
    if (((svcLeft !== null && svcLeft <= r.serviceDays) || (kmLeft !== null && kmLeft <= 1000)) && !lastSent(`rappel_entretien:${c.id}`))
      out.push({
        id: `svc-${c.id}`,
        kind: "rappel_entretien",
        label: "Révision à prévoir",
        detail: [svcLeft !== null ? (svcLeft < 0 ? `dépassée de ${-svcLeft} j` : `dans ${svcLeft} j`) : "", kmLeft !== null ? `${kmLeft.toLocaleString("fr-FR")} km restants` : ""].filter(Boolean).join(" · "),
        urgency: Math.min(svcLeft ?? 999, kmLeft !== null ? kmLeft / 50 : 999),
        clientId: c.clientId,
        carId: c.id,
        date: c.serviceDue,
      });
  }
  for (const d of db.docs) {
    if (d.kind === "devis" && d.status === "emis" && d.sentAt) {
      const since = daysBetween(d.sentAt.slice(0, 10), on);
      if (since >= r.quoteFollowDays && !lastSent(`devis:${d.id}`))
        out.push({ id: `q-${d.id}`, kind: "devis", label: `Devis ${d.number} sans réponse`, detail: `Envoyé il y a ${since} j`, urgency: 10 - since, clientId: d.clientId, carId: d.carId, docId: d.id });
    }
    if (d.kind === "facture" && d.status === "emis") {
      const st = invoiceState(db, d, on);
      if ((st === "en_retard" || st === "a_payer" || st === "partielle") && d.dueDate && daysBetween(d.dueDate, on) > 7 && !lastSent(`impaye:${d.id}`))
        out.push({ id: `i-${d.id}`, kind: "impaye", label: `Facture ${d.number} impayée`, detail: `Échue depuis ${daysBetween(d.dueDate, on)} j`, urgency: -daysBetween(d.dueDate, on), clientId: d.clientId, carId: d.carId, docId: d.id });
    }
  }
  for (const v of db.vehicles) {
    if (v.stage === "pret" && v.clientId && !db.messages.some((m) => m.template === "pret" && m.carId === v.carId && daysBetween(m.date.slice(0, 10), on) < 2))
      out.push({ id: `p-${v.id}`, kind: "pret", label: "Véhicule prêt à prévenir", detail: `${v.brand} ${v.model} · ${v.plate}`, urgency: -50, clientId: v.clientId, carId: v.carId });
  }
  return out.sort((a, b) => a.urgency - b.urgency);
}

export function logMessage(db: Db, m: Omit<Message, "id">): Db {
  return { ...db, messages: [{ ...m, id: uid("msg") }, ...db.messages] };
}

/* ---------------- Recherche d'un client ou d'un véhicule existant ---------------- */

export const normPlate = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const fmtPlate = (s: string) => {
  const p = normPlate(s);
  return /^[A-Z]{2}\d{3}[A-Z]{2}$/.test(p) ? `${p.slice(0, 2)}-${p.slice(2, 5)}-${p.slice(5)}` : s.toUpperCase().trim();
};

export const findCarByPlate = (db: Db, plate: string) => {
  const p = normPlate(plate);
  return p ? db.cars.find((c) => normPlate(c.plate) === p) : undefined;
};

export const findClientByName = (db: Db, name: string) => {
  const n = name.trim().toLowerCase();
  return n ? db.clients.find((c) => c.name.trim().toLowerCase() === n) : undefined;
};

export function emptyClient(patch: Partial<Client> = {}): Client {
  return {
    id: uid("cli"),
    kind: "particulier",
    name: "",
    phone: "",
    email: "",
    address: "",
    zip: "",
    city: "",
    notes: "",
    consentSms: false,
    consentEmail: false,
    createdAt: nowStamp(),
    ...patch,
  };
}

export function emptyCar(clientId: ID, patch: Partial<Car> = {}): Car {
  return {
    id: uid("car"),
    clientId,
    plate: "",
    vin: "",
    brand: "",
    model: "",
    version: "",
    engine: "",
    gearbox: "",
    color: "#AEB5BD",
    colorName: "",
    km: 0,
    tyres: "",
    histovecUrl: "",
    historyReportUrl: "",
    notes: "",
    source: "Saisie manuelle",
    createdAt: nowStamp(),
    ...patch,
  };
}

export function emptyPart(db: Db, patch: Partial<Part> = {}): Part {
  return {
    id: uid("pt"),
    ref: "",
    label: "",
    brand: "",
    category: "Divers",
    supplier: "",
    buyPrice: 0,
    sellPrice: 0,
    vat: db.settings.billing.vatRate,
    stock: 0,
    minStock: 0,
    location: "",
    ...patch,
  };
}

import { describe, expect, it } from "vitest";
import { buildDemoDb } from "./seed";
import {
  addPayment,
  balance,
  createDoc,
  creditFromInvoice,
  fmtPlate,
  invoiceFromQuote,
  invoiceState,
  issueDoc,
  newLine,
  nextNumber,
  reminders,
  RuleError,
  updateDraft,
  verifyChain,
} from "./engine";
import { totals } from "./money";
import { sha256 } from "./sha256";

const ON = "2026-12-03";

describe("sha256", () => {
  it("donne les empreintes de référence", () => {
    expect(sha256("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256("é".repeat(100))).toHaveLength(64);
  });
});

describe("totaux", () => {
  it("calcule HT, TVA par taux et TTC au centime", () => {
    const t = totals([
      { id: "a", kind: "mo", ref: "", label: "MO", qty: 1.5, unit: "h", unitPrice: 68, vat: 20, discount: 0 },
      { id: "b", kind: "piece", ref: "", label: "Filtre", qty: 3, unit: "u", unitPrice: 14.9, vat: 20, discount: 10, buyPrice: 4.9 },
      { id: "c", kind: "divers", ref: "", label: "Taxe", qty: 1, unit: "u", unitPrice: 10, vat: 0, discount: 0 },
    ]);
    expect(t.labor).toBe(102);
    expect(t.parts).toBe(40.23);
    expect(t.ht).toBe(152.23);
    expect(t.vat).toBe(28.45);
    expect(t.ttc).toBe(180.68);
    expect(t.hours).toBe(1.5);
    expect(t.partsMargin).toBe(25.53);
  });
});

describe("documents", () => {
  const base = () => buildDemoDb(ON);

  it("numérote sans trou à l'émission seulement", () => {
    let db = base();
    const before = db.counters[`facture-2026`] ?? 0;
    const cli = db.clients[0];
    let d;
    [db, d] = createDoc(db, { kind: "facture", clientId: cli.id, date: ON, lines: [newLine(db, { label: "Test", qty: 1 })] });
    expect(d.number).toBe("");
    db = issueDoc(db, d.id, ON);
    const issued = db.docs.find((x) => x.id === d.id)!;
    expect(issued.number).toBe(`F-2026-${String(before + 1).padStart(4, "0")}`);
    expect(nextNumber(db, "facture", ON).number).toBe(`F-2026-${String(before + 2).padStart(4, "0")}`);
  });

  it("interdit de modifier un document émis", () => {
    let db = base();
    const d = db.docs.find((x) => x.kind === "facture" && x.status === "emis")!;
    expect(() => updateDraft(db, d.id, { note: "x" })).toThrow(RuleError);
    db = { ...db };
  });

  it("détecte une falsification de facture émise", () => {
    const db = base();
    expect(verifyChain(db).ok).toBe(true);
    const target = db.docs.find((x) => x.kind === "facture" && x.status === "emis")!;
    const forged = {
      ...db,
      docs: db.docs.map((x) => (x.id === target.id ? { ...x, lines: x.lines.map((l, i) => (i === 0 ? { ...l, unitPrice: l.unitPrice + 1 } : l)) } : x)),
    };
    const r = verifyChain(forged);
    expect(r.ok).toBe(false);
    expect(r.errors.join(" ")).toContain(target.number);
  });

  it("encaisse, refuse un trop-perçu et solde la facture", () => {
    let db = base();
    const cli = db.clients[0];
    let d;
    [db, d] = createDoc(db, { kind: "facture", clientId: cli.id, date: ON, lines: [newLine(db, { label: "Main-d'œuvre", qty: 2 })] });
    db = issueDoc(db, d.id, ON);
    const inv = () => db.docs.find((x) => x.id === d.id)!;
    expect(balance(db, inv())).toBe(163.2);
    expect(() => addPayment(db, d.id, { amount: 500, method: "cb", date: ON })).toThrow(RuleError);
    db = addPayment(db, d.id, { amount: 100, method: "cb", date: ON });
    expect(invoiceState(db, inv(), ON)).toBe("partielle");
    db = addPayment(db, d.id, { amount: 63.2, method: "especes", date: ON });
    expect(invoiceState(db, inv(), ON)).toBe("payee");
    expect(verifyChain(db).ok).toBe(true);
  });

  it("transforme un devis en facture et annule par avoir", () => {
    let db = base();
    const cli = db.clients[1];
    let q;
    [db, q] = createDoc(db, { kind: "devis", clientId: cli.id, date: ON, lines: [newLine(db, { label: "Diagnostic", qty: 1 })] });
    db = issueDoc(db, q.id, ON);
    let inv;
    [db, inv] = invoiceFromQuote(db, q.id, ON);
    db = issueDoc(db, inv.id, ON);
    expect(db.docs.find((x) => x.id === q.id)!.status).toBe("transforme");
    let av;
    [db, av] = creditFromInvoice(db, inv.id, ON);
    db = issueDoc(db, av.id, ON);
    const issuedInv = db.docs.find((x) => x.id === inv.id)!;
    expect(invoiceState(db, issuedInv, ON)).toBe("annulee");
    expect(balance(db, issuedInv)).toBe(0);
    // Un second avoir dépasserait la facture
    let av2;
    [db, av2] = creditFromInvoice(db, inv.id, ON);
    expect(() => issueDoc(db, av2.id, ON)).toThrow(RuleError);
  });

  it("sort les pièces du stock à la facturation", () => {
    let db = base();
    const part = db.parts[0];
    const before = part.stock;
    let d;
    [db, d] = createDoc(db, {
      kind: "facture",
      clientId: db.clients[0].id,
      date: ON,
      lines: [newLine(db, { kind: "piece", label: part.label, qty: 2, unitPrice: part.sellPrice, partId: part.id })],
    });
    db = issueDoc(db, d.id, ON);
    expect(db.parts.find((p) => p.id === part.id)!.stock).toBe(before - 2);
  });
});

describe("relances et plaques", () => {
  it("propose des relances triées", () => {
    const list = reminders(buildDemoDb(ON), ON);
    expect(list.length).toBeGreaterThan(0);
    for (let i = 1; i < list.length; i++) expect(list[i].urgency).toBeGreaterThanOrEqual(list[i - 1].urgency);
  });
  it("met en forme les plaques SIV", () => {
    expect(fmtPlate("ab123cd")).toBe("AB-123-CD");
    expect(fmtPlate(" ab 123 cd ")).toBe("AB-123-CD");
    expect(fmtPlate("1234 AB 84")).toBe("1234 AB 84");
  });
});

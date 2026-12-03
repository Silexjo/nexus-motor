"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { Field, Modal, NumInput } from "./kit";
import { useStore } from "@/lib/store";
import { emptyCar, emptyClient, emptyPart, findCarByPlate, fmtPlate } from "@/lib/engine";
import { FUELS, PAY_METHODS, type Car, type Client, type Part, type PayMethod } from "@/lib/model";
import { usePlateLookup } from "@/lib/usePlate";
import { today, toISO } from "@/lib/dates";
import { eur } from "@/lib/money";
import { CAR_COLORS } from "@/lib/car-svg";

const COLORS = CAR_COLORS.map(([name, hex]) => ({ name, hex }));
import { findType } from "@/lib/catalog";

/* ---------------- Client ---------------- */

export function ClientForm({ initial, onClose, onSaved }: { initial?: Client; onClose: () => void; onSaved?: (c: Client) => void }) {
  const { saveClient } = useStore();
  const [c, setC] = useState<Client>(initial ?? emptyClient());
  const [err, setErr] = useState("");
  const set = <K extends keyof Client>(k: K, v: Client[K]) => setC((x) => ({ ...x, [k]: v }));
  const submit = () => {
    if (!c.name.trim()) return setErr("Le nom est obligatoire.");
    if (c.email && !/^\S+@\S+\.\S+$/.test(c.email)) return setErr("Adresse e-mail invalide.");
    const saved = { ...c, name: c.name.trim() };
    saveClient(saved);
    onSaved?.(saved);
    onClose();
  };
  return (
    <Modal
      title={initial ? "Modifier le client" : "Nouveau client"}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit}>
            <Icon name="Check" size={18} /> Enregistrer
          </button>
        </>
      }
    >
      <div className="seg" role="group" aria-label="Type de client">
        {(["particulier", "professionnel"] as const).map((k) => (
          <button key={k} aria-pressed={c.kind === k} onClick={() => set("kind", k)}>
            {k === "particulier" ? "Particulier" : "Professionnel"}
          </button>
        ))}
      </div>
      <div className="grid2">
        <Field label={c.kind === "professionnel" ? "Raison sociale" : "Nom (avec civilité)"} error={err && !c.name.trim() ? err : undefined} className="span2">
          <input className="input" value={c.name} onChange={(e) => set("name", e.target.value)} placeholder={c.kind === "professionnel" ? "Transports Simon" : "Mme Dupont"} />
        </Field>
        <Field label="Téléphone">
          <input className="input" type="tel" value={c.phone} onChange={(e) => set("phone", e.target.value)} placeholder="06 12 34 56 78" />
        </Field>
        <Field label="E-mail" error={err.includes("e-mail") ? err : undefined}>
          <input className="input" type="email" value={c.email} onChange={(e) => set("email", e.target.value)} placeholder="nom@exemple.fr" />
        </Field>
        <Field label="Adresse" className="span2">
          <input className="input" value={c.address} onChange={(e) => set("address", e.target.value)} />
        </Field>
        <Field label="Code postal">
          <input className="input" inputMode="numeric" value={c.zip} onChange={(e) => set("zip", e.target.value)} />
        </Field>
        <Field label="Ville">
          <input className="input" value={c.city} onChange={(e) => set("city", e.target.value)} />
        </Field>
        {c.kind === "professionnel" && (
          <>
            <Field label="SIRET">
              <input className="input" value={c.siret ?? ""} onChange={(e) => set("siret", e.target.value)} />
            </Field>
            <Field label="N° de TVA intracommunautaire">
              <input className="input" value={c.vatNumber ?? ""} onChange={(e) => set("vatNumber", e.target.value)} />
            </Field>
          </>
        )}
        <Field label="Notes internes" className="span2">
          <textarea className="input textarea" value={c.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        <strong style={{ fontSize: 13 }}>Consentement aux rappels (RGPD)</strong>
        <label className="check">
          <input type="checkbox" checked={c.consentSms} onChange={(e) => set("consentSms", e.target.checked)} /> Accepte les rappels par SMS
        </label>
        <label className="check">
          <input type="checkbox" checked={c.consentEmail} onChange={(e) => set("consentEmail", e.target.checked)} /> Accepte les rappels par e-mail
        </label>
      </div>
    </Modal>
  );
}

/* ---------------- Fiche véhicule ---------------- */

export function CarForm({
  initial,
  clientId,
  onClose,
  onSaved,
}: {
  initial?: Car;
  clientId?: string;
  onClose: () => void;
  onSaved?: (c: Car) => void;
}) {
  const { db, saveCar, notify } = useStore();
  const [c, setC] = useState<Car>(initial ?? emptyCar(clientId ?? db.clients[0]?.id ?? ""));
  const [err, setErr] = useState("");
  const { lookup, busy } = usePlateLookup();
  const set = <K extends keyof Car>(k: K, v: Car[K]) => setC((x) => ({ ...x, [k]: v }));

  const identify = async () => {
    if (!c.plate.trim()) return setErr("Saisissez la plaque d'abord.");
    const r = await lookup(c.plate);
    if (!r.found) return notify(r.message ?? "Véhicule non trouvé", "bad");
    setC((x) => ({
      ...x,
      plate: fmtPlate(x.plate),
      brand: r.brand ?? x.brand,
      model: r.model ?? x.model,
      version: r.version ?? x.version,
      vin: r.vin ?? x.vin,
      firstReg: r.firstReg ?? x.firstReg,
      year: r.firstReg ? Number(r.firstReg.slice(0, 4)) : x.year,
      fuel: r.fuel ?? x.fuel,
      fiscalHp: r.fiscalHp ?? x.fiscalHp,
      hp: r.hp ?? x.hp,
      engine: r.engine ?? x.engine,
      gearbox: r.gearbox ?? x.gearbox,
      colorName: r.colorName ?? x.colorName,
      source: `${r.source} · ${new Date().toLocaleDateString("fr-FR")}`,
    }));
    notify(`Véhicule identifié : ${r.brand ?? ""} ${r.model ?? ""}`, "ok");
  };

  const submit = () => {
    if (!c.clientId) return setErr("Choisissez le propriétaire.");
    if (!c.brand.trim() || !c.model.trim()) return setErr("Marque et modèle sont obligatoires.");
    const dup = c.plate.trim() ? findCarByPlate(db, c.plate) : undefined;
    if (dup && dup.id !== c.id) return setErr(`Cette plaque existe déjà (${dup.brand} ${dup.model}).`);
    if (c.vin && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(c.vin)) return setErr("Le VIN doit comporter 17 caractères (sans I, O ni Q).");
    const saved: Car = { ...c, plate: c.plate.trim() ? fmtPlate(c.plate) : "", vin: c.vin.toUpperCase(), type: c.type ?? findType(c.brand, c.model) ?? undefined };
    saveCar(saved);
    onSaved?.(saved);
    onClose();
  };

  return (
    <Modal
      title={initial ? "Modifier la fiche véhicule" : "Nouveau véhicule"}
      width={760}
      onClose={onClose}
      footer={
        <>
          {err && <span className="err" style={{ marginRight: "auto", color: "var(--red)", fontWeight: 700, fontSize: 13 }}>{err}</span>}
          <button className="btn btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={submit}>
            <Icon name="Check" size={18} /> Enregistrer
          </button>
        </>
      }
    >
      <div className="grid3">
        <Field label="Immatriculation">
          <input className="input mono" value={c.plate} onChange={(e) => set("plate", e.target.value.toUpperCase())} placeholder="AB-123-CD" />
        </Field>
        <div className="field" style={{ justifyContent: "flex-end" }}>
          <button className="btn btn-secondary" onClick={identify} disabled={busy}>
            <Icon name="ScanSearch" size={18} /> {busy ? "Recherche…" : "Identifier par la plaque"}
          </button>
        </div>
        <Field label="Propriétaire">
          <select className="select" value={c.clientId} onChange={(e) => set("clientId", e.target.value)}>
            <option value="">— Choisir —</option>
            {db.clients.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Marque">
          <input className="input" value={c.brand} onChange={(e) => set("brand", e.target.value)} />
        </Field>
        <Field label="Modèle">
          <input className="input" value={c.model} onChange={(e) => set("model", e.target.value)} />
        </Field>
        <Field label="Version / finition">
          <input className="input" value={c.version} onChange={(e) => set("version", e.target.value)} />
        </Field>
        <Field label="VIN (n° de série)" className="span2" hint="17 caractères, case E de la carte grise">
          <input className="input mono" value={c.vin} maxLength={17} onChange={(e) => set("vin", e.target.value.toUpperCase())} />
        </Field>
        <Field label="1re mise en circulation">
          <input className="input" type="date" value={c.firstReg ?? ""} onChange={(e) => setC((x) => ({ ...x, firstReg: e.target.value || undefined, year: e.target.value ? Number(e.target.value.slice(0, 4)) : x.year }))} />
        </Field>
        <Field label="Énergie">
          <select className="select" value={c.fuel ?? ""} onChange={(e) => set("fuel", (e.target.value || undefined) as Car["fuel"])}>
            <option value="">—</option>
            {FUELS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Puissance fiscale (CV)">
          <NumInput value={c.fiscalHp ?? 0} step={1} min={0} onChange={(n) => set("fiscalHp", n || undefined)} />
        </Field>
        <Field label="Puissance (ch)">
          <NumInput value={c.hp ?? 0} step={1} min={0} onChange={(n) => set("hp", n || undefined)} />
        </Field>
        <Field label="Motorisation">
          <input className="input" value={c.engine} onChange={(e) => set("engine", e.target.value)} />
        </Field>
        <Field label="Boîte de vitesses">
          <select className="select" value={c.gearbox} onChange={(e) => set("gearbox", e.target.value)}>
            <option value="">—</option>
            <option>Manuelle</option>
            <option>Automatique</option>
          </select>
        </Field>
        <Field label="Couleur">
          <select
            className="select"
            value={c.color}
            onChange={(e) => {
              const col = COLORS.find((x) => x.hex === e.target.value);
              setC((x) => ({ ...x, color: e.target.value, colorName: col?.name ?? x.colorName }));
            }}
          >
            {COLORS.map((x) => (
              <option key={x.hex} value={x.hex}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kilométrage">
          <NumInput value={c.km} step={1} min={0} onChange={(n) => setC((x) => ({ ...x, km: Math.round(n), kmDate: today() }))} />
        </Field>
        <Field label="Dimension des pneus">
          <input className="input" value={c.tyres} onChange={(e) => set("tyres", e.target.value)} placeholder="205/55 R16 91V" />
        </Field>
        <Field label="Prochain contrôle technique">
          <input className="input" type="date" value={c.ctDue ?? ""} onChange={(e) => set("ctDue", e.target.value || undefined)} />
        </Field>
        <Field label="Prochaine révision (date)">
          <input className="input" type="date" value={c.serviceDue ?? ""} onChange={(e) => set("serviceDue", e.target.value || undefined)} />
        </Field>
        <Field label="Prochaine révision (km)">
          <NumInput value={c.serviceKm ?? 0} step={1000} min={0} onChange={(n) => set("serviceKm", n || undefined)} />
        </Field>
        <Field label="Lien du rapport HistoVec" className="span3" hint="Rapport officiel et gratuit, généré par le titulaire de la carte grise sur histovec.interieur.gouv.fr">
          <input className="input" type="url" value={c.histovecUrl} onChange={(e) => set("histovecUrl", e.target.value)} placeholder="https://histovec.interieur.gouv.fr/…" />
        </Field>
        <Field label="Lien d'un rapport d'historique (carVertical ou autre)" className="span3">
          <input className="input" type="url" value={c.historyReportUrl} onChange={(e) => set("historyReportUrl", e.target.value)} placeholder="https://…" />
        </Field>
        <Field label="Notes" className="span3">
          <textarea className="input textarea" value={c.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>
        Source des données techniques : {c.source}
      </p>
    </Modal>
  );
}

/* ---------------- Encaissement ---------------- */

export function PaymentForm({ due, onClose, onPay }: { due: number; onClose: () => void; onPay: (p: { amount: number; method: PayMethod; date: string; note: string }) => boolean }) {
  const [amount, setAmount] = useState(due);
  const [method, setMethod] = useState<PayMethod>("cb");
  const [date, setDate] = useState(toISO(new Date()));
  const [note, setNote] = useState("");
  return (
    <Modal
      title="Enregistrer un encaissement"
      width={480}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={() => onPay({ amount, method, date, note }) && onClose()}>
            <Icon name="CircleDollarSign" size={18} /> Encaisser {eur(amount)}
          </button>
        </>
      }
    >
      <p className="muted">Reste à payer : <strong className="mono">{eur(due)}</strong></p>
      <div className="grid2">
        <Field label="Montant TTC">
          <NumInput value={amount} min={0} onChange={setAmount} />
        </Field>
        <Field label="Date">
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Mode de règlement" className="span2">
          <select className="select" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
            {PAY_METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Référence (n° de chèque, de transaction…)" className="span2">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>Un encaissement enregistré ne peut plus être modifié ni supprimé (journal inaltérable).</p>
    </Modal>
  );
}

/* ---------------- Article de stock ---------------- */

export function PartForm({ initial, onClose }: { initial?: Part; onClose: () => void }) {
  const { db, savePart } = useStore();
  const [p, setP] = useState<Part>(initial ?? emptyPart(db));
  const [err, setErr] = useState("");
  const set = <K extends keyof Part>(k: K, v: Part[K]) => setP((x) => ({ ...x, [k]: v }));
  const cats = [...new Set(db.parts.map((x) => x.category))].sort();
  const sups = [...new Set(db.parts.map((x) => x.supplier).filter(Boolean))].sort();
  const margin = p.sellPrice > 0 ? Math.round(((p.sellPrice - p.buyPrice) / p.sellPrice) * 100) : 0;
  return (
    <Modal
      title={initial ? "Modifier l'article" : "Nouvel article"}
      onClose={onClose}
      footer={
        <>
          {err && <span style={{ marginRight: "auto", color: "var(--red)", fontWeight: 700, fontSize: 13 }}>{err}</span>}
          <button className="btn btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!p.label.trim()) return setErr("La désignation est obligatoire.");
              if (db.parts.some((x) => x.ref && x.ref === p.ref.trim() && x.id !== p.id)) return setErr("Cette référence existe déjà.");
              savePart({ ...p, ref: p.ref.trim(), label: p.label.trim() });
              onClose();
            }}
          >
            <Icon name="Check" size={18} /> Enregistrer
          </button>
        </>
      }
    >
      <div className="grid2">
        <Field label="Référence">
          <input className="input mono" value={p.ref} onChange={(e) => set("ref", e.target.value.toUpperCase())} />
        </Field>
        <Field label="Marque">
          <input className="input" value={p.brand} onChange={(e) => set("brand", e.target.value)} />
        </Field>
        <Field label="Désignation" className="span2">
          <input className="input" value={p.label} onChange={(e) => set("label", e.target.value)} />
        </Field>
        <Field label="Catégorie">
          <input className="input" list="cats" value={p.category} onChange={(e) => set("category", e.target.value)} />
        </Field>
        <Field label="Fournisseur">
          <input className="input" list="sups" value={p.supplier} onChange={(e) => set("supplier", e.target.value)} />
        </Field>
        <Field label="Prix d'achat HT">
          <NumInput value={p.buyPrice} min={0} onChange={(n) => set("buyPrice", n)} />
        </Field>
        <Field label="Prix de vente HT" hint={p.sellPrice ? `Marge : ${margin} % · TTC ${eur(p.sellPrice * (1 + p.vat / 100))}` : undefined}>
          <NumInput value={p.sellPrice} min={0} onChange={(n) => set("sellPrice", n)} />
        </Field>
        <Field label="TVA (%)">
          <NumInput value={p.vat} min={0} step={0.1} onChange={(n) => set("vat", n)} />
        </Field>
        <Field label="Emplacement">
          <input className="input" value={p.location} onChange={(e) => set("location", e.target.value)} placeholder="Étagère A2" />
        </Field>
        {!initial && (
          <Field label="Stock initial">
            <NumInput value={p.stock} step={1} onChange={(n) => set("stock", n)} />
          </Field>
        )}
        <Field label="Stock minimum (alerte)">
          <NumInput value={p.minStock} step={1} min={0} onChange={(n) => set("minStock", n)} />
        </Field>
      </div>
      <datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="sups">{sups.map((c) => <option key={c} value={c} />)}</datalist>
    </Modal>
  );
}

export function StockForm({ part, onClose }: { part: Part; onClose: () => void }) {
  const { moveStock } = useStore();
  const [mode, setMode] = useState<"reception" | "ajustement">("reception");
  const [qty, setQty] = useState(1);
  const [buy, setBuy] = useState(part.buyPrice);
  const [note, setNote] = useState("");
  return (
    <Modal
      title={`Stock : ${part.label}`}
      width={480}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button
            className="btn btn-primary"
            disabled={!qty}
            onClick={() => {
              moveStock(part.id, mode === "reception" ? Math.abs(qty) : qty, mode, note || (mode === "reception" ? "Réception fournisseur" : "Inventaire"), mode === "reception" ? buy : undefined);
              onClose();
            }}
          >
            <Icon name="Check" size={18} /> Valider
          </button>
        </>
      }
    >
      <div className="seg" role="group" aria-label="Type de mouvement">
        <button aria-pressed={mode === "reception"} onClick={() => setMode("reception")}>
          Réception
        </button>
        <button aria-pressed={mode === "ajustement"} onClick={() => setMode("ajustement")}>
          Correction d&apos;inventaire
        </button>
      </div>
      <p className="muted">Stock actuel : <strong>{part.stock}</strong></p>
      <div className="grid2">
        <Field label={mode === "reception" ? "Quantité reçue" : "Écart (+ ou −)"}>
          <NumInput value={qty} step={1} onChange={setQty} />
        </Field>
        {mode === "reception" && (
          <Field label="Prix d'achat HT unitaire">
            <NumInput value={buy} min={0} onChange={setBuy} />
          </Field>
        )}
        <Field label="Note" className="span2">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === "reception" ? "BL n°…" : "Motif"} />
        </Field>
      </div>
    </Modal>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { Badge, download, Empty, Field, Kpi, Modal, NumInput, SearchBox, toCsv } from "@/components/kit";
import { PartForm, StockForm } from "@/components/forms";
import { matchText, useStore } from "@/lib/store";
import { byId, lowStock, newLine, uid } from "@/lib/engine";
import { eur, totals } from "@/lib/money";
import { fmtDate } from "@/lib/dates";
import { LINE_KINDS, type DocLine, type Forfait, type Part } from "@/lib/model";

type Tab = "stock" | "forfaits" | "mouvements" | "commande";

export default function PiecesPage() {
  const { db, notify, removePart, removeForfait } = useStore();
  const [tab, setTab] = useState<Tab>("stock");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [editPart, setEditPart] = useState<Part | null | "new">(null);
  const [stockOf, setStockOf] = useState<Part | null>(null);
  const [editF, setEditF] = useState<Forfait | null | "new">(null);

  const cats = [...new Set(db.parts.map((p) => p.category))].sort();
  const parts = useMemo(
    () => db.parts.filter((p) => (!cat || p.category === cat) && matchText(`${p.ref} ${p.label} ${p.brand} ${p.supplier} ${p.location}`, q)).sort((a, b) => a.category.localeCompare(b.category) || a.label.localeCompare(b.label)),
    [db.parts, q, cat],
  );
  const low = lowStock(db);
  const value = db.parts.reduce((s, p) => s + Math.max(0, p.stock) * p.buyPrice, 0);
  const bySupplier = useMemo(() => {
    const m = new Map<string, Part[]>();
    for (const p of low) m.set(p.supplier || "Sans fournisseur", [...(m.get(p.supplier || "Sans fournisseur") ?? []), p]);
    return [...m.entries()];
  }, [low]);

  const orderText = (sup: string, list: Part[]) =>
    `Bonjour,\n\nMerci de nous livrer :\n${list.map((p) => `- ${p.ref} · ${p.label} : ${Math.max(1, p.minStock * 2 - p.stock)} u.`).join("\n")}\n\nCordialement,\n${db.settings.brand.name}\n${db.settings.legal.phone}`;

  return (
    <>
      <PageHeader title="Stock & forfaits" />
      <div className="pad" style={{ paddingBottom: 40 }}>
        <div className="kpis">
          <Kpi label="Articles" value={db.parts.length} icon="Boxes" sub={`${cats.length} catégories`} />
          <Kpi label="Valeur du stock (achat HT)" value={eur(value, 0)} icon="CircleDollarSign" />
          <Kpi label="Sous le seuil" value={low.length} icon="TriangleAlert" tone={low.length ? "warn" : "good"} sub={low.length ? "À commander" : "Rien à commander"} />
          <Kpi label="Forfaits" value={db.forfaits.length} icon="ClipboardList" />
        </div>

        <div className="toolbar">
          <div className="seg" role="tablist" aria-label="Section">
            {(
              [
                ["stock", "Articles"],
                ["forfaits", "Forfaits"],
                ["commande", `À commander${low.length ? ` (${low.length})` : ""}`],
                ["mouvements", "Mouvements"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
          <span className="grow" />
          {tab === "stock" && (
            <>
              <button
                className="btn btn-secondary"
                onClick={() =>
                  download(
                    "inventaire.csv",
                    toCsv([["Référence", "Désignation", "Marque", "Catégorie", "Fournisseur", "Emplacement", "Stock", "Seuil", "Achat HT", "Vente HT", "Valeur"], ...db.parts.map((p) => [p.ref, p.label, p.brand, p.category, p.supplier, p.location, p.stock, p.minStock, p.buyPrice, p.sellPrice, Math.round(p.stock * p.buyPrice * 100) / 100])]),
                    "text/csv",
                  )
                }
              >
                <Icon name="Download" size={18} /> Inventaire
              </button>
              <button className="btn btn-primary" onClick={() => setEditPart("new")}>
                <Icon name="PackagePlus" size={18} /> Nouvel article
              </button>
            </>
          )}
          {tab === "forfaits" && (
            <button className="btn btn-primary" onClick={() => setEditF("new")}>
              <Icon name="Plus" size={18} /> Nouveau forfait
            </button>
          )}
        </div>

        {tab === "stock" && (
          <>
            <div className="toolbar" style={{ marginTop: 12 }}>
              <SearchBox value={q} onChange={setQ} placeholder="Référence, désignation, fournisseur…" />
              <select className="select" style={{ width: "auto" }} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Catégorie">
                <option value="">Toutes catégories</option>
                {cats.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="mt">
              {parts.length === 0 ? (
                <Empty icon="Package">Aucun article.</Empty>
              ) : (
                <div className="tbl-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Article</th>
                        <th>Catégorie</th>
                        <th>Fournisseur</th>
                        <th className="r">Achat HT</th>
                        <th className="r">Vente HT</th>
                        <th className="r">Stock</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {parts.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.label}</strong>
                            <small className="mono">
                              {p.ref} · {p.brand}
                              {p.location ? ` · ${p.location}` : ""}
                            </small>
                          </td>
                          <td>{p.category}</td>
                          <td>{p.supplier || "—"}</td>
                          <td className="r mono">{eur(p.buyPrice)}</td>
                          <td className="r mono">{eur(p.sellPrice)}</td>
                          <td className="r">{p.stock <= p.minStock ? <Badge tone={p.stock <= 0 ? "red" : "amber"}>{p.stock}</Badge> : <span className="mono">{p.stock}</span>}</td>
                          <td className="nowrap r">
                            <button className="btn btn-secondary btn-sm" onClick={() => setStockOf(p)}>
                              <Icon name="PackagePlus" size={16} /> Stock
                            </button>{" "}
                            <button className="btn btn-ghost btn-sm" aria-label={`Modifier ${p.label}`} onClick={() => setEditPart(p)}>
                              <Icon name="Pencil" size={16} />
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              aria-label={`Supprimer ${p.label}`}
                              onClick={() => window.confirm(`Supprimer ${p.label} du stock ? (les documents existants ne changent pas)`) && removePart(p.id)}
                            >
                              <Icon name="Trash2" size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {tab === "forfaits" && (
          <div className="cgrid mt">
            {db.forfaits.map((f) => {
              const t = totals(f.lines.map((l) => ({ ...l, id: "x", unitPrice: l.kind === "mo" && !l.unitPrice ? db.settings.billing.laborRate : l.unitPrice })));
              return (
                <section className="card" key={f.id}>
                  <div className="card-h">
                    <h3>{f.label}</h3>
                    <span className="mono" style={{ fontWeight: 800 }}>{eur(t.ttc)} TTC</span>
                  </div>
                  <div className="card-b">
                    <p className="muted" style={{ fontSize: 13 }}>
                      {f.category} · {t.hours} h de main-d&apos;œuvre
                    </p>
                    <ul style={{ margin: "8px 0 12px", paddingLeft: 18, fontSize: 14 }}>
                      {f.lines.map((l, i) => (
                        <li key={i}>
                          {l.label} × {l.qty}
                        </li>
                      ))}
                    </ul>
                    <div className="row">
                      <button className="btn btn-secondary btn-sm" onClick={() => setEditF(f)}>
                        <Icon name="Pencil" size={16} /> Modifier
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => window.confirm(`Supprimer le forfait ${f.label} ?`) && removeForfait(f.id)}>
                        <Icon name="Trash2" size={16} /> Supprimer
                      </button>
                    </div>
                  </div>
                </section>
              );
            })}
            {!db.forfaits.length && <Empty icon="ClipboardList">Aucun forfait. Créez vos prestations courantes (vidange, freins…).</Empty>}
          </div>
        )}

        {tab === "commande" && (
          <div className="stack mt">
            {bySupplier.length === 0 && <Empty icon="CircleCheck">Tous les articles sont au-dessus de leur seuil.</Empty>}
            {bySupplier.map(([sup, list]) => (
              <section className="card" key={sup}>
                <div className="card-h">
                  <h3>{sup}</h3>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(orderText(sup, list));
                        notify("Bon de commande copié : collez-le dans votre e-mail fournisseur", "ok");
                      } catch {
                        notify("Copie impossible sur cet appareil", "bad");
                      }
                    }}
                  >
                    <Icon name="Copy" size={16} /> Copier la commande
                  </button>
                </div>
                <div className="card-b">
                  <table className="tbl">
                    <tbody>
                      {list.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.label}</strong>
                            <small className="mono">{p.ref}</small>
                          </td>
                          <td className="r">
                            stock {p.stock} / seuil {p.minStock}
                          </td>
                          <td className="r">
                            <strong>à commander : {Math.max(1, p.minStock * 2 - p.stock)}</strong>
                          </td>
                          <td className="r">
                            <button className="btn btn-secondary btn-sm" onClick={() => setStockOf(p)}>
                              Réceptionner
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )}

        {tab === "mouvements" && (
          <div className="tbl-wrap mt">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Article</th>
                  <th>Motif</th>
                  <th>Note</th>
                  <th className="r">Quantité</th>
                </tr>
              </thead>
              <tbody>
                {db.moves.slice(0, 300).map((m) => {
                  const p = byId(db.parts, m.partId);
                  return (
                    <tr key={m.id}>
                      <td className="nowrap">{fmtDate(m.date)}</td>
                      <td>{p ? `${p.label} (${p.ref})` : "Article supprimé"}</td>
                      <td>{{ vente: "Vente", reception: "Réception", ajustement: "Inventaire", avoir: "Retour (avoir)" }[m.reason]}</td>
                      <td className="mono">{m.note}</td>
                      <td className="r mono" style={{ color: m.qty < 0 ? "var(--red)" : "var(--green)", fontWeight: 800 }}>
                        {m.qty > 0 ? "+" : ""}
                        {m.qty}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editPart && <PartForm initial={editPart === "new" ? undefined : editPart} onClose={() => setEditPart(null)} />}
      {stockOf && <StockForm part={stockOf} onClose={() => setStockOf(null)} />}
      {editF && <ForfaitForm initial={editF === "new" ? undefined : editF} onClose={() => setEditF(null)} />}
    </>
  );
}

function ForfaitForm({ initial, onClose }: { initial?: Forfait; onClose: () => void }) {
  const { db, saveForfait } = useStore();
  const [f, setF] = useState<Forfait>(initial ?? { id: uid("fft"), label: "", category: "Entretien", lines: [] });
  const [err, setErr] = useState("");
  const setLine = (i: number, patch: Partial<DocLine>) => setF((x) => ({ ...x, lines: x.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  return (
    <Modal
      title={initial ? "Modifier le forfait" : "Nouveau forfait"}
      width={820}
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
              if (!f.label.trim()) return setErr("Nom du forfait obligatoire.");
              if (!f.lines.length) return setErr("Ajoutez au moins une ligne.");
              saveForfait({ ...f, label: f.label.trim() });
              onClose();
            }}
          >
            <Icon name="Check" size={18} /> Enregistrer
          </button>
        </>
      }
    >
      <div className="grid2">
        <Field label="Nom du forfait">
          <input className="input" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />
        </Field>
        <Field label="Catégorie">
          <input className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
        </Field>
      </div>
      <table className="lines">
        <thead>
          <tr>
            <th>Type</th>
            <th>Désignation</th>
            <th className="r">Qté</th>
            <th className="r">P.U. HT</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {f.lines.map((l, i) => (
            <tr key={i}>
              <td style={{ width: 120 }}>
                <select className="select" value={l.kind} aria-label="Type" onChange={(e) => setLine(i, { kind: e.target.value as DocLine["kind"], unit: e.target.value === "mo" ? "h" : "u" })}>
                  {LINE_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                {l.kind === "piece" ? (
                  <select
                    className="select"
                    aria-label="Article"
                    value={l.partId ?? ""}
                    onChange={(e) => {
                      const p = db.parts.find((x) => x.id === e.target.value);
                      if (p) setLine(i, { partId: p.id, ref: p.ref, label: `${p.label}${p.brand ? ` (${p.brand})` : ""}`, unitPrice: p.sellPrice, vat: p.vat, buyPrice: p.buyPrice });
                    }}
                  >
                    <option value="">— Article du stock —</option>
                    {db.parts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.ref} · {p.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input className="input" aria-label="Désignation" value={l.label} onChange={(e) => setLine(i, { label: e.target.value })} />
                )}
              </td>
              <td style={{ width: 90 }}>
                <NumInput className="input" ariaLabel="Quantité" value={l.qty} step={0.1} onChange={(n) => setLine(i, { qty: n })} />
              </td>
              <td style={{ width: 110 }}>
                <NumInput className="input" ariaLabel="Prix" value={l.kind === "mo" && !l.unitPrice ? db.settings.billing.laborRate : l.unitPrice} onChange={(n) => setLine(i, { unitPrice: n })} />
              </td>
              <td style={{ width: 44 }}>
                <button className="btn btn-ghost btn-sm" aria-label="Supprimer" onClick={() => setF((x) => ({ ...x, lines: x.lines.filter((_, j) => j !== i) }))}>
                  <Icon name="Trash2" size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row">
        <button className="btn btn-secondary btn-sm" onClick={() => setF((x) => ({ ...x, lines: [...x.lines, (({ id: _id, ...rest }) => rest)(newLine(db, { kind: "mo", label: "Main-d'œuvre", unitPrice: 0 }))] }))}>
          <Icon name="Wrench" size={16} /> Main-d&apos;œuvre
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => setF((x) => ({ ...x, lines: [...x.lines, (({ id: _id, ...rest }) => rest)(newLine(db, { kind: "piece", label: "", unit: "u" }))] }))}>
          <Icon name="Package" size={16} /> Pièce
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>
        Une main-d&apos;œuvre à 0 € prend automatiquement votre taux horaire ({eur(db.settings.billing.laborRate)} HT/h).
      </p>
    </Modal>
  );
}

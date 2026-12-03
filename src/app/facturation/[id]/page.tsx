"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { Empty, Field, Modal, NumInput } from "@/components/kit";
import { PaymentForm } from "@/components/forms";
import { DocBadge, DocPrint } from "@/components/docs";
import { MessageComposer } from "@/components/MessageComposer";
import { matchText, useStore } from "@/lib/store";
import {
  balance,
  byId,
  creditsFor,
  DOC_LABEL,
  lineFromPart,
  linesFromForfait,
  newLine,
  quoteState,
  verifyChain,
} from "@/lib/engine";
import { LINE_KINDS, PAY_METHODS, type DocLine, type LineKind, type TemplateId } from "@/lib/model";
import { eur, lineHT, totals } from "@/lib/money";
import { fmtDate, today } from "@/lib/dates";

export default function DocPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, saveDraft, issue, removeDraft, decide, toInvoice, toCredit, pay } = useStore();
  const [picker, setPicker] = useState<null | "piece" | "forfait">(null);
  const [paying, setPaying] = useState(false);
  const [msg, setMsg] = useState<null | TemplateId>(null);
  const [preview, setPreview] = useState(false);
  const doc = byId(db.docs, id);

  if (!doc)
    return (
      <>
        <PageHeader title="Document" />
        <div className="pad mt">
          <Empty icon="FileText">
            Document introuvable. <Link href="/facturation">Retour</Link>
          </Empty>
        </div>
      </>
    );

  const draft = doc.status === "brouillon";
  const t = totals(doc.lines);
  const client = byId(db.clients, doc.clientId);
  const cars = db.cars.filter((c) => c.clientId === doc.clientId);
  const due = doc.kind === "facture" ? balance(db, doc) : 0;
  const src = byId(db.docs, doc.sourceId);
  const children = db.docs.filter((d) => d.sourceId === doc.id);
  const credits = doc.kind === "facture" ? creditsFor(db, doc.id) : [];
  const qs = doc.kind === "devis" ? quoteState(doc, today()) : null;

  const setLines = (lines: DocLine[]) => saveDraft(doc.id, { lines });
  const patchLine = (lid: string, patch: Partial<DocLine>) => setLines(doc.lines.map((l) => (l.id === lid ? { ...l, ...patch } : l)));
  const addLines = (ls: DocLine[]) => setLines([...doc.lines, ...ls]);
  const moveLine = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= doc.lines.length) return;
    const ls = [...doc.lines];
    [ls[i], ls[j]] = [ls[j], ls[i]];
    setLines(ls);
  };

  const doIssue = () => {
    const label = doc.kind === "devis" ? "le devis" : doc.kind === "facture" ? "la facture" : "l'avoir";
    if (doc.kind !== "devis" && !window.confirm(`Émettre ${label} ? Elle recevra un numéro définitif et ne pourra plus être modifiée (correction uniquement par avoir).`)) return;
    if (issue(doc.id) && doc.kind === "devis") setMsg("devis");
  };

  return (
    <>
      <PageHeader title={`${DOC_LABEL[doc.kind]} ${doc.number || "(brouillon)"}`} />
      <div className="pad screen-only" style={{ paddingBottom: 40 }}>
        <div className="toolbar">
          <Link href="/facturation" className="btn btn-ghost">
            <Icon name="ArrowLeft" size={18} /> Documents
          </Link>
          <DocBadge db={db} doc={doc} />
          <span className="grow" />
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Icon name="Printer" size={18} /> Imprimer / PDF
          </button>
          {draft && (
            <>
              <button
                className="btn btn-danger"
                onClick={() => {
                  if (window.confirm("Supprimer ce brouillon ?") && removeDraft(doc.id)) router.push("/facturation");
                }}
              >
                <Icon name="Trash2" size={18} /> Supprimer
              </button>
              <button className="btn btn-primary" onClick={doIssue}>
                <Icon name="FileCheck" size={18} /> {doc.kind === "devis" ? "Émettre et envoyer" : "Émettre"}
              </button>
            </>
          )}
          {doc.kind === "devis" && qs === "envoye" && (
            <>
              <button className="btn btn-secondary" onClick={() => setMsg("devis")}>
                <Icon name="Send" size={18} /> Relancer
              </button>
              <button className="btn btn-danger" onClick={() => decide(doc.id, "refuse")}>
                Refusé
              </button>
              <button className="btn btn-secondary" onClick={() => decide(doc.id, "accepte")}>
                <Icon name="Check" size={18} /> Accepté
              </button>
            </>
          )}
          {doc.kind === "devis" && (qs === "envoye" || qs === "accepte" || qs === "expire") && (
            <button
              className="btn btn-primary"
              onClick={() => {
                const nid = toInvoice(doc.id);
                if (nid) router.push(`/facturation/${nid}`);
              }}
            >
              <Icon name="Receipt" size={18} /> Facturer
            </button>
          )}
          {doc.kind === "facture" && !draft && (
            <>
              {due > 0 && (
                <button className="btn btn-secondary" onClick={() => setMsg("impaye")}>
                  <Icon name="Send" size={18} /> Relancer
                </button>
              )}
              {due > 0 && (
                <button
                  className="btn btn-danger"
                  onClick={() => {
                    if (!window.confirm("Créer un avoir sur cette facture ? Vous pourrez ajuster ses lignes avant de l'émettre.")) return;
                    const nid = toCredit(doc.id);
                    if (nid) router.push(`/facturation/${nid}`);
                  }}
                >
                  <Icon name="Undo2" size={18} /> Avoir
                </button>
              )}
              {due > 0 && (
                <button className="btn btn-primary" onClick={() => setPaying(true)}>
                  <Icon name="CircleDollarSign" size={18} /> Encaisser
                </button>
              )}
            </>
          )}
        </div>

        {(src || children.length > 0 || credits.length > 0) && (
          <div className="notice mt">
            <Icon name="Info" size={18} />
            <div>
              {src && (
                <>
                  {doc.kind === "avoir" ? "Avoir sur la facture " : "Établi d'après le devis "}
                  <Link href={`/facturation/${src.id}`}>{src.number}</Link>.{" "}
                </>
              )}
              {children.map((c) => (
                <span key={c.id}>
                  {DOC_LABEL[c.kind]} liée : <Link href={`/facturation/${c.id}`}>{c.number || "brouillon"}</Link>.{" "}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="doc-layout">
          <div className="stack">
            <section className="card">
              <div className="card-b">
                <div className="grid4">
                  <Field label="Client" className="span2">
                    {draft ? (
                      <select
                        className="select"
                        value={doc.clientId}
                        onChange={(e) => {
                          const car = db.cars.find((c) => c.clientId === e.target.value);
                          saveDraft(doc.id, { clientId: e.target.value, carId: car?.id, km: car?.km });
                        }}
                      >
                        {db.clients
                          .slice()
                          .sort((a, b) => a.name.localeCompare(b.name, "fr"))
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    ) : (
                      <Link className="input" style={{ display: "flex", alignItems: "center" }} href={`/clients/${doc.clientId}`}>
                        {doc.snapshot?.client.name ?? client?.name}
                      </Link>
                    )}
                  </Field>
                  <Field label="Véhicule" className="span2">
                    {draft ? (
                      <select
                        className="select"
                        value={doc.carId ?? ""}
                        onChange={(e) => {
                          const car = cars.find((c) => c.id === e.target.value);
                          saveDraft(doc.id, { carId: car?.id, km: car?.km });
                        }}
                      >
                        <option value="">Sans véhicule</option>
                        {cars.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.brand} {c.model} · {c.plate}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input className="input" readOnly value={doc.snapshot?.car ? `${doc.snapshot.car.brand} ${doc.snapshot.car.model} · ${doc.snapshot.car.plate}` : "—"} />
                    )}
                  </Field>
                  <Field label="Date">
                    <input className="input" readOnly value={fmtDate(doc.date)} title={draft ? "La date est fixée au jour de l'émission" : ""} />
                  </Field>
                  <Field label="Kilométrage">
                    {draft ? <NumInput value={doc.km ?? 0} step={1} min={0} onChange={(n) => saveDraft(doc.id, { km: Math.round(n) })} /> : <input className="input" readOnly value={doc.km ? `${doc.km.toLocaleString("fr-FR")} km` : "—"} />}
                  </Field>
                  {doc.kind === "devis" && !draft && (
                    <Field label="Valable jusqu'au">
                      <input className="input" readOnly value={fmtDate(doc.validUntil)} />
                    </Field>
                  )}
                  {doc.kind === "facture" && !draft && (
                    <Field label="Échéance">
                      <input className="input" readOnly value={fmtDate(doc.dueDate)} />
                    </Field>
                  )}
                </div>
              </div>
            </section>

            <section className="card">
              <div className="card-h">
                <h3>Lignes</h3>
                {draft && (
                  <div className="row">
                    <button className="btn btn-secondary btn-sm" onClick={() => addLines([newLine(db, { kind: "mo", label: "Main-d'œuvre" })])}>
                      <Icon name="Wrench" size={16} /> Main-d&apos;œuvre
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => setPicker("piece")}>
                      <Icon name="Package" size={16} /> Pièce du stock
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => setPicker("forfait")}>
                      <Icon name="ClipboardList" size={16} /> Forfait
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => addLines([newLine(db, { kind: "divers", unitPrice: 0 })])}>
                      <Icon name="Plus" size={16} /> Ligne libre
                    </button>
                  </div>
                )}
              </div>
              <div className="card-b" style={{ overflowX: "auto" }}>
                {doc.lines.length === 0 ? (
                  <p className="muted">Ajoutez des lignes : main-d&apos;œuvre, pièces du stock ou forfaits.</p>
                ) : (
                  <table className="lines">
                    <thead>
                      <tr>
                        <th style={{ width: 110 }}>Type</th>
                        <th style={{ width: 110 }}>Réf.</th>
                        <th>Désignation</th>
                        <th className="r" style={{ width: 80 }}>Qté</th>
                        <th className="r" style={{ width: 100 }}>P.U. HT</th>
                        <th className="r" style={{ width: 70 }}>Rem. %</th>
                        <th className="r" style={{ width: 70 }}>TVA %</th>
                        <th className="r" style={{ width: 100 }}>Total HT</th>
                        {draft && <th style={{ width: 92 }} />}
                      </tr>
                    </thead>
                    <tbody>
                      {doc.lines.map((l, i) =>
                        draft ? (
                          <tr key={l.id}>
                            <td>
                              <select
                                className="select"
                                value={l.kind}
                                aria-label="Type de ligne"
                                onChange={(e) => {
                                  const k = e.target.value as LineKind;
                                  patchLine(l.id, { kind: k, unit: LINE_KINDS.find((x) => x.id === k)?.unit ?? "u" });
                                }}
                              >
                                {LINE_KINDS.map((k) => (
                                  <option key={k.id} value={k.id}>
                                    {k.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <input className="input" value={l.ref} aria-label="Référence" onChange={(e) => patchLine(l.id, { ref: e.target.value })} />
                            </td>
                            <td>
                              <input className="input" value={l.label} aria-label="Désignation" onChange={(e) => patchLine(l.id, { label: e.target.value })} />
                              {l.partId && (() => {
                                const p = byId(db.parts, l.partId);
                                return p && p.stock < l.qty ? <small style={{ color: "var(--red)", fontWeight: 700 }}>Stock insuffisant ({p.stock})</small> : null;
                              })()}
                            </td>
                            <td>
                              <NumInput className="input" ariaLabel="Quantité" value={l.qty} step={l.kind === "mo" ? 0.1 : 1} onChange={(n) => patchLine(l.id, { qty: n })} />
                            </td>
                            <td>
                              <NumInput className="input" ariaLabel="Prix unitaire HT" value={l.unitPrice} onChange={(n) => patchLine(l.id, { unitPrice: n })} />
                            </td>
                            <td>
                              <NumInput className="input" ariaLabel="Remise" value={l.discount} min={0} step={1} onChange={(n) => patchLine(l.id, { discount: Math.min(100, Math.max(0, n)) })} />
                            </td>
                            <td>
                              <NumInput className="input" ariaLabel="TVA" value={l.vat} min={0} step={0.1} onChange={(n) => patchLine(l.id, { vat: n })} />
                            </td>
                            <td className="r mono" style={{ paddingTop: 14 }}>
                              {eur(lineHT(l))}
                            </td>
                            <td className="nowrap">
                              <button className="btn btn-ghost btn-sm" aria-label="Monter" onClick={() => moveLine(i, -1)} disabled={i === 0} style={{ padding: "0 6px" }}>
                                ↑
                              </button>
                              <button className="btn btn-ghost btn-sm" aria-label="Supprimer la ligne" onClick={() => setLines(doc.lines.filter((x) => x.id !== l.id))} style={{ padding: "0 6px" }}>
                                <Icon name="Trash2" size={16} />
                              </button>
                            </td>
                          </tr>
                        ) : (
                          <tr key={l.id}>
                            <td className="kind">{LINE_KINDS.find((k) => k.id === l.kind)?.label}</td>
                            <td className="mono">{l.ref}</td>
                            <td>{l.label}</td>
                            <td className="r mono">
                              {l.qty} {l.unit}
                            </td>
                            <td className="r mono">{eur(l.unitPrice)}</td>
                            <td className="r mono">{l.discount || ""}</td>
                            <td className="r mono">{l.vat}</td>
                            <td className="r mono">{eur(lineHT(l))}</td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </section>

            <section className="card">
              <div className="card-b grid2">
                <Field label="Note imprimée sur le document">
                  <textarea className="input textarea" readOnly={!draft} value={doc.note} onChange={(e) => saveDraft(doc.id, { note: e.target.value })} placeholder="Ex. : Travaux réalisés suite au diagnostic du 12/11." />
                </Field>
                <Field label="Note interne (non imprimée)">
                  <textarea className="input textarea" readOnly={!draft} value={doc.internal} onChange={(e) => saveDraft(doc.id, { internal: e.target.value })} />
                </Field>
              </div>
            </section>

            <section className="card">
              <div className="card-h">
                <h3>Aperçu</h3>
                <button className="btn btn-ghost btn-sm" onClick={() => setPreview((p) => !p)}>
                  {preview ? "Masquer" : "Afficher"}
                </button>
              </div>
              {preview && (
                <div className="card-b">
                  <div className="preview-wrap">
                    <DocPrint doc={doc} />
                  </div>
                </div>
              )}
            </section>
          </div>

          <aside className="doc-side">
            <section className="card">
              <div className="card-b">
                <dl className="tot">
                  <dt>Main-d&apos;œuvre ({t.hours} h)</dt>
                  <dd>{eur(t.labor)}</dd>
                  <dt>Pièces</dt>
                  <dd>{eur(t.parts)}</dd>
                  {t.other > 0 && (
                    <>
                      <dt>Forfaits et divers</dt>
                      <dd>{eur(t.other)}</dd>
                    </>
                  )}
                  <dt>
                    <strong>Total HT</strong>
                  </dt>
                  <dd>{eur(t.ht)}</dd>
                  {t.vatRows.map((v) => (
                    <FragmentRow key={v.rate} label={`TVA ${v.rate} %`} value={eur(v.vat)} />
                  ))}
                  <dt className="big">Total TTC</dt>
                  <dd className="big">{eur(t.ttc)}</dd>
                </dl>
                {t.parts > 0 && (
                  <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
                    Marge sur pièces : {eur(t.partsMargin)} ({t.parts ? Math.round((t.partsMargin / t.parts) * 100) : 0} %)
                  </p>
                )}
              </div>
            </section>

            {doc.kind === "facture" && !draft && (
              <section className="card">
                <div className="card-h">
                  <h3>Encaissements</h3>
                </div>
                <div className="card-b">
                  {doc.payments.length === 0 && credits.length === 0 ? (
                    <p className="muted">Aucun règlement enregistré.</p>
                  ) : (
                    <dl className="tot">
                      {doc.payments.map((p) => (
                        <FragmentRow key={p.id} label={`${fmtDate(p.date)} · ${PAY_METHODS.find((m) => m.id === p.method)?.label}${p.note ? ` (${p.note})` : ""}`} value={eur(p.amount)} />
                      ))}
                      {credits.map((a) => (
                        <FragmentRow key={a.id} label={`Avoir ${a.number}`} value={eur(totals(a.lines).ttc)} />
                      ))}
                    </dl>
                  )}
                  <p style={{ marginTop: 10, fontWeight: 800 }}>
                    Reste à payer : <span className="mono">{eur(Math.max(0, due))}</span>
                  </p>
                </div>
              </section>
            )}

            {!draft && doc.hash && (
              <section className="card">
                <div className="card-b" style={{ fontSize: 12 }}>
                  <p className="h-sec" style={{ fontSize: 13 }}>
                    <Icon name="Lock" size={15} /> Document scellé
                  </p>
                  <p className="muted">
                    Émis le {new Date(doc.issuedAt ?? "").toLocaleString("fr-FR")}. Empreinte : <span className="mono">{doc.hash.slice(0, 16)}…</span>
                  </p>
                  <p className="muted" style={{ marginTop: 4 }}>Chaîne d&apos;intégrité : {verifyChain(db).ok ? "intacte ✓" : "anomalie détectée"}</p>
                </div>
              </section>
            )}
          </aside>
        </div>
      </div>

      <div className="print-only">
        <DocPrint doc={doc} />
      </div>

      {picker === "piece" && <PartPicker onClose={() => setPicker(null)} onPick={(ls) => addLines(ls)} />}
      {picker === "forfait" && <ForfaitPicker onClose={() => setPicker(null)} onPick={(ls) => addLines(ls)} />}
      {paying && <PaymentForm due={due} onClose={() => setPaying(false)} onPay={(p) => pay(doc.id, p)} />}
      {msg && client && <MessageComposer clientId={client.id} carId={doc.carId} docId={doc.id} template={msg} onClose={() => setMsg(null)} />}
    </>
  );
}

function FragmentRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function PartPicker({ onClose, onPick }: { onClose: () => void; onPick: (l: DocLine[]) => void }) {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const list = useMemo(() => db.parts.filter((p) => matchText(`${p.ref} ${p.label} ${p.brand} ${p.category}`, q)).slice(0, 60), [db.parts, q]);
  return (
    <Modal title="Ajouter une pièce du stock" onClose={onClose}>
      <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Référence, désignation, catégorie…" aria-label="Rechercher une pièce" />
      <div className="picker">
        {list.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              onPick([lineFromPart(db, p, 1)]);
              onClose();
            }}
          >
            <span>
              <strong>{p.label}</strong>
              <small>
                {p.ref} · {p.brand} · stock {p.stock}
              </small>
            </span>
            <span className="mono">{eur(p.sellPrice)} HT</span>
          </button>
        ))}
        {!list.length && <p className="muted">Aucun article. Ajoutez-le dans Stock & forfaits.</p>}
      </div>
    </Modal>
  );
}

function ForfaitPicker({ onClose, onPick }: { onClose: () => void; onPick: (l: DocLine[]) => void }) {
  const { db } = useStore();
  return (
    <Modal title="Ajouter un forfait" onClose={onClose}>
      <div className="picker">
        {db.forfaits.map((f) => {
          const ls = linesFromForfait(db, f);
          return (
            <button
              key={f.id}
              onClick={() => {
                onPick(ls);
                onClose();
              }}
            >
              <span>
                <strong>{f.label}</strong>
                <small>
                  {f.category} · {ls.map((l) => l.label).join(", ")}
                </small>
              </span>
              <span className="mono">{eur(totals(ls).ttc)} TTC</span>
            </button>
          );
        })}
        {!db.forfaits.length && <p className="muted">Aucun forfait. Créez-en dans Stock & forfaits.</p>}
      </div>
    </Modal>
  );
}

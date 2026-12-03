"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, Empty } from "./kit";
import { useStore } from "@/lib/store";
import { balance, byId, docState, DOC_LABEL, STATE_LABEL } from "@/lib/engine";
import type { Db, Doc } from "@/lib/model";
import { PAY_METHODS } from "@/lib/model";
import { eur, lineHT, num, totals } from "@/lib/money";
import { fmtDate, today } from "@/lib/dates";
import { PRODUCT } from "@/lib/settings";

export function DocBadge({ db, doc }: { db: Db; doc: Doc }) {
  const st = docState(db, doc, today());
  const s = STATE_LABEL[st];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function DocsTable({ docs, showClient = true, empty = "Aucun document." }: { docs: Doc[]; showClient?: boolean; empty?: string }) {
  const { db } = useStore();
  const router = useRouter();
  if (!docs.length) return <Empty icon="FileText">{empty}</Empty>;
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Document</th>
            <th>Date</th>
            {showClient && <th>Client</th>}
            <th>Véhicule</th>
            <th>Statut</th>
            <th className="r">Total TTC</th>
            <th className="r">Reste dû</th>
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => {
            const t = totals(d.lines);
            const cli = byId(db.clients, d.clientId);
            const car = byId(db.cars, d.carId);
            const due = d.kind === "facture" ? balance(db, d) : 0;
            return (
              <tr key={d.id} className="click" onClick={() => router.push(`/facturation/${d.id}`)}>
                <td className="nowrap">
                  <Link href={`/facturation/${d.id}`} onClick={(e) => e.stopPropagation()}>
                    <strong>{DOC_LABEL[d.kind]}</strong>
                  </Link>
                  <small className="mono">{d.number || "Brouillon"}</small>
                </td>
                <td className="nowrap">{fmtDate(d.date)}</td>
                {showClient && <td>{cli?.name ?? d.snapshot?.client.name ?? "—"}</td>}
                <td className="nowrap">{car ? `${car.brand} ${car.model}` : "—"}<small className="mono">{car?.plate}</small></td>
                <td>
                  <DocBadge db={db} doc={d} />
                </td>
                <td className="r mono">{d.kind === "avoir" ? "−" : ""}{eur(t.ttc)}</td>
                <td className="r mono">{due > 0 ? eur(due) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Rendu A4 imprimable (et enregistrable en PDF par le navigateur). */
export function DocPrint({ doc }: { doc: Doc }) {
  const { db, settings } = useStore();
  const b = settings.brand;
  const L = settings.legal;
  const cli = doc.snapshot?.client ?? byId(db.clients, doc.clientId);
  const carLive = byId(db.cars, doc.carId);
  const car = doc.snapshot?.car ?? carLive;
  const t = totals(doc.lines);
  const title = doc.kind === "devis" ? "Devis" : doc.kind === "facture" ? "Facture" : "Avoir";
  const src = byId(db.docs, doc.sourceId);
  const due = doc.kind === "facture" ? balance(db, doc) : 0;
  const draft = doc.status === "brouillon";

  return (
    <article className="pdoc" aria-label={`${title} ${doc.number}`}>
      <div className="ph">
        <div>
          <div className="plogo">
            {b.logo ? (
              <img src={b.logo} alt={b.name} />
            ) : (
              <span className="pmono" style={{ background: b.primary, color: "#fff" }}>
                {b.initials}
              </span>
            )}
          </div>
          <div className="pgarage">
            <b>{b.name}</b>
            <br />
            {L.company && L.company !== b.name && (
              <>
                {L.company}
                {L.form ? ` · ${L.form}` : ""}
                {L.capital ? ` au capital de ${L.capital}` : ""}
                <br />
              </>
            )}
            {L.address}
            <br />
            {L.zip} {L.city}
            <br />
            {[L.phone, L.email].filter(Boolean).join(" · ")}
            {L.website && (
              <>
                <br />
                {L.website}
              </>
            )}
          </div>
        </div>
        <div className="ptitle">
          <h1 style={{ color: b.primary }}>{draft ? `${title} (brouillon)` : title}</h1>
          <p>
            <b>N° {doc.number || "— non émis —"}</b>
          </p>
          <p>Date : {fmtDate(doc.date)}</p>
          {doc.kind === "devis" && doc.validUntil && <p>Valable jusqu&apos;au {fmtDate(doc.validUntil)}</p>}
          {doc.kind === "facture" && doc.dueDate && <p>Échéance : {doc.dueDate === doc.date ? "à réception" : fmtDate(doc.dueDate)}</p>}
          {src && <p>{doc.kind === "avoir" ? "Sur facture" : "Selon devis"} n° {src.number}</p>}
        </div>
      </div>

      <div className="pboxes">
        <div className="pbox">
          <h4>Client</h4>
          <b>{cli?.name}</b>
          <br />
          {cli?.address}
          {cli?.address && <br />}
          {cli?.zip} {cli?.city}
          {cli?.siret && (
            <>
              <br />
              SIRET : {cli.siret}
            </>
          )}
          {cli?.vatNumber && (
            <>
              <br />
              TVA : {cli.vatNumber}
            </>
          )}
        </div>
        <div className="pbox">
          <h4>Véhicule</h4>
          {car ? (
            <>
              <b>
                {car.brand} {car.model}
              </b>{" "}
              {car.version}
              <br />
              Immatriculation : <b>{car.plate || "—"}</b>
              {car.vin && (
                <>
                  <br />
                  VIN : {car.vin}
                </>
              )}
              {car.firstReg && (
                <>
                  <br />
                  1re mise en circulation : {fmtDate(car.firstReg)}
                </>
              )}
              {(doc.snapshot?.km ?? doc.km) ? (
                <>
                  <br />
                  Kilométrage : {num(doc.snapshot?.km ?? doc.km ?? 0, 0)} km
                </>
              ) : null}
            </>
          ) : (
            "—"
          )}
        </div>
      </div>

      <table>
        <thead>
          <tr style={{ background: b.primary }}>
            <th>Réf.</th>
            <th>Désignation</th>
            <th className="r">Qté</th>
            <th className="r">P.U. HT</th>
            <th className="r">Rem.</th>
            <th className="r">TVA</th>
            <th className="r">Total HT</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l) => (
            <tr key={l.id}>
              <td>{l.ref}</td>
              <td>
                {l.label}
                {l.kind === "mo" && <span style={{ color: "#5f6b7a" }}> · main-d&apos;œuvre</span>}
              </td>
              <td className="r">
                {num(l.qty)} {l.unit}
              </td>
              <td className="r">{eur(l.unitPrice)}</td>
              <td className="r">{l.discount ? `${num(l.discount)} %` : ""}</td>
              <td className="r">{num(l.vat)} %</td>
              <td className="r">{eur(lineHT(l))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="psum">
        <table>
          <tbody>
            <tr>
              <td>Main-d&apos;œuvre HT</td>
              <td className="r">{eur(t.labor)}</td>
            </tr>
            <tr>
              <td>Pièces et fournitures HT</td>
              <td className="r">{eur(t.parts + t.other)}</td>
            </tr>
            <tr>
              <td>
                <b>Total HT</b>
              </td>
              <td className="r">
                <b>{eur(t.ht)}</b>
              </td>
            </tr>
            {t.vatRows.map((v) => (
              <tr key={v.rate}>
                <td>
                  TVA {num(v.rate)} % sur {eur(v.base)}
                </td>
                <td className="r">{eur(v.vat)}</td>
              </tr>
            ))}
            <tr className="gt">
              <td>{doc.kind === "avoir" ? "Total avoir TTC" : "Total TTC"}</td>
              <td className="r">{eur(t.ttc)}</td>
            </tr>
            {doc.kind === "facture" && doc.payments.length > 0 && (
              <>
                {doc.payments.map((p) => (
                  <tr key={p.id}>
                    <td>
                      Réglé le {fmtDate(p.date)} ({PAY_METHODS.find((m) => m.id === p.method)?.label.toLowerCase()})
                    </td>
                    <td className="r">−{eur(p.amount)}</td>
                  </tr>
                ))}
                <tr>
                  <td>
                    <b>Reste à payer</b>
                  </td>
                  <td className="r">
                    <b>{eur(Math.max(0, due))}</b>
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>

      {doc.note && <div className="pnote">{doc.note}</div>}

      {doc.kind === "devis" && (
        <div className="psign">
          <div>Bon pour accord — date et signature du client, précédées de la mention « devis reçu avant l&apos;exécution des travaux »</div>
          <div>Cachet du garage</div>
        </div>
      )}

      <div className="pfoot">
        {doc.kind === "facture" && (
          <>
            {L.iban && (
              <>
                Règlement par virement : IBAN {L.iban}
                {L.bic ? ` · BIC ${L.bic}` : ""}
                <br />
              </>
            )}
            {settings.billing.latePenalty}
            <br />
          </>
        )}
        {settings.billing.conditions}
        <br />
        {[L.company || b.name, L.form, L.capital && `capital ${L.capital}`, L.siret && `SIRET ${L.siret}`, L.rcs, L.vat && `TVA ${L.vat}`, L.ape && `APE ${L.ape}`, L.insurance && `Assurance : ${L.insurance}`]
          .filter(Boolean)
          .join(" · ")}
        {settings.billing.footer && (
          <>
            <br />
            {settings.billing.footer}
          </>
        )}
      </div>
      {b.poweredBy && <div className="pwm">Document édité avec {PRODUCT.name}</div>}
    </article>
  );
}

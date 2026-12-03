"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { Badge, Empty } from "@/components/kit";
import { CarForm } from "@/components/forms";
import { DocsTable } from "@/components/docs";
import { VehicleImage } from "@/components/CarImage";
import { MessageComposer } from "@/components/MessageComposer";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { byId } from "@/lib/engine";
import { carHistory } from "@/lib/stats";
import { eur, num, totals } from "@/lib/money";
import { fmtDate } from "@/lib/dates";
import { FUELS } from "@/lib/model";
import { useConnectors } from "@/lib/usePlate";
import { dueBadge } from "@/components/DueBadge";
import { STAGE } from "@/lib/stages";

export default function CarPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, settings, newDoc, removeCar } = useStore();
  const { openVehicle, openWizard } = useUi();
  const [edit, setEdit] = useState(false);
  const [msg, setMsg] = useState<null | "rappel_ct" | "rappel_entretien">(null);
  const conn = useConnectors();
  const c = byId(db.cars, id);

  if (!c)
    return (
      <>
        <PageHeader title="Fiche véhicule" />
        <div className="pad mt">
          <Empty icon="Car">
            Véhicule introuvable. <Link href="/parc">Retour à la liste</Link>
          </Empty>
        </div>
      </>
    );

  const owner = byId(db.clients, c.clientId);
  const history = carHistory(db, c.id);
  const allDocs = db.docs.filter((d) => d.carId === c.id).sort((a, b) => b.date.localeCompare(a.date));
  const ors = db.vehicles.filter((v) => v.carId === c.id && v.stage !== "cloture");
  const spent = history.reduce((s, d) => s + totals(d.lines).ttc, 0);
  const reportUrl = conn?.history.urlTemplate
    ? conn.history.urlTemplate.replace("{vin}", encodeURIComponent(c.vin)).replace("{plate}", encodeURIComponent(c.plate.replace(/-/g, "")))
    : "";

  const quote = () => {
    const docId = newDoc({ kind: "devis", clientId: c.clientId, carId: c.id, km: c.km });
    if (docId) router.push(`/facturation/${docId}`);
  };

  return (
    <>
      <PageHeader title={`${c.brand} ${c.model}`} />
      <div className="pad" style={{ paddingBottom: 40 }}>
        <div className="toolbar">
          <Link href="/parc" className="btn btn-ghost">
            <Icon name="ArrowLeft" size={18} /> Fiches véhicules
          </Link>
          <span className="grow" />
          <button className="btn btn-secondary" onClick={() => setEdit(true)}>
            <Icon name="Pencil" size={18} /> Modifier
          </button>
          <button className="btn btn-secondary" onClick={() => openWizard(c.id)}>
            <Icon name="Wrench" size={18} /> Entrée atelier
          </button>
          <button className="btn btn-primary" onClick={quote}>
            <Icon name="FilePlus" size={18} /> Nouveau devis
          </button>
        </div>

        <div className="lower" style={{ gridTemplateColumns: "minmax(0,1.1fr) minmax(0,1fr)" }}>
          <section className="card">
            <div className="card-b" style={{ display: "grid", gridTemplateColumns: "minmax(0, 220px) 1fr", gap: 20, alignItems: "center" }}>
              <div style={{ background: "var(--studio)", borderRadius: 16, padding: 10 }}>
                <VehicleImage v={c} />
              </div>
              <div>
                <div className="mono" style={{ fontSize: 22, fontWeight: 800 }}>{c.plate || "Sans plaque"}</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>{c.version || "Version non renseignée"}</div>
                <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                  Propriétaire : {owner ? <Link href={`/clients/${owner.id}`}>{owner.name}</Link> : "—"}
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <Badge tone="blue">{c.km.toLocaleString("fr-FR")} km</Badge>
                  {c.fuel && <Badge>{FUELS.find((x) => x.id === c.fuel)?.label}</Badge>}
                  {c.year && <Badge>{c.year}</Badge>}
                </div>
              </div>
            </div>
            <div className="card-b" style={{ paddingTop: 0 }}>
              <dl className="kv">
                <dt>VIN</dt>
                <dd className="mono">{c.vin || "—"}</dd>
                <dt>1re mise en circulation</dt>
                <dd>{fmtDate(c.firstReg)}</dd>
                <dt>Motorisation</dt>
                <dd>{[c.engine, c.hp && `${c.hp} ch`, c.fiscalHp && `${c.fiscalHp} CV`].filter(Boolean).join(" · ") || "—"}</dd>
                <dt>Boîte</dt>
                <dd>{c.gearbox || "—"}</dd>
                <dt>Pneus</dt>
                <dd>{c.tyres || "—"}</dd>
                <dt>Couleur</dt>
                <dd>{c.colorName || "—"}</dd>
                <dt>Kilométrage relevé le</dt>
                <dd>{fmtDate(c.kmDate)}</dd>
                <dt>Source des données</dt>
                <dd>{c.source}</dd>
              </dl>
              {c.notes && <p className="notice mt">{c.notes}</p>}
            </div>
          </section>

          <div className="stack">
            <section className="card">
              <div className="card-h">
                <h3>Échéances</h3>
              </div>
              <div className="card-b">
                <dl className="kv">
                  <dt>Contrôle technique</dt>
                  <dd>{dueBadge(c.ctDue, settings.reminders.ctDays) ?? "Non renseigné"}</dd>
                  <dt>Révision</dt>
                  <dd>
                    {dueBadge(c.serviceDue, settings.reminders.serviceDays) ?? "—"}
                    {c.serviceKm ? ` · à ${c.serviceKm.toLocaleString("fr-FR")} km (reste ${Math.max(0, c.serviceKm - c.km).toLocaleString("fr-FR")} km)` : ""}
                  </dd>
                </dl>
                <div className="row mt">
                  <button className="btn btn-secondary btn-sm" onClick={() => setMsg("rappel_ct")} disabled={!c.ctDue}>
                    <Icon name="Bell" size={16} /> Rappel CT
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => setMsg("rappel_entretien")}>
                    <Icon name="Bell" size={16} /> Rappel révision
                  </button>
                </div>
              </div>
            </section>

            <section className="card">
              <div className="card-h">
                <h3>Historique et vérifications</h3>
              </div>
              <div className="card-b stack" style={{ gap: 10 }}>
                <div className="row between">
                  <span>
                    <strong>HistoVec</strong>
                    <br />
                    <small className="muted">Rapport officiel gratuit (titulaire de la carte grise)</small>
                  </span>
                  {c.histovecUrl ? (
                    <a className="btn btn-secondary btn-sm" href={c.histovecUrl} target="_blank" rel="noreferrer">
                      <Icon name="ExternalLink" size={16} /> Ouvrir
                    </a>
                  ) : (
                    <a className="btn btn-ghost btn-sm" href="https://histovec.interieur.gouv.fr/histovec/accueil" target="_blank" rel="noreferrer">
                      Site HistoVec
                    </a>
                  )}
                </div>
                <div className="row between">
                  <span>
                    <strong>Rapport d&apos;historique ({conn?.history.name ?? "carVertical"})</strong>
                    <br />
                    <small className="muted">Kilométrage, dommages, vol, importation</small>
                  </span>
                  {c.historyReportUrl ? (
                    <a className="btn btn-secondary btn-sm" href={c.historyReportUrl} target="_blank" rel="noreferrer">
                      <Icon name="ExternalLink" size={16} /> Voir le rapport
                    </a>
                  ) : reportUrl ? (
                    <a className="btn btn-secondary btn-sm" href={reportUrl} target="_blank" rel="noreferrer">
                      <Icon name="ScanSearch" size={16} /> Commander
                    </a>
                  ) : (
                    <button className="btn btn-ghost btn-sm" onClick={() => setEdit(true)}>
                      Ajouter le lien
                    </button>
                  )}
                </div>
                <div className="row between">
                  <span>
                    <strong>Entretien chez nous</strong>
                    <br />
                    <small className="muted">
                      {history.length} facture(s) · {eur(spent, 0)} TTC
                    </small>
                  </span>
                </div>
              </div>
            </section>

            {ors.length > 0 && (
              <section className="card">
                <div className="card-h">
                  <h3>À l&apos;atelier</h3>
                </div>
                <div className="card-b">
                  {ors.map((v) => (
                    <button key={v.id} className="linkish" onClick={() => openVehicle(v.id)}>
                      {v.id} · {STAGE[v.stage].label} · {v.request}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        <h3 className="h-sec mt2">
          <Icon name="History" size={18} /> Carnet d&apos;entretien
        </h3>
        {history.length === 0 ? (
          <p className="muted">Aucune intervention facturée pour ce véhicule.</p>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="r">Km</th>
                  <th>Travaux</th>
                  <th>Facture</th>
                  <th className="r">TTC</th>
                </tr>
              </thead>
              <tbody>
                {history.map((d) => (
                  <tr key={d.id} className="click" onClick={() => router.push(`/facturation/${d.id}`)}>
                    <td className="nowrap">{fmtDate(d.date)}</td>
                    <td className="r mono nowrap">{d.km ? num(d.km, 0) : "—"}</td>
                    <td>
                      {d.lines
                        .filter((l) => l.kind !== "piece")
                        .map((l) => l.label)
                        .join(" · ") || d.lines.map((l) => l.label).join(" · ")}
                    </td>
                    <td className="mono nowrap">{d.number}</td>
                    <td className="r mono">{eur(totals(d.lines).ttc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3 className="h-sec mt2">
          <Icon name="FileText" size={18} /> Tous les documents
        </h3>
        <DocsTable docs={allDocs} empty="Aucun document pour ce véhicule." />

        <div className="row mt2">
          <button
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm(`Supprimer la fiche ${c.brand} ${c.model} ${c.plate} ?`) && removeCar(c.id)) router.push("/parc");
            }}
          >
            <Icon name="Trash2" size={18} /> Supprimer la fiche
          </button>
        </div>
      </div>
      {edit && <CarForm initial={c} onClose={() => setEdit(false)} />}
      {msg && owner && <MessageComposer clientId={owner.id} carId={c.id} template={msg} onClose={() => setMsg(null)} />}
    </>
  );
}

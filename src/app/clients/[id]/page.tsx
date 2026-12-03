"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { Badge, Empty, Kpi } from "@/components/kit";
import { CarForm, ClientForm } from "@/components/forms";
import { DocsTable } from "@/components/docs";
import { VehicleImage } from "@/components/CarImage";
import { MessageComposer } from "@/components/MessageComposer";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { byId, canDeleteClient } from "@/lib/engine";
import { clientStats } from "@/lib/stats";
import { eur } from "@/lib/money";
import { fmtDate } from "@/lib/dates";
import { STAGE } from "@/lib/stages";

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, newDoc, removeClient } = useStore();
  const { openVehicle } = useUi();
  const [edit, setEdit] = useState(false);
  const [addCar, setAddCar] = useState(false);
  const [msg, setMsg] = useState(false);
  const c = byId(db.clients, id);

  if (!c)
    return (
      <>
        <PageHeader title="Client" />
        <div className="pad mt">
          <Empty icon="UserRound">
            Client introuvable. <Link href="/clients">Retour à la liste</Link>
          </Empty>
        </div>
      </>
    );

  const s = clientStats(db, c.id);
  const cars = db.cars.filter((x) => x.clientId === c.id);
  const docs = db.docs.filter((d) => d.clientId === c.id).sort((a, b) => b.date.localeCompare(a.date));
  const ors = db.vehicles.filter((v) => v.clientId === c.id && v.stage !== "cloture");
  const messages = db.messages.filter((m) => m.clientId === c.id);

  const quote = () => {
    const docId = newDoc({ kind: "devis", clientId: c.id, carId: cars[0]?.id, km: cars[0]?.km });
    if (docId) router.push(`/facturation/${docId}`);
  };

  return (
    <>
      <PageHeader title={c.name} />
      <div className="pad" style={{ paddingBottom: 40 }}>
        <div className="toolbar">
          <Link href="/clients" className="btn btn-ghost">
            <Icon name="ArrowLeft" size={18} /> Clients
          </Link>
          <span className="grow" />
          {c.phone && (
            <a className="btn btn-secondary" href={`tel:${c.phone.replace(/\s/g, "")}`}>
              <Icon name="Phone" size={18} /> Appeler
            </a>
          )}
          <button className="btn btn-secondary" onClick={() => setMsg(true)}>
            <Icon name="Send" size={18} /> Message
          </button>
          <button className="btn btn-secondary" onClick={() => setEdit(true)}>
            <Icon name="Pencil" size={18} /> Modifier
          </button>
          <button className="btn btn-primary" onClick={quote}>
            <Icon name="FilePlus" size={18} /> Nouveau devis
          </button>
        </div>

        <div className="kpis">
          <Kpi label="Chiffre d'affaires HT" value={eur(s.revenue, 0)} icon="ChartLine" sub={`${s.count} facture(s)`} />
          <Kpi label="Reste dû" value={eur(s.due)} icon="CircleDollarSign" tone={s.due > 0 ? "warn" : undefined} />
          <Kpi label="Dernier passage" value={s.last ? fmtDate(s.last) : "—"} icon="Calendar" />
          <Kpi label="Véhicules" value={cars.length} icon="Car" />
        </div>

        <div className="lower" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
          <section className="card">
            <div className="card-h">
              <h3>Coordonnées</h3>
              <Badge tone={c.kind === "professionnel" ? "purple" : "gray"}>{c.kind === "professionnel" ? "Professionnel" : "Particulier"}</Badge>
            </div>
            <div className="card-b">
              <dl className="kv">
                <dt>Téléphone</dt>
                <dd>{c.phone || "—"}</dd>
                <dt>E-mail</dt>
                <dd>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : "—"}</dd>
                <dt>Adresse</dt>
                <dd>{[c.address, `${c.zip} ${c.city}`.trim()].filter(Boolean).join(", ") || "—"}</dd>
                {c.siret && (
                  <>
                    <dt>SIRET</dt>
                    <dd>{c.siret}</dd>
                  </>
                )}
                {c.vatNumber && (
                  <>
                    <dt>TVA</dt>
                    <dd>{c.vatNumber}</dd>
                  </>
                )}
                <dt>Rappels</dt>
                <dd>
                  {c.consentSms ? "SMS ✓" : "SMS ✗"} · {c.consentEmail ? "e-mail ✓" : "e-mail ✗"}
                </dd>
                <dt>Client depuis</dt>
                <dd>{fmtDate(c.createdAt.slice(0, 10))}</dd>
              </dl>
              {c.notes && <p className="notice mt">{c.notes}</p>}
            </div>
          </section>

          <section className="card">
            <div className="card-h">
              <h3>Véhicules</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setAddCar(true)}>
                <Icon name="Plus" size={16} /> Ajouter
              </button>
            </div>
            <div className="card-b">
              {cars.length === 0 ? (
                <p className="muted">Aucun véhicule enregistré.</p>
              ) : (
                <ul className="rlist">
                  {cars.map((x) => (
                    <li key={x.id}>
                      <button onClick={() => router.push(`/parc/${x.id}`)}>
                        <span className="th">
                          <VehicleImage v={x} />
                        </span>
                        <span className="bd">
                          <strong>
                            {x.brand} {x.model}
                          </strong>
                          <span className="mono">
                            {x.plate || "sans plaque"} · {x.km.toLocaleString("fr-FR")} km
                          </span>
                        </span>
                        <Icon name="ChevronRight" size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {ors.length > 0 && (
                <div className="mt">
                  <p className="h-sec">
                    <Icon name="Wrench" size={16} /> À l&apos;atelier
                  </p>
                  {ors.map((v) => (
                    <button key={v.id} className="linkish" onClick={() => openVehicle(v.id)} style={{ display: "block", marginTop: 4 }}>
                      {v.id} · {v.brand} {v.model} · {STAGE[v.stage].label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        <h3 className="h-sec mt2">
          <Icon name="FileText" size={18} /> Devis, factures et avoirs
        </h3>
        <DocsTable docs={docs} showClient={false} empty="Aucun document pour ce client." />

        <h3 className="h-sec mt2">
          <Icon name="MessageSquare" size={18} /> Messages envoyés
        </h3>
        {messages.length === 0 ? (
          <p className="muted">Aucun message enregistré.</p>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <tbody>
                {messages.map((m) => (
                  <tr key={m.id}>
                    <td className="nowrap">{fmtDate(m.date.slice(0, 10))}</td>
                    <td className="nowrap">
                      <Badge>{m.channel.toUpperCase()}</Badge>
                    </td>
                    <td>{m.body}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="row mt2">
          <button
            className="btn btn-danger"
            disabled={!canDeleteClient(db, c.id)}
            title={canDeleteClient(db, c.id) ? "" : "Client avec documents émis : conservation obligatoire"}
            onClick={() => {
              if (window.confirm(`Supprimer définitivement ${c.name} et ses véhicules ?`) && removeClient(c.id)) router.push("/clients");
            }}
          >
            <Icon name="Trash2" size={18} /> Supprimer le client
          </button>
          {!canDeleteClient(db, c.id) && <span className="muted" style={{ fontSize: 13 }}>Les clients ayant des documents émis sont conservés (obligation comptable).</span>}
        </div>
      </div>
      {edit && <ClientForm initial={c} onClose={() => setEdit(false)} />}
      {addCar && <CarForm clientId={c.id} onClose={() => setAddCar(false)} />}
      {msg && <MessageComposer clientId={c.id} carId={cars[0]?.id} onClose={() => setMsg(false)} />}
    </>
  );
}

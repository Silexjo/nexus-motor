"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { Badge, Empty, Field } from "@/components/kit";
import { MessageComposer } from "@/components/MessageComposer";
import { useStore } from "@/lib/store";
import { byId, reminders, type Reminder } from "@/lib/engine";
import { fmtDate, today } from "@/lib/dates";
import { DEFAULT_TEMPLATES, TEMPLATE_LABELS, TEMPLATE_VARS } from "@/lib/settings";
import type { TemplateId } from "@/lib/model";

type Tab = "todo" | "modeles" | "historique";

const KIND_ICON: Record<TemplateId, string> = {
  pret: "KeyRound",
  devis: "FileText",
  rappel_ct: "ShieldCheck",
  rappel_entretien: "Wrench",
  impaye: "CircleDollarSign",
  rdv: "CalendarClock",
};

export default function CommunicationPage() {
  const { db, settings, saveSettings, logMsg } = useStore();
  const [tab, setTab] = useState<Tab>("todo");
  const [open, setOpen] = useState<Reminder | null>(null);
  const [tpls, setTpls] = useState(settings.templates);
  const list = useMemo(() => reminders(db, today()), [db]);

  return (
    <>
      <PageHeader title="Relances & messages" />
      <div className="pad" style={{ paddingBottom: 40 }}>
        <div className="toolbar">
          <div className="seg" role="tablist" aria-label="Section">
            {(
              [
                ["todo", `À faire (${list.length})`],
                ["modeles", "Modèles de messages"],
                ["historique", "Historique"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>

        {tab === "todo" && (
          <div className="mt">
            {list.length === 0 ? (
              <Empty icon="CircleCheck">Aucune relance à faire. Bravo !</Empty>
            ) : (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Relance</th>
                      <th>Client</th>
                      <th>Véhicule</th>
                      <th>Consentement</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r) => {
                      const c = byId(db.clients, r.clientId);
                      const car = byId(db.cars, r.carId);
                      const marketing = r.kind === "rappel_ct" || r.kind === "rappel_entretien";
                      return (
                        <tr key={r.id}>
                          <td>
                            <strong className="row" style={{ gap: 8 }}>
                              <Icon name={KIND_ICON[r.kind]} size={16} /> {r.label}
                            </strong>
                            <small>{r.detail}</small>
                          </td>
                          <td>
                            {c ? <Link href={`/clients/${c.id}`}>{c.name}</Link> : "—"}
                            <small>{c?.phone}</small>
                          </td>
                          <td>
                            {car ? (
                              <Link href={`/parc/${car.id}`}>
                                {car.brand} {car.model}
                              </Link>
                            ) : (
                              "—"
                            )}
                            <small className="mono">{car?.plate}</small>
                          </td>
                          <td>{marketing ? c?.consentSms || c?.consentEmail ? <Badge tone="green">Oui</Badge> : <Badge tone="amber">Non recueilli</Badge> : <Badge>Information</Badge>}</td>
                          <td className="r nowrap">
                            <button
                              className="btn btn-ghost btn-sm"
                              title="Marquer comme traité sans envoyer"
                              onClick={() => logMsg({ date: new Date().toISOString(), clientId: r.clientId, carId: r.carId, docId: r.docId, channel: "appel", template: r.kind, body: `${r.label} : traité (appel ou autre canal).` })}
                            >
                              <Icon name="Check" size={16} /> Traité
                            </button>{" "}
                            <button className="btn btn-primary btn-sm" onClick={() => setOpen(r)}>
                              <Icon name="Send" size={16} /> Envoyer
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
              Les relances sont calculées automatiquement : contrôle technique dans les {settings.reminders.ctDays} jours, révision dans les {settings.reminders.serviceDays} jours ou à moins de 1 000 km, devis sans réponse après {settings.reminders.quoteFollowDays} jours, factures échues depuis plus de 7 jours, véhicules prêts. Une relance envoyée disparaît pendant 20 jours.
            </p>
          </div>
        )}

        {tab === "modeles" && (
          <div className="stack mt">
            <div className="notice">
              <Icon name="Info" size={18} />
              <div>
                Variables disponibles : {TEMPLATE_VARS.map((v) => <code key={v} style={{ marginRight: 6 }}>{v}</code>)}
              </div>
            </div>
            {(Object.keys(TEMPLATE_LABELS) as TemplateId[]).map((k) => (
              <section className="card" key={k}>
                <div className="card-b">
                  <Field label={TEMPLATE_LABELS[k]}>
                    <textarea className="input textarea" value={tpls[k]} onChange={(e) => setTpls({ ...tpls, [k]: e.target.value })} />
                  </Field>
                  <button className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => setTpls({ ...tpls, [k]: DEFAULT_TEMPLATES[k] })}>
                    <Icon name="RotateCcw" size={16} /> Texte d&apos;origine
                  </button>
                </div>
              </section>
            ))}
            <div className="row end">
              <button className="btn btn-primary" onClick={() => saveSettings({ ...settings, templates: tpls })}>
                <Icon name="Check" size={18} /> Enregistrer les modèles
              </button>
            </div>
          </div>
        )}

        {tab === "historique" && (
          <div className="mt">
            {db.messages.length === 0 ? (
              <Empty icon="MessageSquare">Aucun message envoyé.</Empty>
            ) : (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Client</th>
                      <th>Canal</th>
                      <th>Type</th>
                      <th>Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.messages.map((m) => (
                      <tr key={m.id}>
                        <td className="nowrap">{fmtDate(m.date.slice(0, 10))}</td>
                        <td>{byId(db.clients, m.clientId)?.name ?? "—"}</td>
                        <td>
                          <Badge>{m.channel.toUpperCase()}</Badge>
                        </td>
                        <td className="nowrap">{m.template === "libre" ? "Libre" : TEMPLATE_LABELS[m.template]}</td>
                        <td>{m.body}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
      {open && <MessageComposer clientId={open.clientId} carId={open.carId} docId={open.docId} template={open.kind} date={open.date} onClose={() => setOpen(null)} />}
    </>
  );
}

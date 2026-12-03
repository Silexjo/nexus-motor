"use client";

import { useMemo, useState } from "react";
import { Icon } from "./Icon";
import { Field, Modal } from "./kit";
import { useStore } from "@/lib/store";
import { balance, byId, fillTemplate } from "@/lib/engine";
import type { Channel, TemplateId } from "@/lib/model";
import { TEMPLATE_LABELS } from "@/lib/settings";
import { eur, totals } from "@/lib/money";
import { fmtDate } from "@/lib/dates";

/** Rédaction d'un message client à partir d'un modèle, puis envoi via le téléphone ou la messagerie. */
export function MessageComposer({
  clientId,
  carId,
  docId,
  template = "pret",
  date,
  onClose,
}: {
  clientId: string;
  carId?: string;
  docId?: string;
  template?: TemplateId;
  date?: string;
  onClose: () => void;
}) {
  const { db, settings, logMsg, notify } = useStore();
  const client = byId(db.clients, clientId);
  const car = byId(db.cars, carId);
  const doc = byId(db.docs, docId);
  const [tpl, setTpl] = useState<TemplateId>(template);

  const vars = useMemo(() => {
    const or = db.vehicles.find((v) => v.carId === carId && v.stage !== "cloture");
    const amount = doc ? (doc.kind === "facture" && tpl === "impaye" ? balance(db, doc) : totals(doc.lines).ttc) : or?.amount ?? 0;
    const d = date ?? (tpl === "rappel_ct" ? car?.ctDue : tpl === "rappel_entretien" ? car?.serviceDue : or?.day);
    return {
      client: client?.name ?? "",
      vehicule: car ? `${car.brand} ${car.model}` : "véhicule",
      plaque: car?.plate ?? "",
      garage: settings.brand.name,
      telephone: settings.legal.phone,
      montant: amount ? eur(amount) : "",
      date: d ? fmtDate(d) : "",
      numero: doc?.number ?? "",
    };
  }, [db, client, car, doc, tpl, date, carId, settings]);

  const [body, setBody] = useState(() => fillTemplate(settings.templates[template], vars));
  const switchTpl = (t: TemplateId) => {
    setTpl(t);
    setBody(fillTemplate(settings.templates[t], vars));
  };

  if (!client) return null;
  const marketing = tpl === "rappel_ct" || tpl === "rappel_entretien";
  const phone = client.phone.replace(/[^\d+]/g, "");

  const record = (channel: Channel) =>
    logMsg({ date: new Date().toISOString(), clientId, carId, docId, channel, template: tpl, body });

  return (
    <Modal
      title={`Message à ${client.name}`}
      onClose={onClose}
      footer={
        <>
          <button
            className="btn btn-secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(body);
                notify("Message copié", "ok");
              } catch {
                notify("Copie impossible sur cet appareil", "bad");
              }
            }}
          >
            <Icon name="Copy" size={18} /> Copier
          </button>
          {client.email && (
            <a
              className="btn btn-secondary"
              href={`mailto:${client.email}?subject=${encodeURIComponent(`${settings.brand.name} – ${TEMPLATE_LABELS[tpl]}`)}&body=${encodeURIComponent(body)}`}
              onClick={() => {
                record("email");
                onClose();
              }}
            >
              <Icon name="Mail" size={18} /> E-mail
            </a>
          )}
          {phone && (
            <a
              className="btn btn-primary"
              href={`sms:${phone}?&body=${encodeURIComponent(body)}`}
              onClick={() => {
                record("sms");
                onClose();
              }}
            >
              <Icon name="MessageCircle" size={18} /> SMS
            </a>
          )}
        </>
      }
    >
      <Field label="Modèle">
        <select className="select" value={tpl} onChange={(e) => switchTpl(e.target.value as TemplateId)}>
          {(Object.keys(TEMPLATE_LABELS) as TemplateId[]).map((k) => (
            <option key={k} value={k}>
              {TEMPLATE_LABELS[k]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Message" hint={`${body.length} caractères${body.length > 160 ? ` · ${Math.ceil(body.length / 153)} SMS` : ""}`}>
        <textarea className="input textarea" style={{ minHeight: 140 }} value={body} onChange={(e) => setBody(e.target.value)} />
      </Field>
      {marketing && !client.consentSms && !client.consentEmail && (
        <div className="notice">
          <Icon name="TriangleAlert" size={18} />
          <div>Ce client n&apos;a pas donné son accord pour recevoir des rappels. Vérifiez son consentement avant l&apos;envoi.</div>
        </div>
      )}
      <p className="muted" style={{ fontSize: 12 }}>
        Le bouton SMS ouvre l&apos;application Messages de votre téléphone avec le texte prérempli ; le bouton E-mail ouvre votre messagerie. Le message est noté dans l&apos;historique du client.
      </p>
    </Modal>
  );
}

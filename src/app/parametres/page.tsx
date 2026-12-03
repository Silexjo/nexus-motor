"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { download, Field, NumInput } from "@/components/kit";
import { useStore, type ThemePref } from "@/lib/store";
import { verifyChain } from "@/lib/engine";
import { defaultSettings, initialsOf, onColor, PRODUCT } from "@/lib/settings";
import { useConnectors } from "@/lib/usePlate";
import type { Settings } from "@/lib/model";
import { today } from "@/lib/dates";

const THEMES: { id: ThemePref; label: string; icon: string }[] = [
  { id: "light", label: "Clair", icon: "Sun" },
  { id: "dark", label: "Sombre", icon: "Moon" },
  { id: "auto", label: "Auto", icon: "Settings" },
];

const PRESETS: { name: string; primary: string; accent: string }[] = [
  { name: "Graphite et cuivre", primary: "#172231", accent: "#d4a45e" },
  { name: "Bleu atelier", primary: "#123a6b", accent: "#f2a516" },
  { name: "Rouge course", primary: "#2a1414", accent: "#d63a2f" },
  { name: "Vert garage", primary: "#163428", accent: "#7cc576" },
  { name: "Anthracite et jaune", primary: "#1f2328", accent: "#f5c518" },
];

export default function ParametresPage() {
  const { db, prefs, setPrefs, settings, saveSettings, exportData, importData, resetDemo, startEmpty, notify } = useStore();
  const [s, setS] = useState<Settings>(settings);
  const fileRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const conn = useConnectors();
  const [check, setCheck] = useState<null | ReturnType<typeof verifyChain>>(null);
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);

  const up = <K extends keyof Settings>(k: K, patch: Partial<Settings[K]>) => setS((x) => ({ ...x, [k]: { ...x[k], ...patch } }));

  const onLogo = (f?: File) => {
    if (!f) return;
    if (f.size > 400 * 1024) return notify("Logo trop lourd (400 Ko maximum). Utilisez un PNG ou SVG optimisé.", "bad");
    const r = new FileReader();
    r.onload = () => up("brand", { logo: String(r.result) });
    r.readAsDataURL(f);
  };

  const Save = () => (
    <button className="btn btn-primary" disabled={!dirty} onClick={() => saveSettings(s)}>
      <Icon name="Check" size={18} /> Enregistrer
    </button>
  );

  return (
    <>
      <PageHeader title="Paramètres" />
      <div className="pad" style={{ paddingBottom: 60, maxWidth: 980 }}>
        <div className="toolbar" style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--bg)", padding: "10px 0" }}>
          <span className="muted" style={{ fontSize: 13 }}>{dirty ? "Modifications non enregistrées" : "Tout est enregistré"}</span>
          <span className="grow" />
          {dirty && (
            <button className="btn btn-ghost" onClick={() => setS(settings)}>
              Annuler
            </button>
          )}
          <Save />
        </div>

        {/* Identité */}
        <section className="card mt" id="marque">
          <div className="card-h">
            <h3>
              <Icon name="Palette" size={18} /> Identité du garage (marque blanche)
            </h3>
          </div>
          <div className="card-b stack">
            <div className="grid2">
              <Field label="Nom affiché du garage">
                <input
                  className="input"
                  value={s.brand.name}
                  onChange={(e) => up("brand", { name: e.target.value, initials: s.brand.initials === initialsOf(s.brand.name) ? initialsOf(e.target.value) : s.brand.initials })}
                />
              </Field>
              <Field label="Accroche (sous le nom)">
                <input className="input" value={s.brand.tagline} onChange={(e) => up("brand", { tagline: e.target.value })} />
              </Field>
            </div>
            <div className="row" style={{ alignItems: "flex-end", gap: 18 }}>
              <div className="field">
                <span style={{ fontWeight: 700, fontSize: 13, color: "var(--text-2)" }}>Logo</span>
                <div className="logo-prev">
                  {s.brand.logo ? (
                    <img src={s.brand.logo} alt="Logo du garage" />
                  ) : (
                    <span className="brand-mono" style={{ background: s.brand.primary, color: onColor(s.brand.primary), width: 52, height: 52, fontSize: 18 }}>
                      {s.brand.initials}
                    </span>
                  )}
                </div>
              </div>
              <div className="stack" style={{ gap: 8 }}>
                <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden onChange={(e) => onLogo(e.target.files?.[0])} />
                <button className="btn btn-secondary btn-sm" onClick={() => logoRef.current?.click()}>
                  <Icon name="Upload" size={16} /> Choisir un logo
                </button>
                {s.brand.logo && (
                  <button className="btn btn-ghost btn-sm" onClick={() => up("brand", { logo: "" })}>
                    Retirer le logo
                  </button>
                )}
              </div>
              <Field label="Initiales (sans logo)">
                <input className="input" maxLength={3} style={{ width: 90 }} value={s.brand.initials} onChange={(e) => up("brand", { initials: e.target.value.toUpperCase() })} />
              </Field>
            </div>
            <div className="row" style={{ gap: 18 }}>
              <Field label="Couleur principale">
                <input type="color" className="swatch" value={s.brand.primary} onChange={(e) => up("brand", { primary: e.target.value })} />
              </Field>
              <Field label="Couleur d'accent">
                <input type="color" className="swatch" value={s.brand.accent} onChange={(e) => up("brand", { accent: e.target.value })} />
              </Field>
              <div className="field">
                <span style={{ fontWeight: 700, fontSize: 13, color: "var(--text-2)" }}>Palettes prêtes</span>
                <div className="row" style={{ gap: 6 }}>
                  {PRESETS.map((p) => (
                    <button
                      key={p.name}
                      className="btn btn-secondary btn-sm"
                      title={p.name}
                      aria-label={`Palette ${p.name}`}
                      onClick={() => up("brand", { primary: p.primary, accent: p.accent })}
                      style={{ padding: "0 8px", gap: 4 }}
                    >
                      <span style={{ width: 14, height: 14, borderRadius: 4, background: p.primary }} />
                      <span style={{ width: 14, height: 14, borderRadius: 4, background: p.accent }} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="row" style={{ gap: 10 }}>
              <span className="btn" style={{ background: s.brand.primary, color: onColor(s.brand.primary) }}>
                Aperçu bouton
              </span>
              <span className="btn" style={{ background: s.brand.accent, color: onColor(s.brand.accent) }}>
                Accent
              </span>
            </div>
            <label className="check">
              <input type="checkbox" checked={s.brand.poweredBy} onChange={(e) => up("brand", { poweredBy: e.target.checked })} />
              Afficher la mention « Propulsé par {PRODUCT.name} · {PRODUCT.editor} »
            </label>
          </div>
        </section>

        {/* Mentions légales */}
        <section className="card mt" id="legal">
          <div className="card-h">
            <h3>
              <Icon name="Building2" size={18} /> Entreprise et mentions légales
            </h3>
          </div>
          <div className="card-b grid3">
            <Field label="Raison sociale" className="span2">
              <input className="input" value={s.legal.company} onChange={(e) => up("legal", { company: e.target.value })} />
            </Field>
            <Field label="Forme juridique">
              <input className="input" value={s.legal.form} onChange={(e) => up("legal", { form: e.target.value })} placeholder="SARL, SAS, EI…" />
            </Field>
            <Field label="Capital social">
              <input className="input" value={s.legal.capital} onChange={(e) => up("legal", { capital: e.target.value })} />
            </Field>
            <Field label="SIRET">
              <input className="input" value={s.legal.siret} onChange={(e) => up("legal", { siret: e.target.value })} />
            </Field>
            <Field label="RCS ou RM">
              <input className="input" value={s.legal.rcs} onChange={(e) => up("legal", { rcs: e.target.value })} />
            </Field>
            <Field label="N° TVA intracommunautaire">
              <input className="input" value={s.legal.vat} onChange={(e) => up("legal", { vat: e.target.value })} />
            </Field>
            <Field label="Code APE">
              <input className="input" value={s.legal.ape} onChange={(e) => up("legal", { ape: e.target.value })} />
            </Field>
            <Field label="Assurance professionnelle">
              <input className="input" value={s.legal.insurance} onChange={(e) => up("legal", { insurance: e.target.value })} placeholder="Assureur, n° de contrat" />
            </Field>
            <Field label="Adresse" className="span3">
              <input className="input" value={s.legal.address} onChange={(e) => up("legal", { address: e.target.value })} />
            </Field>
            <Field label="Code postal">
              <input className="input" value={s.legal.zip} onChange={(e) => up("legal", { zip: e.target.value })} />
            </Field>
            <Field label="Ville" className="span2">
              <input className="input" value={s.legal.city} onChange={(e) => up("legal", { city: e.target.value })} />
            </Field>
            <Field label="Téléphone">
              <input className="input" value={s.legal.phone} onChange={(e) => up("legal", { phone: e.target.value })} />
            </Field>
            <Field label="E-mail">
              <input className="input" value={s.legal.email} onChange={(e) => up("legal", { email: e.target.value })} />
            </Field>
            <Field label="Site web">
              <input className="input" value={s.legal.website} onChange={(e) => up("legal", { website: e.target.value })} />
            </Field>
            <Field label="IBAN (imprimé sur les factures)" className="span2">
              <input className="input mono" value={s.legal.iban} onChange={(e) => up("legal", { iban: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="BIC">
              <input className="input mono" value={s.legal.bic} onChange={(e) => up("legal", { bic: e.target.value.toUpperCase() })} />
            </Field>
          </div>
        </section>

        {/* Facturation */}
        <section className="card mt" id="facturation">
          <div className="card-h">
            <h3>
              <Icon name="Receipt" size={18} /> Devis et factures
            </h3>
          </div>
          <div className="card-b grid4">
            <Field label="Taux horaire HT (€)">
              <NumInput value={s.billing.laborRate} min={0} onChange={(n) => up("billing", { laborRate: n })} />
            </Field>
            <Field label="TVA par défaut (%)">
              <NumInput value={s.billing.vatRate} min={0} step={0.1} onChange={(n) => up("billing", { vatRate: n })} />
            </Field>
            <Field label="Validité des devis (jours)">
              <NumInput value={s.billing.quoteValidityDays} min={1} step={1} onChange={(n) => up("billing", { quoteValidityDays: Math.round(n) })} />
            </Field>
            <Field label="Délai de paiement (jours)" hint="0 = paiement à réception">
              <NumInput value={s.billing.paymentDays} min={0} step={1} onChange={(n) => up("billing", { paymentDays: Math.round(n) })} />
            </Field>
            <Field label="Préfixe devis">
              <input className="input mono" value={s.billing.quotePrefix} onChange={(e) => up("billing", { quotePrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />
            </Field>
            <Field label="Préfixe factures">
              <input className="input mono" value={s.billing.invoicePrefix} onChange={(e) => up("billing", { invoicePrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />
            </Field>
            <Field label="Préfixe avoirs">
              <input className="input mono" value={s.billing.creditPrefix} onChange={(e) => up("billing", { creditPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />
            </Field>
            <div className="field">
              <span className="hint" style={{ marginTop: 26 }}>
                Prochaine facture : {s.billing.invoicePrefix}-{today().slice(0, 4)}-{String((db.counters[`facture-${today().slice(0, 4)}`] ?? 0) + 1).padStart(4, "0")}
              </span>
            </div>
            <Field label="Pénalités de retard (factures)" className="spanall">
              <textarea className="input textarea" value={s.billing.latePenalty} onChange={(e) => up("billing", { latePenalty: e.target.value })} />
            </Field>
            <Field label="Conditions générales (pied de page)" className="spanall">
              <textarea className="input textarea" value={s.billing.conditions} onChange={(e) => up("billing", { conditions: e.target.value })} />
            </Field>
            <Field label="Message de fin" className="spanall">
              <input className="input" value={s.billing.footer} onChange={(e) => up("billing", { footer: e.target.value })} />
            </Field>
          </div>
        </section>

        {/* Atelier */}
        <section className="card mt" id="atelier">
          <div className="card-h">
            <h3>
              <Icon name="Wrench" size={18} /> Atelier et relances
            </h3>
          </div>
          <div className="card-b grid4">
            <Field label="Mécaniciens (séparés par des virgules)" className="span2">
              <input
                className="input"
                value={s.workshop.mechanics.join(", ")}
                onChange={(e) => up("workshop", { mechanics: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })}
              />
            </Field>
            <Field label="Nombre de ponts">
              <NumInput value={s.workshop.lifts} min={1} step={1} onChange={(n) => up("workshop", { lifts: Math.max(1, Math.round(n)) })} />
            </Field>
            <div className="row" style={{ alignItems: "flex-end" }}>
              <Field label="Ouverture">
                <NumInput value={s.workshop.openHour} min={0} step={1} onChange={(n) => up("workshop", { openHour: Math.round(n) })} />
              </Field>
              <Field label="Fermeture">
                <NumInput value={s.workshop.closeHour} min={1} step={1} onChange={(n) => up("workshop", { closeHour: Math.round(n) })} />
              </Field>
            </div>
            <Field label="Rappel CT (jours avant)">
              <NumInput value={s.reminders.ctDays} min={1} step={1} onChange={(n) => up("reminders", { ctDays: Math.round(n) })} />
            </Field>
            <Field label="Rappel révision (jours avant)">
              <NumInput value={s.reminders.serviceDays} min={1} step={1} onChange={(n) => up("reminders", { serviceDays: Math.round(n) })} />
            </Field>
            <Field label="Relance devis (jours après envoi)">
              <NumInput value={s.reminders.quoteFollowDays} min={1} step={1} onChange={(n) => up("reminders", { quoteFollowDays: Math.round(n) })} />
            </Field>
          </div>
        </section>

        {/* Apparence */}
        <section className="card mt">
          <div className="card-b">
            <div className="set-row">
              <div>
                <strong>Thème</strong>
                <p>Préférence de cet appareil.</p>
              </div>
              <div className="seg" role="group" aria-label="Thème">
                {THEMES.map((t) => (
                  <button key={t.id} aria-pressed={prefs.theme === t.id} onClick={() => setPrefs({ theme: t.id })}>
                    <Icon name={t.icon} size={16} />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="set-row">
              <div>
                <strong>Mode tactile atelier</strong>
                <p>Agrandit les boutons pour une utilisation avec des gants.</p>
              </div>
              <button className="btn btn-secondary" aria-pressed={prefs.touch} onClick={() => setPrefs({ touch: !prefs.touch })}>
                {prefs.touch ? "Activé" : "Désactivé"}
              </button>
            </div>
          </div>
        </section>

        {/* Connecteurs */}
        <section className="card mt" id="connecteurs">
          <div className="card-h">
            <h3>
              <Icon name="Plug" size={18} /> Connecteurs
            </h3>
          </div>
          <div className="card-b">
            <div className="set-row">
              <div>
                <strong>Identification par plaque</strong>
                <p>
                  {conn ? (conn.plate.mode === "demo" ? "Mode démonstration (plaques fictives). Configurez un fournisseur sur le serveur pour les vraies plaques." : `${conn.plate.name}${conn.plate.configured ? " · actif" : " · URL manquante"}`) : "Vérification…"}
                </p>
              </div>
              <span className={`badge ${conn?.plate.mode === "http" && conn.plate.configured ? "green" : "amber"}`}>{conn?.plate.mode === "http" ? "Fournisseur réel" : "Démo"}</span>
            </div>
            <div className="set-row">
              <div>
                <strong>Rapport d&apos;historique ({conn?.history.name ?? "carVertical"})</strong>
                <p>{conn?.history.urlTemplate ? "Lien de commande configuré sur le serveur." : "Lien de commande non configuré : vous pouvez coller le lien d'un rapport dans chaque fiche véhicule."}</p>
              </div>
            </div>
            <p className="muted" style={{ fontSize: 12 }}>
              Les clés d&apos;API se règlent dans les variables d&apos;environnement du serveur (voir le guide PERSONNALISATION.md) : elles ne sont jamais visibles dans le navigateur.
            </p>
          </div>
        </section>

        {/* Données */}
        <section className="card mt" id="donnees">
          <div className="card-h">
            <h3>
              <Icon name="Database" size={18} /> Données et intégrité
            </h3>
          </div>
          <div className="card-b">
            <div className="notice">
              <Icon name="Info" size={18} />
              <div>
                Les données sont enregistrées dans ce navigateur, sur cet appareil. Exportez une sauvegarde régulièrement : vider le navigateur efface les données.
              </div>
            </div>
            <div className="set-row">
              <div>
                <strong>Sauvegarde</strong>
                <p>
                  {db.clients.length} clients · {db.cars.length} véhicules · {db.docs.length} documents · {db.parts.length} articles
                </p>
              </div>
              <div className="row">
                <button className="btn btn-secondary" onClick={() => download(`sauvegarde-${s.brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${today()}.json`, exportData())}>
                  <Icon name="Download" size={18} /> Exporter
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (!window.confirm("Restaurer cette sauvegarde ? Les données actuelles de cet appareil seront remplacées.")) return;
                    f.text().then((t) => importData(t) && setS(JSON.parse(t).settings ?? s));
                    e.target.value = "";
                  }}
                />
                <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
                  <Icon name="Upload" size={18} /> Restaurer
                </button>
              </div>
            </div>
            <div className="set-row">
              <div>
                <strong>Contrôle d&apos;intégrité</strong>
                <p>Vérifie que les documents émis et les encaissements n&apos;ont pas été modifiés (empreintes chaînées).</p>
                {check && (
                  <p style={{ color: check.ok ? "var(--green)" : "var(--red)", fontWeight: 700 }}>
                    {check.ok ? `Chaîne intacte : ${check.checked} éléments vérifiés.` : check.errors.slice(0, 5).join(" · ")}
                  </p>
                )}
              </div>
              <button className="btn btn-secondary" onClick={() => setCheck(verifyChain(db))}>
                <Icon name="ShieldCheck" size={18} /> Vérifier
              </button>
            </div>
            <div className="set-row">
              <div>
                <strong>Démarrer avec un garage vide</strong>
                <p>Efface clients, véhicules, documents et stock de cet appareil. Garde l&apos;identité, les réglages et les forfaits. À utiliser à la mise en service chez un client.</p>
              </div>
              <button
                className="btn btn-danger"
                onClick={() => window.confirm("Effacer toutes les données de démonstration et démarrer à vide ? Pensez à exporter avant si besoin.") && startEmpty()}
              >
                <Icon name="Trash2" size={18} /> Base vide
              </button>
            </div>
            <div className="set-row">
              <div>
                <strong>Recharger la démonstration</strong>
                <p>Remplace les données par le jeu de démonstration fictif.</p>
              </div>
              <div className="row">
                <button className="btn btn-secondary" onClick={() => window.confirm("Remplacer les données par la démonstration ?") && resetDemo()}>
                  <Icon name="RotateCcw" size={18} /> Démonstration
                </button>
                <button className="btn btn-ghost" onClick={() => setS({ ...defaultSettings(), brand: s.brand })}>
                  Réglages par défaut
                </button>
              </div>
            </div>
          </div>
        </section>
        <p className="muted" style={{ fontSize: 12, marginTop: 18 }}>
          {PRODUCT.name} · logiciel édité par {PRODUCT.editor} · version 1.0
        </p>
      </div>
    </>
  );
}

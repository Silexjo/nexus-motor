import type { Settings, TemplateId } from "./model";

/**
 * Valeurs par défaut de la marque blanche.
 * Pour livrer un garage, on peut les fixer au déploiement avec des variables
 * d'environnement NEXT_PUBLIC_BRAND_* (voir PERSONNALISATION.md), puis le garage
 * les ajuste lui-même dans Paramètres.
 */
// Références statiques : Next.js ne remplace que les accès écrits en toutes lettres.
const ENV: Record<string, string | undefined> = {
  NEXT_PUBLIC_BRAND_NAME: process.env.NEXT_PUBLIC_BRAND_NAME,
  NEXT_PUBLIC_BRAND_TAGLINE: process.env.NEXT_PUBLIC_BRAND_TAGLINE,
  NEXT_PUBLIC_BRAND_INITIALS: process.env.NEXT_PUBLIC_BRAND_INITIALS,
  NEXT_PUBLIC_BRAND_PRIMARY: process.env.NEXT_PUBLIC_BRAND_PRIMARY,
  NEXT_PUBLIC_BRAND_ACCENT: process.env.NEXT_PUBLIC_BRAND_ACCENT,
  NEXT_PUBLIC_BRAND_COMPANY: process.env.NEXT_PUBLIC_BRAND_COMPANY,
};

const env = (k: string, d: string) => {
  const v = ENV[k];
  return v && v.trim() ? v.trim() : d;
};

export const PRODUCT = {
  name: "NEXUS MOTOR",
  editor: "MP Nexus",
};

export const TEMPLATE_LABELS: Record<TemplateId, string> = {
  pret: "Véhicule prêt",
  devis: "Devis à valider",
  rappel_ct: "Rappel contrôle technique",
  rappel_entretien: "Rappel d'entretien",
  impaye: "Facture à régler",
  rdv: "Confirmation de rendez-vous",
};

export const TEMPLATE_VARS = [
  "{client}",
  "{vehicule}",
  "{plaque}",
  "{garage}",
  "{telephone}",
  "{montant}",
  "{date}",
  "{numero}",
];

export const DEFAULT_TEMPLATES: Record<TemplateId, string> = {
  pret: "Bonjour {client}, votre {vehicule} ({plaque}) est prêt. Vous pouvez venir le récupérer aux heures d'ouverture. Montant : {montant}. {garage} – {telephone}",
  devis:
    "Bonjour {client}, votre devis {numero} pour votre {vehicule} ({plaque}) est prêt : {montant} TTC. Merci de nous donner votre accord pour lancer les travaux. {garage} – {telephone}",
  rappel_ct:
    "Bonjour {client}, le contrôle technique de votre {vehicule} ({plaque}) arrive à échéance le {date}. Pensez à faire la pré-visite chez {garage}. Rendez-vous au {telephone}.",
  rappel_entretien:
    "Bonjour {client}, la révision de votre {vehicule} ({plaque}) est à prévoir (échéance : {date}). {garage} vous propose un rendez-vous : {telephone}.",
  impaye:
    "Bonjour {client}, sauf erreur de notre part, la facture {numero} d'un montant de {montant} reste à régler. Merci d'avance. {garage} – {telephone}",
  rdv: "Bonjour {client}, nous confirmons votre rendez-vous du {date} pour votre {vehicule} ({plaque}). À bientôt chez {garage} – {telephone}",
};

export function defaultSettings(): Settings {
  const name = env("NEXT_PUBLIC_BRAND_NAME", "Garage du Centre");
  return {
    brand: {
      name,
      tagline: env("NEXT_PUBLIC_BRAND_TAGLINE", "Mécanique · Entretien · Diagnostic"),
      logo: "",
      initials: env("NEXT_PUBLIC_BRAND_INITIALS", initialsOf(name)),
      primary: env("NEXT_PUBLIC_BRAND_PRIMARY", "#172231"),
      accent: env("NEXT_PUBLIC_BRAND_ACCENT", "#d4a45e"),
      poweredBy: true,
    },
    legal: {
      company: env("NEXT_PUBLIC_BRAND_COMPANY", "Garage du Centre SARL"),
      form: "SARL",
      capital: "10 000 €",
      siret: "000 000 000 00000",
      rcs: "RCS Avignon 000 000 000",
      vat: "FR00 000000000",
      ape: "4520A",
      address: "12 avenue de la Gare",
      zip: "84000",
      city: "Avignon",
      phone: "04 90 00 00 00",
      email: "contact@garage-du-centre.fr",
      website: "",
      iban: "",
      bic: "",
      insurance: "",
    },
    billing: {
      vatRate: 20,
      laborRate: 68,
      quotePrefix: "D",
      invoicePrefix: "F",
      creditPrefix: "AV",
      quoteValidityDays: 30,
      paymentDays: 0,
      latePenalty:
        "En cas de retard de paiement : pénalités au taux de 3 fois le taux d'intérêt légal. Pour les professionnels, indemnité forfaitaire pour frais de recouvrement de 40 €. Pas d'escompte pour paiement anticipé.",
      footer: "Merci de votre confiance.",
      conditions:
        "Les pièces remplacées sont tenues à la disposition du client. Le véhicule doit être retiré dans les 3 jours suivant l'avis de fin de travaux.",
    },
    workshop: {
      mechanics: ["Karim", "Julien", "Sophie"],
      lifts: 3,
      openHour: 8,
      closeHour: 18,
    },
    reminders: { ctDays: 30, serviceDays: 30, quoteFollowDays: 3 },
    templates: { ...DEFAULT_TEMPLATES },
  };
}

export function initialsOf(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^\p{Lu}/u.test(w));
  const pick = words.filter((w) => !/^(du|de|des|la|le|les|et)$/i.test(w));
  return (pick.slice(0, 2).map((w) => w[0]).join("") || name.slice(0, 2)).toUpperCase();
}

/** Fusion profonde des paramètres enregistrés avec les valeurs par défaut (champs ajoutés plus tard). */
export function mergeSettings(saved: Partial<Settings> | undefined): Settings {
  const d = defaultSettings();
  if (!saved) return d;
  return {
    brand: { ...d.brand, ...saved.brand },
    legal: { ...d.legal, ...saved.legal },
    billing: { ...d.billing, ...saved.billing },
    workshop: { ...d.workshop, ...saved.workshop },
    reminders: { ...d.reminders, ...saved.reminders },
    templates: { ...d.templates, ...saved.templates },
  };
}

/** Couleur de texte lisible sur un fond donné. */
export function onColor(hex: string) {
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return "#ffffff";
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.45 ? "#0f1722" : "#ffffff";
}

/** Assombrit une couleur pour un texte d'accent lisible sur fond clair. */
export function darken(hex: string, f = 0.45) {
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return hex;
  return (
    "#" +
    m
      .slice(1)
      .map((x) => Math.round(parseInt(x, 16) * (1 - f)).toString(16).padStart(2, "0"))
      .join("")
  );
}

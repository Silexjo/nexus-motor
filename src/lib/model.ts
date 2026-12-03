/**
 * Modèle de données de NEXUS MOTOR (version poste unique, stockage navigateur).
 * Tous les montants sont en euros, hors taxes sauf mention contraire.
 */
import type { CarType } from "./car-svg";
import type { Vehicle } from "./types";

export type ID = string;

/* ---------------- Clients ---------------- */

export type ClientKind = "particulier" | "professionnel";

export interface Client {
  id: ID;
  kind: ClientKind;
  /** Nom affiché : « Mme Lefèvre », « Boulangerie Martin » */
  name: string;
  phone: string;
  email: string;
  address: string;
  zip: string;
  city: string;
  siret?: string;
  vatNumber?: string;
  notes: string;
  /** Consentements RGPD pour les rappels commerciaux */
  consentSms: boolean;
  consentEmail: boolean;
  createdAt: string;
}

/* ---------------- Fiches véhicules (parc client) ---------------- */

export type Fuel = "essence" | "diesel" | "hybride" | "electrique" | "gpl" | "autre";

export const FUELS: { id: Fuel; label: string }[] = [
  { id: "essence", label: "Essence" },
  { id: "diesel", label: "Diesel" },
  { id: "hybride", label: "Hybride" },
  { id: "electrique", label: "Électrique" },
  { id: "gpl", label: "GPL" },
  { id: "autre", label: "Autre" },
];

export interface Car {
  id: ID;
  clientId: ID;
  plate: string;
  vin: string;
  brand: string;
  model: string;
  version: string;
  year?: number;
  /** Date de première mise en circulation (AAAA-MM-JJ) */
  firstReg?: string;
  fuel?: Fuel;
  /** Puissance fiscale (CV) */
  fiscalHp?: number;
  /** Puissance réelle (ch) */
  hp?: number;
  engine: string;
  gearbox: string;
  type?: CarType;
  color: string;
  colorName: string;
  km: number;
  kmDate?: string;
  /** Prochain contrôle technique */
  ctDue?: string;
  /** Prochaine révision (date et/ou kilométrage) */
  serviceDue?: string;
  serviceKm?: number;
  tyres: string;
  histovecUrl: string;
  historyReportUrl: string;
  notes: string;
  /** Origine des données techniques : « Saisie manuelle », « API plaque (démo) 03/12/2026 »… */
  source: string;
  createdAt: string;
}

/* ---------------- Devis, factures, avoirs ---------------- */

export type DocKind = "devis" | "facture" | "avoir";
export type LineKind = "mo" | "piece" | "forfait" | "divers";

export const LINE_KINDS: { id: LineKind; label: string; unit: string }[] = [
  { id: "mo", label: "Main-d'œuvre", unit: "h" },
  { id: "piece", label: "Pièce", unit: "u" },
  { id: "forfait", label: "Forfait", unit: "u" },
  { id: "divers", label: "Divers", unit: "u" },
];

export interface DocLine {
  id: ID;
  kind: LineKind;
  ref: string;
  label: string;
  qty: number;
  unit: string;
  /** Prix unitaire HT */
  unitPrice: number;
  /** Taux de TVA en % */
  vat: number;
  /** Remise en % */
  discount: number;
  partId?: ID;
  /** Prix d'achat unitaire HT (pour la marge, jamais imprimé) */
  buyPrice?: number;
}

/**
 * Statuts
 * - devis : brouillon → emis (envoyé) → accepte | refuse → transforme (facturé)
 * - facture : brouillon → emis (le reste à payer est calculé)
 * - avoir : emis
 */
export type DocStatus = "brouillon" | "emis" | "accepte" | "refuse" | "transforme";

export type PayMethod = "cb" | "especes" | "cheque" | "virement" | "autre";

export const PAY_METHODS: { id: PayMethod; label: string }[] = [
  { id: "cb", label: "Carte bancaire" },
  { id: "especes", label: "Espèces" },
  { id: "cheque", label: "Chèque" },
  { id: "virement", label: "Virement" },
  { id: "autre", label: "Autre" },
];

export interface Payment {
  id: ID;
  date: string;
  amount: number;
  method: PayMethod;
  note: string;
  /** Empreinte chaînée (journal des encaissements) */
  hash: string;
  prevHash: string;
}

/** Copie figée des informations au moment de l'émission (une facture émise ne change plus). */
export interface DocSnapshot {
  client: Pick<Client, "name" | "kind" | "address" | "zip" | "city" | "phone" | "email" | "siret" | "vatNumber">;
  car?: Pick<Car, "plate" | "brand" | "model" | "version" | "vin" | "firstReg">;
  km?: number;
}

export interface Doc {
  id: ID;
  kind: DocKind;
  number: string;
  status: DocStatus;
  /** Date du document (AAAA-MM-JJ) */
  date: string;
  issuedAt?: string;
  dueDate?: string;
  validUntil?: string;
  clientId: ID;
  carId?: ID;
  orId?: ID;
  km?: number;
  lines: DocLine[];
  /** Note imprimée sur le document */
  note: string;
  /** Note interne (non imprimée) */
  internal: string;
  /** devis → facture, facture → avoir */
  sourceId?: ID;
  payments: Payment[];
  snapshot?: DocSnapshot;
  hash?: string;
  prevHash?: string;
  sentAt?: string;
  decidedAt?: string;
  createdAt: string;
}

/* ---------------- Stock et forfaits ---------------- */

export interface Part {
  id: ID;
  ref: string;
  label: string;
  brand: string;
  category: string;
  supplier: string;
  buyPrice: number;
  sellPrice: number;
  vat: number;
  stock: number;
  minStock: number;
  location: string;
}

export type MoveReason = "vente" | "reception" | "ajustement" | "avoir";

export interface StockMove {
  id: ID;
  partId: ID;
  date: string;
  qty: number;
  reason: MoveReason;
  docId?: ID;
  note: string;
}

export interface Forfait {
  id: ID;
  label: string;
  category: string;
  lines: Omit<DocLine, "id">[];
}

/* ---------------- Communication ---------------- */

export type Channel = "sms" | "email" | "appel";

export type TemplateId =
  | "pret"
  | "devis"
  | "rappel_ct"
  | "rappel_entretien"
  | "impaye"
  | "rdv";

export interface Message {
  id: ID;
  date: string;
  clientId: ID;
  carId?: ID;
  docId?: ID;
  channel: Channel;
  template: TemplateId | "libre";
  body: string;
}

/* ---------------- Paramètres (marque blanche) ---------------- */

export interface Settings {
  brand: {
    name: string;
    tagline: string;
    /** Logo en data URL (PNG, JPG, SVG), vide = monogramme */
    logo: string;
    initials: string;
    primary: string;
    accent: string;
    poweredBy: boolean;
  };
  legal: {
    company: string;
    form: string;
    capital: string;
    siret: string;
    rcs: string;
    vat: string;
    ape: string;
    address: string;
    zip: string;
    city: string;
    phone: string;
    email: string;
    website: string;
    iban: string;
    bic: string;
    insurance: string;
  };
  billing: {
    vatRate: number;
    laborRate: number;
    quotePrefix: string;
    invoicePrefix: string;
    creditPrefix: string;
    quoteValidityDays: number;
    paymentDays: number;
    latePenalty: string;
    footer: string;
    conditions: string;
  };
  workshop: {
    mechanics: string[];
    lifts: number;
    openHour: number;
    closeHour: number;
  };
  reminders: {
    ctDays: number;
    serviceDays: number;
    quoteFollowDays: number;
  };
  templates: Record<TemplateId, string>;
}

/* ---------------- Base complète ---------------- */

export interface Db {
  version: 3;
  vehicles: Vehicle[];
  clients: Client[];
  cars: Car[];
  docs: Doc[];
  parts: Part[];
  moves: StockMove[];
  forfaits: Forfait[];
  messages: Message[];
  settings: Settings;
  /** Compteurs de numérotation : « facture-2026 » → 12 */
  counters: Record<string, number>;
  /** Dernière empreinte de la chaîne des documents émis et des encaissements */
  chain: { docs: string; payments: string };
}

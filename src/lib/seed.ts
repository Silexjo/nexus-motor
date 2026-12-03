/**
 * Données de démonstration (entièrement fictives) : clients, véhicules,
 * stock, forfaits, sept mois d'historique de devis et de factures.
 * Les documents sont émis avec les mêmes règles que l'application (numérotation, chaînage, stock).
 */
import { addDays, addMonths, nowStamp } from "./dates";
import {
  addPayment,
  createDoc,
  creditFromInvoice,
  decideQuote,
  emptyCar,
  emptyClient,
  GENESIS,
  invoiceFromQuote,
  issueDoc,
  linesFromForfait,
  lineFromPart,
  logMessage,
  newLine,
  uid,
} from "./engine";
import type { Car, Client, Db, Doc, DocLine, Forfait, Fuel, Part, PayMethod } from "./model";
import { defaultSettings } from "./settings";
import { totals } from "./money";
import type { Task, Vehicle } from "./types";

const T = (t: string, done = false): Task => ({ t, done });

type SeedVehicle = Omit<Vehicle, "log">;

/** Ordres de réparation du jour */
const OR_SEED: SeedVehicle[] = [
  { id: "OR-0201", plate: "GH-482-PL", brand: "Peugeot", model: "3008", year: 2024, color: "#AEB5BD", colorName: "Gris argent", client: "Mme Lefèvre", phone: "06 12 34 56 78", mech: "Karim", pont: 1, stage: "reparation", promised: "17:30", arrival: "08:10", km: 28420, request: "Bruit au freinage, vibrations dans la pédale.", tasks: [T("Plaquettes avant", true), T("Disques avant", true), T("Purge du liquide de frein"), T("Essai routier")], est: 180, spent: 132, slot: [8.5, 12.5], amount: 0 },
  { id: "OR-0202", plate: "AB-123-CD", brand: "Renault", model: "Clio", year: 2017, color: "#EEF0F2", colorName: "Blanc", client: "M. Durand", phone: "06 22 45 18 90", mech: "Julien", pont: 2, stage: "pret", promised: "12:00", arrival: "08:00", km: 84120, request: "Vidange et révision annuelle.", tasks: [T("Vidange + filtre à huile", true), T("Filtre à air", true), T("Contrôle des niveaux", true)], est: 60, spent: 55, slot: [8, 9.5], amount: 0 },
  { id: "OR-0203", plate: "LP-588-DZ", brand: "Volkswagen", model: "Golf", year: 2016, color: "#1F2D4A", colorName: "Bleu nuit", client: "Mme Garnier", phone: "07 81 22 09 14", mech: "Karim", pont: 3, stage: "pieces", promised: "Demain 17:00", arrival: "Hier", km: 121300, request: "Remplacement de la distribution (échéance constructeur).", tasks: [T("Dépose courroie", true), T("Pose kit distribution"), T("Pompe à eau"), T("Essai")], est: 300, spent: 95, block: "Kit distribution : livraison prévue demain 9 h", slot: [13, 17.5], amount: 0 },
  { id: "OR-0204", plate: "FT-305-KM", brand: "Citroën", model: "Berlingo", year: 2015, color: "#EEF0F2", colorName: "Blanc", client: "Boulangerie Martin", phone: "04 90 38 11 20", mech: "Julien", pont: 2, stage: "diagnostic", promised: "16:00", arrival: "09:40", km: 143800, request: "Voyant moteur allumé, perte de puissance.", tasks: [T("Lecture des codes défaut", true), T("Contrôle vanne EGR"), T("Compte rendu au client")], est: 90, spent: 40, slot: [10, 12], amount: 0 },
  { id: "OR-0205", plate: "EV-221-TS", brand: "Tesla", model: "Model 3", year: 2022, color: "#B32B2B", colorName: "Rouge", client: "M. Bernard", phone: "06 70 54 33 01", mech: "Sophie", pont: 1, stage: "accord", promised: "18:00", arrival: "10:15", km: 42500, request: "Pneus usés, géométrie à vérifier.", tasks: [T("Contrôle usure", true), T("Devis 4 pneus 4 saisons", true), T("Montage + équilibrage"), T("Géométrie")], est: 120, spent: 25, block: "Devis envoyé : en attente de réponse", slot: [14, 16], amount: 0 },
  { id: "OR-0206", plate: "DX-904-RA", brand: "Dacia", model: "Duster", year: 2020, color: "#D06A2B", colorName: "Orange", client: "M. Roux", phone: "06 41 77 20 63", mech: "Sophie", pont: 3, stage: "controle", promised: "15:30", arrival: "08:30", km: 58900, request: "Embrayage qui patine.", tasks: [T("Kit embrayage", true), T("Volant moteur", true), T("Essai routier", true)], est: 360, spent: 340, slot: [8.5, 12.8], amount: 0 },
  { id: "OR-0207", plate: "MA-778-VN", brand: "Renault", model: "Master", year: 2018, color: "#EEF0F2", colorName: "Blanc", client: "Transports Simon", phone: "04 90 12 77 45", mech: "Karim", pont: 2, stage: "reparation", promised: "11:00", late: true, urgent: true, arrival: "07:45", km: 212400, request: "Amortisseurs arrière et silentblocs.", tasks: [T("Amortisseurs AR", true), T("Silentblocs"), T("Contrôle train AR")], est: 150, spent: 170, slot: [12.5, 15.5], amount: 0 },
  { id: "OR-0208", plate: "BM-312-TR", brand: "BMW", model: "Série 3 Touring", year: 2018, color: "#1F2328", colorName: "Noir", client: "Mme Petit", phone: "06 03 98 41 72", mech: "Julien", pont: 1, stage: "reception", promised: "Demain 12:00", arrival: "Prévu 16:30", km: 97300, request: "Révision 100 000 km + bruit de train avant.", tasks: [T("État des lieux à l'arrivée"), T("Révision constructeur"), T("Diagnostic train AV")], est: 180, spent: 0, slot: [16.5, 18], amount: 0 },
  { id: "OR-0209", plate: "YR-660-JA", brand: "Toyota", model: "Yaris", year: 2021, color: "#C9B79A", colorName: "Beige", client: "M. Moreau", phone: "06 58 21 44 09", mech: "Sophie", pont: 0, stage: "facturation", promised: "10:00", arrival: "Hier", km: 36200, request: "Contrôle pré-CT.", tasks: [T("Contrôle 133 points", true), T("Ampoule feu stop", true)], est: 45, spent: 40, slot: null, amount: 0 },
  { id: "OR-0210", plate: "RG-417-HB", brand: "Ford", model: "Ranger", year: 2019, color: "#5B636C", colorName: "Gris foncé", client: "EARL Laurent", phone: "06 19 63 27 58", mech: "Karim", pont: 3, stage: "diagnostic", promised: "Demain 10:00", arrival: "11:20", km: 88900, request: "Fumée au démarrage à froid.", tasks: [T("Contrôle injecteurs"), T("Bougies de préchauffage")], est: 120, spent: 15, slot: [17.5, 18], amount: 0 },
  { id: "OR-0211", plate: "KD-731-AM", brand: "Peugeot", model: "208", year: 2021, color: "#E2B53A", colorName: "Jaune", client: "M. Fabre", phone: "06 33 18 52 07", mech: "Julien", pont: 1, stage: "diagnostic", promised: "17:00", arrival: "09:05", km: 28400, request: "Voyant de pression des pneus et bruit de suspension.", tasks: [T("Contrôle des pressions", true), T("Test de suspension AV"), T("Compte rendu au client")], est: 75, spent: 20, slot: [9, 10.5], amount: 0 },
  { id: "OR-0212", plate: "ZP-519-LC", brand: "Alpine", model: "A110", year: 2019, color: "#2F5D9E", colorName: "Bleu", client: "M. Garcia", phone: "06 88 41 07 25", mech: "Sophie", pont: 2, stage: "reparation", promised: "16:30", arrival: "08:40", km: 21700, request: "Révision et changement des plaquettes avant.", tasks: [T("Vidange", true), T("Plaquettes avant"), T("Contrôle des niveaux")], est: 120, spent: 50, slot: [10, 12], amount: 0 },
];

/** Informations complémentaires des clients et véhicules (fictives). */
const EXTRA: Record<string, { email: string; city: string; zip: string; address: string; pro?: boolean; fuel: Fuel; hp: number; fiscal: number; version: string; engine: string; vinPrefix: string }> = {
  "Mme Lefèvre": { email: "c.lefevre@exemple.fr", address: "4 rue des Lilas", zip: "84000", city: "Avignon", fuel: "hybride", hp: 136, fiscal: 7, version: "Hybrid 136 e-DCS6 Allure", engine: "1.2 PureTech hybride", vinPrefix: "VF3M" },
  "M. Durand": { email: "j.durand@exemple.fr", address: "18 chemin du Moulin", zip: "84130", city: "Le Pontet", fuel: "essence", hp: 90, fiscal: 5, version: "IV 0.9 TCe 90 Intens", engine: "0.9 TCe", vinPrefix: "VF15" },
  "Mme Garnier": { email: "m.garnier@exemple.fr", address: "7 place de l'Église", zip: "84300", city: "Cavaillon", fuel: "diesel", hp: 110, fiscal: 6, version: "VII 1.6 TDI 110 Confortline", engine: "1.6 TDI", vinPrefix: "WVWZ" },
  "Boulangerie Martin": { email: "contact@boulangerie-martin.exemple", address: "2 Grand Rue", zip: "84800", city: "L'Isle-sur-la-Sorgue", pro: true, fuel: "diesel", hp: 100, fiscal: 5, version: "II 1.6 HDi 100 Club", engine: "1.6 HDi", vinPrefix: "VF7G" },
  "M. Bernard": { email: "t.bernard@exemple.fr", address: "33 avenue Foch", zip: "84000", city: "Avignon", fuel: "electrique", hp: 283, fiscal: 3, version: "Propulsion", engine: "Électrique", vinPrefix: "LRW3" },
  "M. Roux": { email: "p.roux@exemple.fr", address: "9 impasse des Pins", zip: "84250", city: "Le Thor", fuel: "diesel", hp: 115, fiscal: 6, version: "II 1.5 Blue dCi 115 Prestige", engine: "1.5 Blue dCi", vinPrefix: "UU1H" },
  "Transports Simon": { email: "atelier@transports-simon.exemple", address: "ZA des Écluses", zip: "84130", city: "Le Pontet", pro: true, fuel: "diesel", hp: 145, fiscal: 9, version: "III L2H2 2.3 dCi 145", engine: "2.3 dCi", vinPrefix: "VF1M" },
  "Mme Petit": { email: "a.petit@exemple.fr", address: "15 rue Carnot", zip: "84000", city: "Avignon", fuel: "diesel", hp: 190, fiscal: 10, version: "320d Touring Luxury", engine: "2.0 d", vinPrefix: "WBA8" },
  "M. Moreau": { email: "l.moreau@exemple.fr", address: "6 allée des Cèdres", zip: "84300", city: "Cavaillon", fuel: "hybride", hp: 116, fiscal: 5, version: "IV Hybride 116h Design", engine: "1.5 hybride", vinPrefix: "VNKK" },
  "EARL Laurent": { email: "earl.laurent@exemple.fr", address: "Mas de la Plaine", zip: "84660", city: "Maubec", pro: true, fuel: "diesel", hp: 213, fiscal: 12, version: "Double cabine 2.0 EcoBlue 213 Wildtrak", engine: "2.0 EcoBlue", vinPrefix: "WF0U" },
  "M. Fabre": { email: "n.fabre@exemple.fr", address: "21 boulevard Sixte-Isnard", zip: "84000", city: "Avignon", fuel: "essence", hp: 100, fiscal: 5, version: "II 1.2 PureTech 100 Allure", engine: "1.2 PureTech", vinPrefix: "VR3U" },
  "M. Garcia": { email: "r.garcia@exemple.fr", address: "3 rue Bonneterie", zip: "84000", city: "Avignon", fuel: "essence", hp: 252, fiscal: 14, version: "1.8 252 Légende", engine: "1.8 turbo", vinPrefix: "VFA4" },
};

/** Clients d'historique (sans véhicule à l'atelier aujourd'hui). */
const PAST_CLIENTS: { name: string; phone: string; city: string; zip: string; brand: string; model: string; year: number; plate: string; color: string; colorName: string; fuel: Fuel; pro?: boolean }[] = [
  { name: "Mme Blanc", phone: "06 45 12 78 90", city: "Avignon", zip: "84000", brand: "Renault", model: "Captur", year: 2020, plate: "FK-204-ZB", color: "#B32B2B", colorName: "Rouge", fuel: "essence" },
  { name: "M. Chevalier", phone: "06 71 08 33 52", city: "Morières-lès-Avignon", zip: "84310", brand: "Peugeot", model: "308", year: 2019, plate: "FB-618-QX", color: "#1F2D4A", colorName: "Bleu", fuel: "diesel" },
  { name: "Mme Robin", phone: "07 66 20 41 18", city: "Le Pontet", zip: "84130", brand: "Dacia", model: "Sandero", year: 2022, plate: "GA-337-NC", color: "#AEB5BD", colorName: "Gris", fuel: "essence" },
  { name: "Taxi Provence", phone: "04 90 55 62 10", city: "Avignon", zip: "84000", brand: "Toyota", model: "Corolla", year: 2021, plate: "FY-950-TA", color: "#1F2328", colorName: "Noir", fuel: "hybride", pro: true },
  { name: "M. Henry", phone: "06 09 87 45 21", city: "Sorgues", zip: "84700", brand: "Volkswagen", model: "Polo", year: 2014, plate: "DE-142-RS", color: "#EEF0F2", colorName: "Blanc", fuel: "essence" },
  { name: "Mme Perrin", phone: "06 28 74 10 63", city: "Vedène", zip: "84270", brand: "Citroën", model: "C3", year: 2018, plate: "EQ-771-FD", color: "#E2B53A", colorName: "Jaune", fuel: "essence" },
];

const PARTS: Omit<Part, "id" | "vat">[] = [
  { ref: "HM-5W30-5L", label: "Huile moteur 5W30 C3 (bidon 5 L)", brand: "Lubrisud", category: "Lubrifiants", supplier: "Distri Auto Sud", buyPrice: 24.5, sellPrice: 52, stock: 18, minStock: 6, location: "A1" },
  { ref: "HM-5W30-1L", label: "Huile moteur 5W30 C3 (1 L)", brand: "Lubrisud", category: "Lubrifiants", supplier: "Distri Auto Sud", buyPrice: 5.8, sellPrice: 13.5, stock: 30, minStock: 10, location: "A1" },
  { ref: "FH-1102", label: "Filtre à huile", brand: "Filtrex", category: "Filtration", supplier: "Distri Auto Sud", buyPrice: 4.9, sellPrice: 14.9, stock: 24, minStock: 8, location: "A2" },
  { ref: "FA-2210", label: "Filtre à air", brand: "Filtrex", category: "Filtration", supplier: "Distri Auto Sud", buyPrice: 7.2, sellPrice: 21.9, stock: 14, minStock: 6, location: "A2" },
  { ref: "FHB-3340", label: "Filtre d'habitacle charbon actif", brand: "Filtrex", category: "Filtration", supplier: "Distri Auto Sud", buyPrice: 8.5, sellPrice: 26.9, stock: 9, minStock: 5, location: "A2" },
  { ref: "FG-4415", label: "Filtre à gazole", brand: "Filtrex", category: "Filtration", supplier: "Distri Auto Sud", buyPrice: 11.4, sellPrice: 32.5, stock: 5, minStock: 4, location: "A3" },
  { ref: "PF-AV-208", label: "Jeu de plaquettes avant", brand: "Stopline", category: "Freinage", supplier: "Pièces Pro 84", buyPrice: 22, sellPrice: 59, stock: 7, minStock: 4, location: "B1" },
  { ref: "PF-AR-208", label: "Jeu de plaquettes arrière", brand: "Stopline", category: "Freinage", supplier: "Pièces Pro 84", buyPrice: 18, sellPrice: 48, stock: 3, minStock: 3, location: "B1" },
  { ref: "DF-AV-283", label: "Paire de disques avant ventilés", brand: "Stopline", category: "Freinage", supplier: "Pièces Pro 84", buyPrice: 48, sellPrice: 119, stock: 4, minStock: 2, location: "B2" },
  { ref: "LDF-DOT4", label: "Liquide de frein DOT 4 (1 L)", brand: "Lubrisud", category: "Freinage", supplier: "Distri Auto Sud", buyPrice: 6.1, sellPrice: 15.9, stock: 12, minStock: 4, location: "B3" },
  { ref: "KD-1640", label: "Kit distribution + pompe à eau", brand: "Motorline", category: "Moteur", supplier: "Pièces Pro 84", buyPrice: 148, sellPrice: 289, stock: 1, minStock: 1, location: "C1" },
  { ref: "KE-2230", label: "Kit embrayage 3 pièces", brand: "Motorline", category: "Transmission", supplier: "Pièces Pro 84", buyPrice: 175, sellPrice: 345, stock: 1, minStock: 1, location: "C2" },
  { ref: "BP-0242", label: "Bougie de préchauffage", brand: "Motorline", category: "Allumage", supplier: "Pièces Pro 84", buyPrice: 9.5, sellPrice: 24.9, stock: 8, minStock: 4, location: "C3" },
  { ref: "BA-0071", label: "Bougie d'allumage", brand: "Motorline", category: "Allumage", supplier: "Pièces Pro 84", buyPrice: 5.2, sellPrice: 13.9, stock: 16, minStock: 8, location: "C3" },
  { ref: "BAT-70AH", label: "Batterie 12 V 70 Ah 680 A", brand: "Voltmax", category: "Électricité", supplier: "Distri Auto Sud", buyPrice: 78, sellPrice: 149, stock: 3, minStock: 2, location: "D1" },
  { ref: "AMP-H7", label: "Ampoule H7 12 V 55 W", brand: "Voltmax", category: "Électricité", supplier: "Distri Auto Sud", buyPrice: 3.1, sellPrice: 9.9, stock: 20, minStock: 6, location: "D2" },
  { ref: "AMP-P21", label: "Ampoule P21W", brand: "Voltmax", category: "Électricité", supplier: "Distri Auto Sud", buyPrice: 0.9, sellPrice: 3.5, stock: 40, minStock: 10, location: "D2" },
  { ref: "BEG-650", label: "Balai d'essuie-glace 650 mm", brand: "Clearview", category: "Accessoires", supplier: "Distri Auto Sud", buyPrice: 6.4, sellPrice: 17.9, stock: 10, minStock: 4, location: "D3" },
  { ref: "LR-G12-5L", label: "Liquide de refroidissement (5 L)", brand: "Lubrisud", category: "Lubrifiants", supplier: "Distri Auto Sud", buyPrice: 11.9, sellPrice: 27.5, stock: 7, minStock: 3, location: "A1" },
  { ref: "AMO-AR-MST", label: "Amortisseur arrière utilitaire", brand: "Roadline", category: "Suspension", supplier: "Pièces Pro 84", buyPrice: 54, sellPrice: 112, stock: 2, minStock: 2, location: "E1" },
  { ref: "PN-205-55-16", label: "Pneu 205/55 R16 91V 4 saisons", brand: "Gripline", category: "Pneumatiques", supplier: "Pneus Vaucluse", buyPrice: 58, sellPrice: 99, stock: 8, minStock: 4, location: "F1" },
  { ref: "PN-235-45-18", label: "Pneu 235/45 R18 98W 4 saisons", brand: "Gripline", category: "Pneumatiques", supplier: "Pneus Vaucluse", buyPrice: 92, sellPrice: 159, stock: 4, minStock: 4, location: "F1" },
  { ref: "GAZ-R1234", label: "Gaz de climatisation R1234yf (100 g)", brand: "Coolair", category: "Climatisation", supplier: "Distri Auto Sud", buyPrice: 9, sellPrice: 22, stock: 25, minStock: 10, location: "G1" },
];

/** Petit générateur pseudo-aléatoire déterministe (démo reproductible). */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VIN_CHARS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789";

export function buildDemoDb(on: string): Db {
  const rand = rng(84);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const settings = defaultSettings();
  let db: Db = {
    version: 3,
    vehicles: [],
    clients: [],
    cars: [],
    docs: [],
    parts: [],
    moves: [],
    forfaits: [],
    messages: [],
    settings,
    counters: {},
    chain: { docs: GENESIS, payments: GENESIS },
  };

  const vin = (prefix: string) => prefix + "Z" + Array.from({ length: 12 }, () => pick(VIN_CHARS.split(""))).join("");

  // Stock
  db.parts = PARTS.map((p) => ({ ...p, id: uid("pt"), vat: settings.billing.vatRate }));
  const P = (ref: string) => db.parts.find((p) => p.ref === ref)!;

  // Forfaits
  const mo = (label: string, hours: number): Omit<DocLine, "id"> => ({ kind: "mo", ref: "MO", label, qty: hours, unit: "h", unitPrice: 0, vat: settings.billing.vatRate, discount: 0 });
  const pc = (ref: string, qty: number): Omit<DocLine, "id"> => {
    const p = P(ref);
    return { kind: "piece", ref: p.ref, label: `${p.label} (${p.brand})`, qty, unit: "u", unitPrice: p.sellPrice, vat: p.vat, discount: 0, partId: p.id, buyPrice: p.buyPrice };
  };
  const F = (label: string, category: string, lines: Omit<DocLine, "id">[]): Forfait => ({ id: uid("fft"), label, category, lines });
  db.forfaits = [
    F("Vidange + filtre à huile", "Entretien", [mo("Vidange moteur et remplacement du filtre", 0.5), pc("HM-5W30-5L", 1), pc("FH-1102", 1)]),
    F("Révision complète constructeur", "Entretien", [mo("Révision selon préconisations constructeur", 1.5), pc("HM-5W30-5L", 1), pc("FH-1102", 1), pc("FA-2210", 1), pc("FHB-3340", 1)]),
    F("Plaquettes avant", "Freinage", [mo("Remplacement des plaquettes avant", 0.8), pc("PF-AV-208", 1)]),
    F("Disques et plaquettes avant", "Freinage", [mo("Remplacement disques et plaquettes avant", 1.4), pc("DF-AV-283", 1), pc("PF-AV-208", 1)]),
    F("Purge du liquide de frein", "Freinage", [mo("Purge complète du circuit de freinage", 0.6), pc("LDF-DOT4", 1)]),
    F("Kit distribution", "Moteur", [mo("Remplacement kit distribution et pompe à eau", 3.5), pc("KD-1640", 1), pc("LR-G12-5L", 1)]),
    F("Kit embrayage", "Transmission", [mo("Remplacement du kit embrayage", 5), pc("KE-2230", 1)]),
    F("Recharge climatisation", "Climatisation", [mo("Contrôle d'étanchéité et recharge", 0.7), pc("GAZ-R1234", 5)]),
    F("Pré-contrôle technique", "Contrôle", [mo("Contrôle des points du contrôle technique", 0.6)]),
    F("Géométrie (parallélisme)", "Pneumatiques", [mo("Contrôle et réglage du parallélisme", 0.8)]),
  ];
  const FF = (label: string) => db.forfaits.find((f) => f.label === label)!;

  // Clients et véhicules des ordres du jour
  const cars: Car[] = [];
  const clients: Client[] = [];
  const vehicles: Vehicle[] = [];
  for (const o of OR_SEED) {
    const x = EXTRA[o.client];
    const cli = emptyClient({
      kind: x.pro ? "professionnel" : "particulier",
      name: o.client,
      phone: o.phone,
      email: x.email,
      address: x.address,
      zip: x.zip,
      city: x.city,
      consentSms: rand() > 0.2,
      consentEmail: rand() > 0.3,
      siret: x.pro ? "000 000 000 000" + String(clients.length).padStart(2, "0") : undefined,
      createdAt: addMonths(on, -14) + "T09:00:00.000Z",
    });
    const year = o.year ?? 2018;
    const firstReg = `${year}-${String(1 + Math.floor(rand() * 11)).padStart(2, "0")}-${String(1 + Math.floor(rand() * 27)).padStart(2, "0")}`;
    const ctDays = Math.floor(rand() * 220) - 25;
    const car = emptyCar(cli.id, {
      plate: o.plate,
      vin: vin(x.vinPrefix),
      brand: o.brand,
      model: o.model,
      version: x.version,
      year,
      firstReg,
      fuel: x.fuel,
      hp: x.hp,
      fiscalHp: x.fiscal,
      engine: x.engine,
      gearbox: x.fuel === "electrique" ? "Automatique" : rand() > 0.6 ? "Automatique" : "Manuelle",
      type: o.type,
      color: o.color,
      colorName: o.colorName,
      km: o.km,
      kmDate: on,
      ctDue: Number(on.slice(0, 4)) - year >= 4 ? addDays(on, ctDays) : undefined,
      serviceDue: addDays(on, Math.floor(rand() * 300) - 20),
      serviceKm: Math.ceil((o.km + 2000 + rand() * 14000) / 1000) * 1000,
      tyres: pick(["205/55 R16", "195/65 R15", "225/45 R17", "235/45 R18"]),
      source: "Données de démonstration",
      createdAt: cli.createdAt,
    });
    clients.push(cli);
    cars.push(car);
    vehicles.push({ ...o, clientId: cli.id, carId: car.id, day: on, log: [{ t: o.arrival, m: "Véhicule enregistré" }] });
  }
  for (const p of PAST_CLIENTS) {
    const cli = emptyClient({
      kind: p.pro ? "professionnel" : "particulier",
      name: p.name,
      phone: p.phone,
      email: p.name.toLowerCase().replace(/[^a-z]/g, "") + "@exemple.fr",
      address: `${1 + Math.floor(rand() * 40)} rue de la République`,
      zip: p.zip,
      city: p.city,
      consentSms: true,
      consentEmail: rand() > 0.4,
      createdAt: addMonths(on, -20) + "T09:00:00.000Z",
    });
    const km = 30000 + Math.floor(rand() * 120000);
    const car = emptyCar(cli.id, {
      plate: p.plate,
      vin: vin(pick(["VF1R", "VF3L", "UU1D", "VNKK", "WVWZ", "VF7S"])),
      brand: p.brand,
      model: p.model,
      year: p.year,
      firstReg: `${p.year}-0${1 + Math.floor(rand() * 8)}-1${Math.floor(rand() * 9)}`,
      fuel: p.fuel,
      color: p.color,
      colorName: p.colorName,
      km,
      kmDate: addMonths(on, -2),
      ctDue: addDays(on, Math.floor(rand() * 60) - 5),
      serviceDue: addDays(on, Math.floor(rand() * 80) - 10),
      serviceKm: Math.ceil((km + 5000) / 1000) * 1000,
      source: "Données de démonstration",
      createdAt: cli.createdAt,
    });
    clients.push(cli);
    cars.push(car);
  }
  db = { ...db, clients, cars, vehicles };

  // Historique : 7 mois de factures (émises dans l'ordre chronologique pour la chaîne)
  const history: { date: string; carId: string; clientId: string; forfaits: string[]; km: number }[] = [];
  const pool = ["Vidange + filtre à huile", "Révision complète constructeur", "Plaquettes avant", "Disques et plaquettes avant", "Purge du liquide de frein", "Recharge climatisation", "Pré-contrôle technique", "Géométrie (parallélisme)", "Kit distribution", "Kit embrayage"];
  for (let m = 7; m >= 1; m--) {
    const count = 6 + Math.floor(rand() * 5);
    for (let i = 0; i < count; i++) {
      const car = pick(cars);
      const f = [pick(pool)];
      if (rand() > 0.6) f.push(pick(pool.slice(0, 5)));
      history.push({
        date: addDays(addMonths(on, -m), Math.floor(rand() * 26) - 13),
        carId: car.id,
        clientId: car.clientId,
        forfaits: [...new Set(f)],
        km: Math.max(1000, car.km - m * (800 + Math.floor(rand() * 700))),
      });
    }
  }
  history.sort((a, b) => a.date.localeCompare(b.date));

  const methods: PayMethod[] = ["cb", "cb", "cb", "virement", "cheque", "especes"];
  let n = 0;
  for (const h of history) {
    if (h.date >= on) continue;
    n++;
    const lines = h.forfaits.flatMap((f) => linesFromForfait(db, FF(f)));
    // Une facture sur quatre passe d'abord par un devis accepté
    if (n % 4 === 0) {
      let q;
      [db, q] = createDoc(db, { kind: "devis", clientId: h.clientId, carId: h.carId, km: h.km, date: addDays(h.date, -2), lines });
      db = issueDoc(db, q.id, addDays(h.date, -2));
      let inv;
      [db, inv] = invoiceFromQuote(db, q.id, h.date);
      db = issueDoc(db, inv.id, h.date);
      db = payOrNot(db, inv.id, h.date, n);
    } else {
      let inv;
      [db, inv] = createDoc(db, { kind: "facture", clientId: h.clientId, carId: h.carId, km: h.km, date: h.date, lines });
      db = issueDoc(db, inv.id, h.date);
      db = payOrNot(db, inv.id, h.date, n);
    }
  }

  function payOrNot(d: Db, id: string, date: string, i: number): Db {
    const inv = d.docs.find((x) => x.id === id)!;
    const ttc = totals(inv.lines).ttc;
    const recent = date > addDays(on, -20);
    if (recent && i % 3 === 0) return d; // reste à encaisser
    if (recent && i % 2 === 0) return addPayment(d, id, { amount: Math.floor(ttc / 2), method: "cheque", date, note: "Acompte" });
    return addPayment(d, id, { amount: ttc, method: methods[i % methods.length], date });
  }

  // Un avoir (geste commercial) sur une facture ancienne
  const old = db.docs.find((d) => d.kind === "facture" && d.status === "emis" && d.date < addDays(on, -30) && d.date > addDays(on, -90));
  if (old) {
    let av;
    [db, av] = creditFromInvoice(db, old.id, addDays(old.date, 3));
    db = { ...db, docs: db.docs.map((x) => (x.id === av.id ? { ...x, lines: [{ ...x.lines[0], qty: 1, kind: "divers", ref: "GESTE", label: "Geste commercial (erreur de pièce)", unitPrice: 20, partId: undefined, buyPrice: undefined }] } : x)) };
    db = issueDoc(db, av.id, addDays(old.date, 3));
  }

  // Documents liés aux ordres du jour
  const OR = (id: string) => db.vehicles.find((v) => v.id === id)!;
  const forOr = (id: string, kind: "devis" | "facture", lines: DocLine[], date = on) => {
    const v = OR(id);
    return createDoc(db, { kind, clientId: v.clientId!, carId: v.carId, orId: v.id, km: v.km, date, lines });
  };
  let d: Doc;
  // OR-0201 : devis accepté (freins)
  [db, d] = forOr("OR-0201", "devis", [...linesFromForfait(db, FF("Disques et plaquettes avant")), ...linesFromForfait(db, FF("Purge du liquide de frein"))], addDays(on, -1));
  db = issueDoc(db, d.id, addDays(on, -1));
  db = decideQuote(db, d.id, "accepte");
  // OR-0202 : prêt, facture émise non réglée
  [db, d] = forOr("OR-0202", "facture", [...linesFromForfait(db, FF("Révision complète constructeur"))]);
  db = issueDoc(db, d.id, on);
  // OR-0205 : devis pneus envoyé il y a 4 jours, sans réponse
  [db, d] = forOr("OR-0205", "devis", [lineFromPart(db, P("PN-235-45-18"), 4), newLine(db, { kind: "mo", label: "Montage et équilibrage 4 roues", qty: 1 }), ...linesFromForfait(db, FF("Géométrie (parallélisme)"))], addDays(on, -4));
  db = issueDoc(db, d.id, addDays(on, -4));
  db = { ...db, docs: db.docs.map((x) => (x.id === d.id ? { ...x, sentAt: addDays(on, -4) + "T10:40:00.000Z" } : x)) };
  // OR-0203 : devis distribution accepté
  [db, d] = forOr("OR-0203", "devis", linesFromForfait(db, FF("Kit distribution")), addDays(on, -2));
  db = issueDoc(db, d.id, addDays(on, -2));
  db = decideQuote(db, d.id, "accepte");
  // OR-0209 : facture en brouillon à émettre
  [db, d] = forOr("OR-0209", "facture", [...linesFromForfait(db, FF("Pré-contrôle technique")), lineFromPart(db, P("AMP-P21"), 1)]);
  // OR-0204 : devis en brouillon (diagnostic en cours)
  [db, d] = forOr("OR-0204", "devis", [newLine(db, { kind: "mo", label: "Diagnostic électronique", qty: 1 }), newLine(db, { kind: "mo", label: "Nettoyage vanne EGR", qty: 2 })]);
  // Un devis refusé
  const refused = cars.find((c) => c.plate === "FB-618-QX")!;
  [db, d] = createDoc(db, { kind: "devis", clientId: refused.clientId, carId: refused.id, km: refused.km, date: addDays(on, -12), lines: linesFromForfait(db, FF("Kit embrayage")) });
  db = issueDoc(db, d.id, addDays(on, -12));
  db = decideQuote(db, d.id, "refuse");

  // Montants des OR
  db = {
    ...db,
    vehicles: db.vehicles.map((v) => {
      const doc = db.docs.find((x) => x.id === (v.invoiceId ?? v.quoteId));
      return doc ? { ...v, amount: Math.round(totals(doc.lines).ttc) } : v;
    }),
  };

  // Réapprovisionnement du stock vendu dans l'historique (la démo garde un stock réaliste)
  db = {
    ...db,
    parts: db.parts.map((p) => {
      const ref = PARTS.find((x) => x.ref === p.ref)!;
      return p.stock < ref.stock ? { ...p, stock: p.ref === "PF-AR-208" || p.ref === "AMO-AR-MST" ? ref.minStock - 1 : ref.stock } : p;
    }),
    moves: [
      ...db.parts.filter((p) => p.stock < (PARTS.find((x) => x.ref === p.ref)?.stock ?? 0)).map((p) => ({
        id: uid("mv"),
        partId: p.id,
        date: addDays(on, -3),
        qty: (PARTS.find((x) => x.ref === p.ref)?.stock ?? 0) - p.stock,
        reason: "reception" as const,
        note: "Réception commande fournisseur",
      })),
      ...db.moves,
    ],
  };

  // Quelques messages déjà envoyés
  const durand = clients.find((c) => c.name === "M. Durand")!;
  db = logMessage(db, { date: addDays(on, -30) + "T09:12:00.000Z", clientId: durand.id, channel: "sms", template: "rappel_entretien", body: "Rappel d'entretien envoyé." });
  return { ...db, docs: [...db.docs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)) };
}

/** Compatibilité : liste des ordres de réparation seule. */
export function seedVehicles(): Vehicle[] {
  return OR_SEED.map((v) => ({ ...v, log: [{ t: v.arrival, m: "Véhicule enregistré" }] }));
}

export const seedStamp = nowStamp;

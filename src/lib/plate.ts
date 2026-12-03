/**
 * Identification d'un véhicule par sa plaque : format commun à tous les fournisseurs.
 * Le serveur (route /api/plaque) choisit le fournisseur selon les variables d'environnement ;
 * le navigateur ne voit jamais la clé d'API.
 */
import type { Fuel } from "./model";

export interface PlateResult {
  found: boolean;
  plate: string;
  source: string;
  brand?: string;
  model?: string;
  version?: string;
  vin?: string;
  firstReg?: string;
  fuel?: Fuel;
  fiscalHp?: number;
  hp?: number;
  engine?: string;
  gearbox?: string;
  colorName?: string;
  ktype?: string;
  message?: string;
}

const pick = (obj: unknown, keys: string[]): unknown => {
  // Recherche en profondeur, insensible à la casse, de la première clé trouvée
  const want = keys.map((k) => k.toLowerCase());
  const seen = new Set<unknown>();
  const walk = (o: unknown, depth: number): unknown => {
    if (!o || typeof o !== "object" || seen.has(o) || depth > 5) return undefined;
    seen.add(o);
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (want.includes(k.toLowerCase()) && v !== null && v !== "" && v !== undefined) return v;
    }
    for (const v of Object.values(o as Record<string, unknown>)) {
      const r = walk(v, depth + 1);
      if (r !== undefined) return r;
    }
    return undefined;
  };
  return walk(obj, 0);
};

const text = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  if (typeof v === "string") return v.trim() || undefined;
  if (typeof v === "number") return String(v);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return text(o.CurrentTextValue ?? o.value ?? o.text ?? o.libelle ?? o.label);
  }
  return undefined;
};

const number = (v: unknown) => {
  const t = text(v);
  if (!t) return undefined;
  const n = parseFloat(t.replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : undefined;
};

export function normFuel(v?: string): Fuel | undefined {
  if (!v) return undefined;
  const s = v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/hybr/.test(s)) return "hybride";
  if (/elec|ev\b|bev/.test(s)) return "electrique";
  if (/diesel|gazole|gasoil|go\b/.test(s)) return "diesel";
  if (/gpl|lpg/.test(s)) return "gpl";
  if (/essence|petrol|gasoline|es\b|sp9/.test(s)) return "essence";
  return "autre";
}

/** Date au format AAAA-MM-JJ à partir de « 12/03/2019 », « 2019-03-12T00:00 », « 20190312 »… */
export function normDate(v?: string): string | undefined {
  if (!v) return undefined;
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = v.match(/^(\d{2})[/.-](\d{2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return undefined;
}

const cap = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s);

/** Traduit une réponse JSON quelconque (formats usuels des API plaque) vers PlateResult. */
export function mapProviderJson(json: unknown, plate: string, source: string): PlateResult {
  const brand = text(pick(json, ["CarMake", "make", "marque", "brand", "MakeDescription"]));
  const model = text(pick(json, ["CarModel", "model", "modele", "modèle", "ModelDescription"]));
  const res: PlateResult = {
    found: !!(brand || model),
    plate,
    source,
    brand: brand && brand === brand.toUpperCase() ? brand.split(/\s+/).map(cap).join(" ") : brand,
    model,
    version: text(pick(json, ["Version", "version", "finition", "Description", "libelle_version"])),
    vin: text(pick(json, ["Vin", "vin", "numero_vin", "VehicleIdentificationNumber"])),
    firstReg: normDate(text(pick(json, ["RegistrationDate", "date1erCir", "date_mise_circulation", "date1erCir_fr", "firstRegistration", "DateOfFirstRegistration"]))),
    fuel: normFuel(text(pick(json, ["FuelType", "energie", "carburant", "fuel", "energieNGC"]))),
    fiscalHp: number(pick(json, ["PowerCV", "puisFisc", "puissanceFiscale", "puissance_fiscale", "cv"])),
    hp: number(pick(json, ["PowerHP", "puisFiscReel", "puissance_ch", "horsepower", "Power"])),
    engine: text(pick(json, ["EngineSize", "cylindree", "engine", "moteur"])),
    gearbox: text(pick(json, ["Gearbox", "boite_vitesse", "transmission", "Transmission"])),
    colorName: text(pick(json, ["Colour", "Color", "couleur"])),
    ktype: text(pick(json, ["KType", "ktypnr", "k_type", "ktype"])),
  };
  if (!res.found) res.message = "Plaque inconnue du fournisseur ou réponse illisible.";
  return res;
}

/** Fournisseur de démonstration : uniquement des plaques fictives, aucune donnée réelle. */
export const DEMO_PLATES: Record<string, Omit<PlateResult, "found" | "plate" | "source">> = {
  GT404NX: { brand: "Peugeot", model: "2008", version: "II 1.2 PureTech 130 EAT8 GT", vin: "VR3UHZKXZPJ000123", firstReg: "2023-04-14", fuel: "essence", fiscalHp: 7, hp: 130, engine: "1.2 PureTech", gearbox: "Automatique", colorName: "Gris" },
  HB250RT: { brand: "Renault", model: "Mégane E-Tech", version: "EV60 220 ch Techno", vin: "VF1RCB00Z68000456", firstReg: "2024-01-22", fuel: "electrique", fiscalHp: 3, hp: 220, engine: "Électrique", gearbox: "Automatique", colorName: "Bleu" },
  FZ118DC: { brand: "Dacia", model: "Jogger", version: "1.0 TCe 110 Extreme 7 places", vin: "UU1RJF00Z69000789", firstReg: "2022-06-03", fuel: "essence", fiscalHp: 6, hp: 110, engine: "1.0 TCe", gearbox: "Manuelle", colorName: "Vert" },
  EK733RV: { brand: "Alpine", model: "A110", version: "1.8 300 S", vin: "VFA4FD00Z68000321", firstReg: "2021-09-17", fuel: "essence", fiscalHp: 17, hp: 300, engine: "1.8 turbo", gearbox: "Automatique", colorName: "Bleu" },
  AB123CD: { brand: "Renault", model: "Clio", version: "IV 0.9 TCe 90 Intens", firstReg: "2017-05-02", fuel: "essence", fiscalHp: 5, hp: 90, engine: "0.9 TCe", gearbox: "Manuelle", colorName: "Blanc" },
};

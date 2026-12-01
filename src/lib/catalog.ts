import type { CarType } from "./car-svg";
import { imageKey, imageModels } from "./vehicle-images";

/**
 * Catalogue marque → modèles → type de carrosserie.
 * c citadine · h compacte · b berline · k break · s SUV · x SUV compact
 * m monospace · p coupé · u utilitaire léger · f fourgon · t pick-up
 */
const TCODE: Record<string, CarType> = {
  c: "citadine",
  h: "compacte",
  b: "berline",
  k: "break",
  s: "suv",
  x: "suv-compact",
  m: "monospace",
  p: "coupe",
  u: "utilitaire",
  f: "fourgon",
  t: "pickup",
};

const RAW: Record<string, string> = {
  Renault: "Twingo:c,Clio:c,R5 E-Tech:c,Zoe:c,Mégane:h,Mégane E-Tech:x,Captur:x,Symbioz:x,Arkana:x,Austral:s,Kadjar:s,Koleos:s,Rafale:s,Scénic:m,Espace:m,Talisman:b,Laguna:b,Kangoo:u,Trafic:f,Master:f",
  Peugeot: "106:c,206:c,207:c,208:c,108:c,2008:x,307:h,308:h,308 SW:k,408:b,407:b,508:b,508 SW:k,3008:s,5008:s,Partner:u,Rifter:u,Expert:f,Boxer:f",
  Citroën: "Ami:c,C1:c,C3:c,C3 Aircross:x,C4:h,C4 X:b,C5 X:b,C5 Aircross:s,C4 Picasso:m,Berlingo:u,Jumpy:f,Jumper:f",
  DS: "DS 3:x,DS 4:h,DS 7:s,DS 9:b",
  Dacia: "Spring:c,Sandero:c,Sandero Stepway:x,Logan:b,Duster:x,Bigster:s,Jogger:k,Lodgy:m,Dokker:u",
  Volkswagen: "Up!:c,Polo:c,Golf:h,Golf SW:k,ID.3:h,T-Cross:x,T-Roc:x,Tiguan:s,ID.4:s,Touareg:s,Passat:k,Arteon:b,Touran:m,Caddy:u,Transporter:f,Crafter:f,Amarok:t",
  Toyota: "Aygo X:c,Yaris:c,Yaris Cross:x,Corolla:h,Corolla Touring Sports:k,C-HR:x,RAV4:s,Land Cruiser:s,Prius:b,Proace City:u,Proace:f,Hilux:t",
  Ford: "Fiesta:c,Focus:h,Puma:x,Kuga:s,Mustang Mach-E:s,Mondeo:b,C-Max:m,S-Max:m,Mustang:p,Transit Connect:u,Transit Custom:f,Transit:f,Ranger:t",
  Opel: "Corsa:c,Astra:h,Mokka:x,Crossland:x,Grandland:s,Insignia:b,Meriva:m,Zafira:m,Combo:u,Vivaro:f,Movano:f",
  Fiat: "500:c,Panda:c,Punto:c,Tipo:h,500X:x,600:x,Doblò:u,Fiorino:u,Scudo:f,Ducato:f",
  BMW: "i3:c,Série 1:h,Série 2 Coupé:p,Série 3:b,Série 3 Touring:k,Série 4:p,i4:b,Série 5:b,X1:x,X2:x,X3:s,X5:s,iX:s,Z4:p",
  "Mercedes-Benz": "Classe A:h,Classe B:m,Classe C:b,Classe C Break:k,CLA:b,Classe E:b,GLA:x,EQA:x,GLB:s,GLC:s,GLE:s,Classe G:s,Citan:u,Vito:f,Classe V:f,Sprinter:f",
  Audi: "A1:c,A3:h,A4:b,A4 Avant:k,A5:p,A6:b,A6 Avant:k,Q2:x,Q3:x,Q4 e-tron:s,Q5:s,Q7:s,TT:p,e-tron GT:p",
  Skoda: "Fabia:c,Scala:h,Octavia:b,Octavia Combi:k,Superb:b,Kamiq:x,Karoq:s,Kodiaq:s,Enyaq:s",
  Seat: "Ibiza:c,Leon:h,Arona:x,Ateca:s,Tarraco:s",
  Cupra: "Born:h,Formentor:x,Terramar:s",
  Nissan: "Micra:c,Leaf:h,Juke:x,Qashqai:s,X-Trail:s,NV200:u,Townstar:u,Primastar:f,Navara:t",
  Hyundai: "i10:c,i20:c,i30:h,Bayon:x,Kona:x,Ioniq 5:x,Tucson:s,Santa Fe:s",
  Kia: "Picanto:c,Rio:c,Ceed:h,Ceed SW:k,Stonic:x,Niro:x,XCeed:x,EV6:x,Sportage:s,Sorento:s",
  Tesla: "Model 3:b,Model S:b,Model Y:s,Model X:s",
  Volvo: "EX30:x,XC40:x,XC60:s,XC90:s,S60:b,V60:k,V90:k",
  Mazda: "Mazda2:c,Mazda3:h,CX-30:x,CX-5:s,CX-60:s,MX-5:p",
  Honda: "Jazz:c,Civic:h,HR-V:x,ZR-V:s,CR-V:s",
  Suzuki: "Ignis:c,Swift:c,Jimny:x,Vitara:x,S-Cross:x",
  Mini: "Cooper:c,Clubman:k,Countryman:x",
  Jeep: "Avenger:x,Renegade:x,Compass:s,Wrangler:s,Gladiator:t",
  "Land Rover": "Range Rover Evoque:x,Discovery Sport:s,Discovery:s,Defender:s,Range Rover Sport:s,Range Rover:s",
  Mitsubishi: "Space Star:c,ASX:x,Eclipse Cross:s,Outlander:s,L200:t",
  MG: "MG3:c,MG4:h,ZS:x,HS:s",
  "Alfa Romeo": "Giulietta:h,Junior:x,Tonale:x,Giulia:b,Stelvio:s",
  Porsche: "911:p,Boxster:p,Taycan:b,Panamera:b,Macan:s,Cayenne:s",
  Smart: "Fortwo:c,Forfour:c,#1:x,#3:x",
  Lexus: "UX:x,NX:s,RX:s,ES:b",
  BYD: "Dolphin:h,Atto 3:x,Seal:b,Seal U:s",
  Alpine: "A290:c,A110:p",
  Lancia: "Ypsilon:c",
  Subaru: "XV:x,Forester:s,Outback:k",
  Iveco: "Daily:f",
};

export interface CatalogModel {
  model: string;
  type: CarType;
}

export const CATALOG: Record<string, CatalogModel[]> = Object.fromEntries(
  Object.entries(RAW).map(([brand, list]) => [
    brand,
    list.split(",").map((x) => {
      const i = x.lastIndexOf(":");
      return { model: x.slice(0, i), type: TCODE[x.slice(i + 1)] };
    }),
  ]),
);

export const BRANDS = Object.keys(CATALOG);

export function findType(brand: string, model: string): CarType | null {
  return CATALOG[brand]?.find((m) => m.model === model)?.type ?? null;
}

/** Pastille à initiales (les logos de marque ne sont pas reproduits). */
export function brandMark(brand: string): string {
  const words = brand
    .replace(/[^A-Za-zÀ-ÿ0-9 -]/g, "")
    .split(/[ -]/)
    .filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : brand.slice(0, 2)).toUpperCase();
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export interface ParsedVehicle {
  brand: string | null;
  model: string | null;
  year: number | null;
  phase: number | null;
  type: CarType | null;
}

const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, "1": 1, "2": 2, "3": 3, "4": 4 };

/**
 * Saisie rapide : « Ford Focus phase II 2008 » → Ford · Focus · 2008 · phase 2 · compacte.
 * Tolère accents, casse et ordre approximatif ; ne devine rien si la marque est inconnue.
 */
export function parseQuickEntry(input: string): ParsedVehicle {
  const empty: ParsedVehicle = { brand: null, model: null, year: null, phase: null, type: null };
  let text = norm(input);
  if (!text) return empty;

  let year: number | null = null;
  const ym = text.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
  if (ym) {
    year = Number(ym[1]);
    text = text.replace(ym[0], " ");
  }

  let phase: number | null = null;
  const pm = text.match(/\b(?:phase|ph)\s*(iv|iii|ii|i|[1-4])\b/);
  if (pm) {
    phase = ROMAN[pm[1]] ?? null;
    text = text.replace(pm[0], " ");
  }
  text = text.replace(/\s+/g, " ").trim();

  const brand = BRANDS.find((b) => {
    const nb = norm(b);
    return text === nb || text.startsWith(nb + " ") || text.includes(" " + nb + " ") || text.endsWith(" " + nb);
  });
  if (!brand) return { ...empty, year, phase };

  const rest = text.replace(norm(brand), " ").replace(/\s+/g, " ").trim();
  // catalogue + modèles disponibles uniquement en image (variantes RS, E-Tech, GTi…)
  const known = new Set(CATALOG[brand].map((m) => imageKey(m.model)));
  const extra = imageModels(brand)
    .filter((m) => !known.has(imageKey(m)))
    .map((model) => ({ model, type: null as CarType | null }));
  const candidates: { model: string; type: CarType | null }[] = [...CATALOG[brand], ...extra].sort(
    (a, b) => b.model.length - a.model.length,
  );
  const found = candidates.find((c) => {
    const nm = norm(c.model);
    return rest === nm || rest.startsWith(nm + " ") || rest.includes(" " + nm + " ") || rest.endsWith(" " + nm);
  });
  if (found) return { brand, model: found.model, year, phase, type: found.type };

  // modèle absent du catalogue : on garde ce que la personne a saisi
  const typed = input
    .replace(new RegExp(brand, "i"), "")
    .replace(/\b(19[5-9]\d|20[0-4]\d)\b/, "")
    .replace(/\b(?:phase|ph)\s*(?:iv|iii|ii|i|[1-4])\b/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return { brand, model: typed || null, year, phase, type: null };
}

import { VEHICLE_IMAGES, type VehicleImageEntry } from "./vehicle-images-data";

export { VEHICLE_IMAGES };
export type { VehicleImageEntry };

/** Clé de comparaison : minuscules, sans accents ni séparateurs (« Mégane » = « megane »). */
export const imageKey = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");

/** Marques pour lesquelles des images sont disponibles. */
export const IMAGE_BRANDS = [...new Set(VEHICLE_IMAGES.map((e) => e.brand))];

/** Modèles (variantes comprises) disposant d'au moins une image, pour une marque. */
export function imageModels(brand: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of VEHICLE_IMAGES) {
    if (e.brand !== brand || seen.has(imageKey(e.model))) continue;
    seen.add(imageKey(e.model));
    out.push(e.model);
  }
  return out;
}

/**
 * Cherche l'image d'un véhicule d'après sa marque, son modèle et son année.
 * Plusieurs générations : on retient celle dont l'année de début est la plus proche
 * (sans dépasser l'année du véhicule quand c'est possible). Résultat indicatif.
 */
export function findVehicleImage(
  brand: string,
  model: string,
  year?: number | null,
): VehicleImageEntry | null {
  const mk = imageKey(model);
  if (!mk) return null;
  const list = VEHICLE_IMAGES.filter((e) => e.brand === brand && imageKey(e.model) === mk);
  if (!list.length) return null;
  if (list.length === 1) return list[0];

  const dated = list.filter((e) => e.start !== null) as (VehicleImageEntry & { start: number })[];
  if (!dated.length) return list[list.length - 1];
  const sorted = [...dated].sort((a, b) => a.start - b.start);
  if (!year) return sorted[sorted.length - 1];
  const upTo = sorted.filter((e) => e.start <= year);
  return upTo.length ? upTo[upTo.length - 1] : sorted[0];
}

/** « Peugeot_308_SW_II.png » : nom de fichier tel que fourni. */
export const fileNameOf = (e: VehicleImageEntry) => e.src.split("/").pop() ?? e.src;

/** Libellé affichable : « Clio · génération IV ». */
export const labelOf = (e: VehicleImageEntry) => (e.gen ? `${e.model} ${e.gen}` : e.model);

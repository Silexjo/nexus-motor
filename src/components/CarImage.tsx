import { carSvg } from "@/lib/car-svg";
import { findType } from "@/lib/catalog";
import { findVehicleImage } from "@/lib/vehicle-images";
import type { CarType } from "@/lib/car-svg";
import type { Vehicle } from "@/lib/types";

export function typeOf(v: Pick<Vehicle, "type" | "brand" | "model">): CarType {
  return v.type ?? findType(v.brand, v.model) ?? "compacte";
}

/** Chemin de l'image fournie pour ce véhicule (marque, modèle, année), ou null. */
export function photoOf(v: Pick<Vehicle, "brand" | "model" | "year">): string | null {
  return findVehicleImage(v.brand, v.model, v.year)?.src ?? null;
}

/**
 * Illustration d'un véhicule : image fournie quand elle existe,
 * sinon silhouette SVG à la couleur du véhicule.
 */
export function CarImage({
  type,
  color,
  label,
  photo,
  className = "",
}: {
  type: CarType;
  color: string;
  label?: string;
  photo?: string | null;
  className?: string;
}) {
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt={label ?? ""}
        className={`car car-photo ${className}`}
        width={320}
        height={180}
        loading="lazy"
        decoding="async"
        draggable={false}
      />
    );
  }
  return (
    <span
      className={className}
      style={{ display: "block", width: "100%" }}
      dangerouslySetInnerHTML={{ __html: carSvg(type, color, { label }) }}
    />
  );
}

export function VehicleImage({
  v,
  className = "",
}: {
  v: Pick<Vehicle, "brand" | "model" | "year" | "type" | "color">;
  className?: string;
}) {
  return (
    <CarImage
      type={typeOf(v)}
      color={v.color}
      photo={photoOf(v)}
      label={`${v.brand} ${v.model}${v.year ? ` ${v.year}` : ""}`}
      className={className}
    />
  );
}

"use client";

import { useMemo, useState } from "react";
import { CarImage } from "@/components/CarImage";
import { PageHeader } from "@/components/Shell";
import { parseQuickEntry } from "@/lib/catalog";
import {
  IMAGE_BRANDS,
  VEHICLE_IMAGES,
  fileNameOf,
  findVehicleImage,
  imageKey,
  labelOf,
} from "@/lib/vehicle-images";

export default function GaleriePage() {
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState<string>("");
  const [test, setTest] = useState("Renault Clio V 2021");

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of VEHICLE_IMAGES) c[e.brand] = (c[e.brand] ?? 0) + 1;
    return c;
  }, []);

  const list = useMemo(() => {
    const k = imageKey(q);
    return VEHICLE_IMAGES.filter(
      (e) =>
        (!brand || e.brand === brand) &&
        (!k || imageKey(`${e.brand}${e.model}${e.gen ?? ""}${fileNameOf(e)}`).includes(k)),
    );
  }, [q, brand]);

  // Test de reconnaissance : la saisie rapide retrouve marque / modèle / année, puis l'image.
  const parsed = useMemo(() => parseQuickEntry(test), [test]);
  const match = useMemo(() => {
    if (!parsed.brand || !parsed.model) return null;
    return findVehicleImage(parsed.brand, parsed.model, parsed.year ?? undefined);
  }, [parsed]);

  return (
    <>
      <PageHeader title="Galerie des images véhicules" />
      <div className="pad" style={{ marginTop: 24 }}>
        <section className="card">
          <div className="card-h">
            <h3>Test d&apos;intégration — démo</h3>
          </div>
          <div className="card-b gal-test">
            <p className="gal-note">
              {VEHICLE_IMAGES.length} images ({IMAGE_BRANDS.length} marques). Le nom du fichier donne la marque, le modèle et
              la génération ; l&apos;année du véhicule choisit la bonne génération. Sans image correspondante, la
              silhouette générique est conservée.
            </p>
            <div className="gal-test-row">
              <input
                className="input"
                style={{ maxWidth: 360 }}
                value={test}
                onChange={(e) => setTest(e.target.value)}
                placeholder="Ex. Peugeot 3008 2024, Dacia Duster 2019…"
                aria-label="Saisie rapide de test"
              />
              <span className="tag">
                {parsed.brand ?? "—"} <small>{parsed.model ?? "modèle ?"}</small>
                {parsed.year ? <small>{parsed.year}</small> : null}
              </span>
            </div>
            <div className="gal-test-row">
              {match ? (
                <>
                  <CarImage type="citadine" color="#888" label={labelOf(match)} photo={match.src} />
                  <div>
                    <strong>{match.brand} {labelOf(match)}</strong>
                    <div className="gal-file">{fileNameOf(match)}</div>
                  </div>
                </>
              ) : (
                <span className="gal-note">Aucune image pour cette saisie : silhouette générique utilisée.</span>
              )}
            </div>
          </div>
        </section>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20, alignItems: "center" }}>
          <input
            className="input"
            style={{ maxWidth: 300 }}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher (marque, modèle, fichier)"
            aria-label="Rechercher une image"
          />
          <div className="chips">
            <button className="chip" aria-pressed={!brand} onClick={() => setBrand("")}>
              Toutes ({VEHICLE_IMAGES.length})
            </button>
            {IMAGE_BRANDS.map((b) => (
              <button key={b} className="chip" aria-pressed={brand === b} onClick={() => setBrand(brand === b ? "" : b)}>
                {b} ({counts[b]})
              </button>
            ))}
          </div>
        </div>

        <p className="gal-note" style={{ marginTop: 12 }}>
          Illustrations générées par IA, indicatives : ce ne sont pas des visuels certifiés des modèles ni des finitions.
        </p>

        <div className="gal-grid">
          {list.map((e) => (
            <article key={e.src} className="gal-card">
              <div className="gal-img">
                <CarImage type="citadine" color="#888" label={`${e.brand} ${labelOf(e)}`} photo={e.src} />
              </div>
              <div className="gal-meta">
                <strong>{e.brand} {labelOf(e)}</strong>
                <span>{e.start ? `Depuis ${e.start}` : "Génération non datée"}</span>
                <span className="gal-file">{fileNameOf(e)}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}

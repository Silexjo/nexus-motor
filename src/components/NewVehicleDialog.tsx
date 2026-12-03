"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./Icon";
import { CarImage } from "./CarImage";
import { BRANDS, CATALOG, findType, parseQuickEntry } from "@/lib/catalog";
import { CAR_COLORS, CAR_TYPES } from "@/lib/car-svg";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { findVehicleImage, imageKey, imageModels, labelOf } from "@/lib/vehicle-images";
import { usePlateLookup } from "@/lib/usePlate";
import { findCarByPlate } from "@/lib/engine";

/** Assistant « Nouveau véhicule » avec saisie rapide (ex. « Ford Focus phase II 2008 »). */
export function NewVehicleDialog() {
  const { closeWizard, openVehicle, wizardCarId } = useUi();
  const { addVehicle, notify, db } = useStore();
  const { lookup, busy } = usePlateLookup();
  const known = wizardCarId ? db.cars.find((c) => c.id === wizardCarId) : undefined;
  const knownOwner = known ? db.clients.find((c) => c.id === known.clientId) : undefined;
  const ref = useRef<HTMLDivElement>(null);

  const [quick, setQuick] = useState("");
  const [brand, setBrand] = useState(known?.brand ?? "");
  const [model, setModel] = useState(known?.model ?? "");
  const [year, setYear] = useState<number | undefined>(known?.year);
  const [carId, setCarId] = useState<string | undefined>(known?.id);
  const [clientId, setClientId] = useState<string | undefined>(knownOwner?.id);
  const [extra, setExtra] = useState<{ vin?: string; version?: string; source?: string }>({});
  const [phase, setPhase] = useState<number | undefined>();
  const [color, setColor] = useState<(typeof CAR_COLORS)[number]>(CAR_COLORS.find((c) => c[1] === known?.color) ?? CAR_COLORS[1]);
  const [client, setClient] = useState(knownOwner?.name ?? "");
  const [phone, setPhone] = useState(knownOwner?.phone ?? "");
  const [plate, setPlate] = useState(known?.plate ?? "");
  const [km, setKm] = useState(known ? String(known.km) : "");
  const [request, setRequest] = useState("");
  const [errors, setErrors] = useState<{ vehicle?: string }>({});

  const type = useMemo(() => (brand && model ? findType(brand, model) : null), [brand, model]);
  const shownType = type ?? "compacte";
  const image = useMemo(() => (brand && model ? findVehicleImage(brand, model, year) : null), [brand, model, year]);
  const modelOptions = useMemo(() => {
    const base = (CATALOG[brand] ?? []).map((m) => m.model);
    const known = new Set(base.map(imageKey));
    return [...base, ...imageModels(brand).filter((m) => !known.has(imageKey(m)))];
  }, [brand]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLInputElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeWizard();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [closeWizard]);

  function onQuick(value: string) {
    setQuick(value);
    const p = parseQuickEntry(value);
    if (p.brand) {
      setBrand(p.brand);
      setModel(p.model ?? "");
    }
    setYear(p.year ?? undefined);
    setPhase(p.phase ?? undefined);
  }

  /** Plaque déjà connue : on reprend la fiche et le propriétaire ; sinon on interroge le service d'identification. */
  async function identify() {
    const existing = findCarByPlate(db, plate);
    if (existing) {
      const owner = db.clients.find((c) => c.id === existing.clientId);
      setBrand(existing.brand);
      setModel(existing.model);
      setYear(existing.year);
      setCarId(existing.id);
      setColor(CAR_COLORS.find((c) => c[1] === existing.color) ?? color);
      setKm(String(existing.km));
      if (owner) {
        setClient(owner.name);
        setPhone(owner.phone);
        setClientId(owner.id);
      }
      notify(`Véhicule déjà connu : ${existing.brand} ${existing.model}${owner ? ` de ${owner.name}` : ""}`, "ok");
      return;
    }
    const r = await lookup(plate);
    if (!r.found) return notify(r.message ?? "Plaque non trouvée", "bad");
    const b = BRANDS.find((x) => x.toLowerCase() === (r.brand ?? "").toLowerCase()) ?? r.brand ?? "";
    setBrand(b);
    setModel(r.model ?? "");
    setYear(r.firstReg ? Number(r.firstReg.slice(0, 4)) : undefined);
    setExtra({ vin: r.vin, version: r.version, source: `${r.source} · ${new Date().toLocaleDateString("fr-FR")}` });
    notify(`Identifié : ${r.brand ?? ""} ${r.model ?? ""} ${r.version ?? ""}`.trim(), "ok");
  }

  function onClientName(name: string) {
    setClient(name);
    const c = db.clients.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
    setClientId(c?.id);
    if (c && !phone) setPhone(c.phone);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!brand || !model.trim()) {
      setErrors({ vehicle: "Indiquez la marque et le modèle (la saisie rapide les détecte pour vous)." });
      return;
    }
    const v = addVehicle({
      brand,
      model: model.trim(),
      year,
      phase,
      type: type ?? undefined,
      color: color[1],
      colorName: color[0],
      client,
      phone,
      plate,
      km: Number(km.replace(/\D/g, "")) || 0,
      request,
      clientId,
      carId,
      ...extra,
    });
    notify(`${v.brand} ${v.model} ajouté à l'atelier`, "ok");
    closeWizard();
    openVehicle(v.id);
  }

  return (
    <>
      <button className="scrim" aria-label="Fermer" onClick={closeWizard} />
      <div className="modal" role="dialog" aria-modal="true" aria-label="Nouveau véhicule" ref={ref}>
        <aside className="wz-prev">
          <div>
            <small className="mono muted" style={{ letterSpacing: "0.14em", textTransform: "uppercase", fontSize: 11 }}>
              Aperçu
            </small>
            <h2 style={{ marginTop: 6 }}>{brand ? `${brand} ${model}`.trim() : "Nouveau véhicule"}</h2>
            <p className="sub">
              {brand
                ? `${CAR_TYPES[shownType].label}${year ? ` · ${year}` : ""}${phase ? ` · phase ${phase}` : ""}`
                : "Saisissez le modèle, l'illustration apparaît automatiquement."}
            </p>
          </div>
          <CarImage
            type={shownType}
            color={color[1]}
            photo={image?.src}
            label={brand ? `${brand} ${model}` : "Illustration"}
          />
          <div className="tagrow">
            {brand && <span className="tag">{brand}</span>}
            {year && <span className="tag">{year}</span>}
            {phase && <span className="tag">Phase {phase}</span>}
            {image ? (
              <span className="tag" title="Image fournie, indicative">Image : {labelOf(image)}</span>
            ) : (
              <span className="tag">{color[0]}</span>
            )}
          </div>
        </aside>

        <form className="wz-main" onSubmit={submit} noValidate>
          <div className="wz-head">
            <h2>Réceptionner un véhicule</h2>
            <button type="button" className="icon-btn" onClick={closeWizard} aria-label="Fermer">
              <Icon name="X" size={22} />
            </button>
          </div>

          <div className="wz-body">
            <div className="quick">
              <label className="sr" htmlFor="quick">Saisie rapide</label>
              <div className="sbox">
                <Icon name="Sparkles" size={22} />
                <input
                  id="quick"
                  data-autofocus
                  value={quick}
                  onChange={(e) => onQuick(e.target.value)}
                  placeholder="Ex. : Ford Focus phase II 2008"
                  autoComplete="off"
                />
              </div>
              <div className="det" aria-live="polite">
                {brand ? (
                  <>
                    <span className="tag">{brand}</span>
                    {model && <span className="tag">{model}</span>}
                    {year && <span className="tag"><small>Année</small> {year}</span>}
                    {phase && <span className="tag"><small>Phase</small> {phase}</span>}
                    {type && <span className="tag">{CAR_TYPES[type].label}</span>}
                  </>
                ) : (
                  "Tapez la marque, le modèle, la phase et l'année : tout est reconnu."
                )}
              </div>
            </div>

            <div className="fgrid">
              <div className="field">
                <label htmlFor="brand">Marque</label>
                <select
                  id="brand"
                  className="select"
                  value={brand}
                  onChange={(e) => {
                    setBrand(e.target.value);
                    setModel("");
                  }}
                >
                  <option value="">Choisir…</option>
                  {BRANDS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="model">Modèle</label>
                <input
                  id="model"
                  className="input"
                  list="models"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Ex. : Focus"
                />
                <datalist id="models">
                  {modelOptions.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
              {errors.vehicle && <p className="err s2" role="alert">{errors.vehicle}</p>}
              <div className="field s2">
                <span style={{ fontWeight: 700, fontSize: 13, color: "var(--text-2)" }}>Couleur</span>
                <div className="swatches" role="radiogroup" aria-label="Couleur du véhicule">
                  {CAR_COLORS.map((c) => (
                    <button
                      key={c[0]}
                      type="button"
                      role="radio"
                      aria-checked={color[0] === c[0]}
                      aria-label={c[0]}
                      title={c[0]}
                      className="sw"
                      style={{ background: c[1] }}
                      onClick={() => setColor(c)}
                    />
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="plate">Immatriculation</label>
                <div style={{ display: "flex", gap: 6 }}>
                  <input id="plate" className="input mono" value={plate} onChange={(e) => { setPlate(e.target.value.toUpperCase()); setCarId(undefined); }} placeholder="AB-123-CD" />
                  <button type="button" className="btn btn-secondary" onClick={identify} disabled={busy || plate.replace(/[^A-Za-z0-9]/g, "").length < 5} title="Retrouver le véhicule par sa plaque">
                    <Icon name="ScanSearch" size={18} />
                    {busy ? "…" : "Identifier"}
                  </button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="km">Kilométrage</label>
                <input id="km" className="input" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} placeholder="Ex. : 84 000" />
              </div>
              <div className="field">
                <label htmlFor="client">Client</label>
                <input id="client" className="input" list="client-list" value={client} onChange={(e) => onClientName(e.target.value)} placeholder="Nom ou société" />
                <datalist id="client-list">
                  {db.clients.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
                {clientId && <small className="muted">Client existant : la fiche sera reliée.</small>}
              </div>
              <div className="field">
                <label htmlFor="phone">Téléphone</label>
                <input id="phone" className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="06 00 00 00 00" />
              </div>
              <div className="field s2">
                <label htmlFor="req">Demande du client</label>
                <textarea id="req" className="textarea" value={request} onChange={(e) => setRequest(e.target.value)} placeholder="Ex. : bruit au freinage, vidange…" />
              </div>
            </div>
          </div>

          <div className="wz-foot">
            <button type="button" className="btn btn-ghost" onClick={closeWizard}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary">
              <Icon name="Plus" size={18} />
              Ajouter à l&apos;atelier
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

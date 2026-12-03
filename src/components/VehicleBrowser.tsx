"use client";

import { useMemo, useState } from "react";
import { Icon } from "./Icon";
import { VehicleCard } from "./VehicleCard";
import { PageHeader } from "./Shell";
import { matchesQuery, matchesTile, useStore, type TileId } from "@/lib/store";
import { useUi } from "@/lib/ui";
import type { Vehicle } from "@/lib/types";

const TILES: { id: Exclude<TileId, "all">; label: string; sub: string; icon: string; cls: string }[] = [
  { id: "repair", label: "En réparation", sub: "Sur un pont", icon: "Wrench", cls: "c-blue" },
  { id: "diag", label: "Diagnostic", sub: "En analyse", icon: "Stethoscope", cls: "c-purple" },
  { id: "ready", label: "Prêt à livrer", sub: "À restituer", icon: "KeyRound", cls: "c-green" },
  { id: "urgent", label: "Urgent", sub: "En retard", icon: "TriangleAlert", cls: "c-red" },
  { id: "wait", label: "En attente", sub: "Pièces / accord", icon: "Hourglass", cls: "c-amber" },
];

type SortId = "priority" | "client" | "brand";

function sortVehicles(list: Vehicle[], sort: SortId): Vehicle[] {
  const copy = [...list];
  if (sort === "client") return copy.sort((a, b) => a.client.localeCompare(b.client, "fr"));
  if (sort === "brand") return copy.sort((a, b) => `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`, "fr"));
  const score = (v: Vehicle) => (v.isNew ? 3 : 0) + (v.urgent || v.late ? 2 : 0);
  return copy.map((v, i) => ({ v, i })).sort((a, b) => score(b.v) - score(a.v) || a.i - b.i).map((x) => x.v);
}

export function VehicleBrowser({
  title,
  showDate = false,
  showTiles = true,
}: {
  title: string;
  showDate?: boolean;
  showTiles?: boolean;
}) {
  const { vehicles, settings } = useStore();
  const MECHANICS = settings.workshop.mechanics;
  const { openVehicle, openWizard } = useUi();
  const [q, setQ] = useState("");
  const [tile, setTile] = useState<TileId>("all");
  const [mech, setMech] = useState<string>("all");
  const [sort, setSort] = useState<SortId>("priority");
  const [panel, setPanel] = useState(false);

  const active = vehicles.filter((v) => v.stage !== "cloture");
  const counts = useMemo(
    () => Object.fromEntries(TILES.map((t) => [t.id, active.filter((v) => matchesTile(v, t.id)).length])),
    [active],
  );
  const shown = useMemo(() => {
    const base = vehicles.filter((v) => matchesTile(v, tile) && matchesQuery(v, q) && (mech === "all" || v.mech === mech));
    return sortVehicles(base, sort);
  }, [vehicles, tile, q, mech, sort]);
  const filtering = mech !== "all" || sort !== "priority";

  return (
    <>
      <PageHeader title={title} showDate={showDate} />
      <div className="pad">
        <div className="srow">
          <label className="sbox">
            <span className="sr">Rechercher un véhicule</span>
            <Icon name="Search" size={24} />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Rechercher un véhicule, un client, une plaque…"
              autoComplete="off"
            />
          </label>
          <button className="sbtn" aria-expanded={panel} onClick={() => setPanel((p) => !p)}>
            <Icon name="SlidersHorizontal" size={22} />
            Filtrer
            {filtering && <span className="fdot" />}
          </button>
          <button className="sbtn dark hide-m" onClick={() => openWizard()}>
            <Icon name="Plus" size={22} />
            Nouveau véhicule
          </button>
        </div>

        {panel && (
          <div className="fpanel">
            <div>
              <h3>Mécanicien</h3>
              <div className="chips">
                {["all", ...MECHANICS].map((m) => (
                  <button key={m} className="chip" aria-pressed={mech === m} onClick={() => setMech(m)}>
                    {m === "all" ? "Tous" : m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3>Tri</h3>
              <div className="chips">
                {(
                  [
                    ["priority", "Priorité"],
                    ["client", "Client A→Z"],
                    ["brand", "Marque A→Z"],
                  ] as [SortId, string][]
                ).map(([id, label]) => (
                  <button key={id} className="chip" aria-pressed={sort === id} onClick={() => setSort(id)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {showTiles && (
          <div className="tiles" role="group" aria-label="Filtrer par statut">
            {TILES.map((t) => (
              <button
                key={t.id}
                className={`tile ${t.cls}`}
                aria-pressed={tile === t.id}
                onClick={() => setTile(tile === t.id ? "all" : t.id)}
              >
                <span className="ti">
                  <Icon name={t.icon} size={30} strokeWidth={1.6} />
                </span>
                <span>
                  <span className="tl">
                    {t.label}
                    <small>{t.sub}</small>
                  </span>
                  <span className="tn num">{counts[t.id]}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="listhead">
          <h2>
            Véhicules
            <small>
              {shown.length} affiché{shown.length > 1 ? "s" : ""}
            </small>
          </h2>
          {(tile !== "all" || q || mech !== "all") && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setTile("all");
                setQ("");
                setMech("all");
              }}
            >
              <Icon name="RotateCcw" size={16} />
              Tout afficher
            </button>
          )}
        </div>

        <div className="cgrid">
          {shown.length ? (
            shown.map((v, i) => <VehicleCard key={v.id} v={v} index={i} onOpen={openVehicle} />)
          ) : (
            <div className="empty">
              <Icon name="Search" size={28} />
              <p>Aucun véhicule ne correspond à votre recherche.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

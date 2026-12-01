"use client";

import { Icon } from "./Icon";
import { VehicleImage } from "./CarImage";
import { brandMark } from "@/lib/catalog";
import { STAGE } from "@/lib/stages";
import type { Vehicle } from "@/lib/types";

const isCompany = (name: string) =>
  /^(sarl|eurl|earl|sas|boulangerie|transports?|ets|société|entreprise)\b/i.test(name) ||
  /\b(sarl|sas|earl|eurl)\b/i.test(name) ||
  name.startsWith("Boulangerie") ||
  name.startsWith("Transports");

export function StatusPill({ v }: { v: Vehicle }) {
  const s = STAGE[v.stage];
  return (
    <span className={`sp ${s.tone}`}>
      <Icon name={s.icon} size={17} strokeWidth={2.2} />
      {s.label}
    </span>
  );
}

export function VehicleCard({ v, onOpen, index = 0 }: { v: Vehicle; onOpen: (id: string) => void; index?: number }) {
  const urgent = v.urgent || v.late;
  return (
    <button
      type="button"
      className={`hc ${v.isNew ? "new" : ""}`}
      onClick={() => onOpen(v.id)}
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      aria-label={`${v.brand} ${v.model}, ${v.client}, ${STAGE[v.stage].label}. Ouvrir la fiche`}
    >
      <div className="hc-img">
        <VehicleImage v={v} />
      </div>
      <div className="hc-info">
        <div className="hc-h">
          <span className="bm" aria-hidden="true">
            {brandMark(v.brand)}
          </span>
          <h3>
            {v.brand} {v.model}
          </h3>
        </div>
        <span className="chev" aria-hidden="true">
          <Icon name="ChevronRight" size={18} />
        </span>
        <div className="hc-r">
          <span>
            <Icon name={isCompany(v.client) ? "Car" : "UserRound"} size={18} />
            {v.client}
          </span>
        </div>
        <div className="hc-r">
          <span className="pl3">{v.plate}</span>
        </div>
        <div className="hc-r" style={{ gap: 8 }}>
          <StatusPill v={v} />
          {urgent && (
            <span className="sp red">
              <Icon name="TriangleAlert" size={17} strokeWidth={2.2} />
              Urgent
            </span>
          )}
        </div>
        <div className="hc-r sm">
          <span>
            <Icon name="Calendar" size={16} />
            Dépôt : {v.arrival}
          </span>
          <span>
            <Icon name="Clock" size={16} />
            RDV : {v.promised}
          </span>
        </div>
        <div className="hc-r sm">
          <span>
            <Icon name="Wrench" size={16} />
            {v.tasks[0]?.t ?? v.request}
          </span>
          <span>
            <Icon name="Gauge" size={16} />
            {v.km.toLocaleString("fr-FR")} km
          </span>
        </div>
      </div>
    </button>
  );
}

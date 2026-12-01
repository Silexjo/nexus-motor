"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { canMove, STAGE, type StageId } from "./stages";
import { seedVehicles } from "./seed";
import type { Vehicle } from "./types";
import { findType } from "./catalog";
import type { CarType } from "./car-svg";

const KEY_STATE = "nexus.v2.vehicles";
const KEY_PREFS = "nexus.v1.prefs";

export type ThemePref = "light" | "dark" | "auto";

export interface Prefs {
  theme: ThemePref;
  touch: boolean;
}

export interface NewVehicleInput {
  brand: string;
  model: string;
  year?: number;
  phase?: number;
  type?: CarType;
  color: string;
  colorName: string;
  client: string;
  phone: string;
  plate: string;
  km: number;
  request: string;
}

export interface Toast {
  id: number;
  msg: string;
  kind: "ok" | "bad" | "info";
}

interface Ctx {
  ready: boolean;
  vehicles: Vehicle[];
  prefs: Prefs;
  toasts: Toast[];
  setPrefs: (p: Partial<Prefs>) => void;
  addVehicle: (v: NewVehicleInput) => Vehicle;
  moveStage: (id: string, to: StageId) => void;
  toggleTask: (id: string, index: number) => void;
  resetDemo: () => void;
  notify: (msg: string, kind?: Toast["kind"]) => void;
}

const StoreCtx = createContext<Ctx | null>(null);

const now = () =>
  new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage indisponible : l'appli continue en mémoire */
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => seedVehicles());
  const [prefs, setPrefsState] = useState<Prefs>({ theme: "light", touch: false });
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Chargement depuis le navigateur (après l'hydratation, pour éviter tout décalage serveur/client)
  useEffect(() => {
    const saved = readJson<Vehicle[]>(KEY_STATE);
    if (Array.isArray(saved) && saved.length) setVehicles(saved);
    const p = readJson<Prefs>(KEY_PREFS);
    if (p) setPrefsState({ theme: p.theme ?? "light", touch: !!p.touch });
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) writeJson(KEY_STATE, vehicles);
  }, [vehicles, ready]);

  // Thème et mode tactile appliqués sur <html>
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = prefs.theme === "dark" || (prefs.theme === "auto" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.documentElement.dataset.touch = prefs.touch ? "on" : "off";
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [prefs]);

  const notify = useCallback((msg: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setPrefsState((cur) => {
      const next = { ...cur, ...p };
      writeJson(KEY_PREFS, next);
      return next;
    });
  }, []);

  const addVehicle = useCallback((input: NewVehicleInput): Vehicle => {
    const type = input.type ?? findType(input.brand, input.model) ?? undefined;
    const v: Vehicle = {
      id: "OR-" + String(Math.floor(Date.now() / 1000) % 10000).padStart(4, "0"),
      plate: input.plate.trim().toUpperCase() || "—",
      brand: input.brand,
      model: input.model,
      year: input.year,
      phase: input.phase,
      type,
      color: input.color,
      colorName: input.colorName,
      client: input.client.trim() || "Client à renseigner",
      phone: input.phone.trim() || "—",
      mech: "Karim",
      pont: 0,
      stage: "reception",
      promised: "À fixer",
      arrival: now(),
      km: input.km,
      request: input.request.trim() || "Demande à préciser.",
      tasks: [{ t: "État des lieux à l'arrivée", done: false }],
      est: 60,
      spent: 0,
      slot: null,
      amount: 0,
      isNew: true,
      log: [{ t: now(), m: "Véhicule enregistré" }],
    };
    setVehicles((cur) => [v, ...cur]);
    return v;
  }, []);

  const moveStage = useCallback((id: string, to: StageId): void => {
    setVehicles((cur) =>
      cur.map((v) => {
        if (v.id !== id || !canMove(v.stage, to)) return v;
        return {
          ...v,
          stage: to,
          isNew: false,
          late: to === "reparation" || to === "controle" ? v.late : false,
          log: [{ t: now(), m: `Étape : ${STAGE[to].label}` }, ...v.log],
        };
      }),
    );
  }, []);

  const toggleTask = useCallback((id: string, index: number) => {
    setVehicles((cur) =>
      cur.map((v) =>
        v.id !== id
          ? v
          : {
              ...v,
              tasks: v.tasks.map((t, i) => (i === index ? { ...t, done: !t.done } : t)),
            },
      ),
    );
  }, []);

  const resetDemo = useCallback(() => {
    setVehicles(seedVehicles());
    notify("Données de démonstration réinitialisées", "ok");
  }, [notify]);

  const value = useMemo<Ctx>(
    () => ({ ready, vehicles, prefs, toasts, setPrefs, addVehicle, moveStage, toggleTask, resetDemo, notify }),
    [ready, vehicles, prefs, toasts, setPrefs, addVehicle, moveStage, toggleTask, resetDemo, notify],
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error("useStore doit être utilisé dans <StoreProvider>");
  return ctx;
}

/* ---------- Sélecteurs ---------- */

export type TileId = "all" | "repair" | "diag" | "ready" | "urgent" | "wait";

export const TILE_STAGES: Record<Exclude<TileId, "all" | "urgent">, StageId[]> = {
  repair: ["reparation", "controle"],
  diag: ["diagnostic"],
  ready: ["pret", "facturation"],
  wait: ["accord", "pieces"],
};

export const isActive = (v: Vehicle) => v.stage !== "cloture";

export function matchesTile(v: Vehicle, tile: TileId): boolean {
  if (!isActive(v)) return false;
  if (tile === "all") return true;
  if (tile === "urgent") return !!(v.urgent || v.late);
  return TILE_STAGES[tile].includes(v.stage);
}

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function matchesQuery(v: Vehicle, q: string): boolean {
  const n = norm(q).trim();
  if (!n) return true;
  const hay = norm(`${v.brand} ${v.model} ${v.plate} ${v.client} ${v.id} ${v.request} ${v.year ?? ""}`);
  return n.split(/\s+/).every((w) => hay.includes(w));
}

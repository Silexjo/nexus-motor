"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { canMove, STAGE, type StageId } from "./stages";
import { buildDemoDb } from "./seed";
import type { Vehicle } from "./types";
import { findType } from "./catalog";
import type { CarType } from "./car-svg";
import type { Car, Client, Db, Doc, Forfait, ID, Message, Part, PayMethod, Settings } from "./model";
import {
  addPayment,
  byId,
  creditFromInvoice,
  createDoc,
  decideQuote,
  deleteClient,
  deleteDraft,
  emptyCar,
  emptyClient,
  findCarByPlate,
  findClientByName,
  fmtPlate,
  GENESIS,
  invoiceFromQuote,
  issueDoc,
  logMessage,
  RuleError,
  stockMove,
  updateDraft,
  upsert,
  type NewDocInput,
} from "./engine";
import { mergeSettings } from "./settings";
import { nowTime, today } from "./dates";

const KEY_DB = "nexus.v3.db";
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
  clientId?: ID;
  carId?: ID;
  vin?: string;
  version?: string;
  source?: string;
}

export interface Toast {
  id: number;
  msg: string;
  kind: "ok" | "bad" | "info";
}

const EMPTY_DB = (): Db => ({
  version: 3,
  vehicles: [],
  clients: [],
  cars: [],
  docs: [],
  parts: [],
  moves: [],
  forfaits: [],
  messages: [],
  settings: mergeSettings(undefined),
  counters: {},
  chain: { docs: GENESIS, payments: GENESIS },
});

interface Ctx {
  ready: boolean;
  db: Db;
  vehicles: Vehicle[];
  settings: Settings;
  prefs: Prefs;
  toasts: Toast[];
  setPrefs: (p: Partial<Prefs>) => void;
  notify: (msg: string, kind?: Toast["kind"]) => void;
  /** Applique une transformation ; renvoie false et affiche l'erreur métier en cas de refus. */
  run: (fn: (db: Db) => Db, ok?: string) => boolean;
  // Atelier
  addVehicle: (v: NewVehicleInput) => Vehicle;
  updateVehicle: (id: ID, patch: Partial<Vehicle>) => void;
  moveStage: (id: string, to: StageId) => void;
  toggleTask: (id: string, index: number) => void;
  // Clients et véhicules
  saveClient: (c: Client) => void;
  removeClient: (id: ID) => boolean;
  saveCar: (c: Car) => void;
  removeCar: (id: ID) => boolean;
  // Documents
  newDoc: (input: Omit<NewDocInput, "date"> & { date?: string }) => ID | null;
  saveDraft: (id: ID, patch: Partial<Doc>) => void;
  issue: (id: ID) => boolean;
  removeDraft: (id: ID) => boolean;
  decide: (id: ID, d: "accepte" | "refuse") => void;
  toInvoice: (quoteId: ID) => ID | null;
  toCredit: (invoiceId: ID) => ID | null;
  pay: (invoiceId: ID, p: { amount: number; method: PayMethod; date: string; note?: string }) => boolean;
  // Stock
  savePart: (p: Part) => void;
  removePart: (id: ID) => void;
  moveStock: (partId: ID, qty: number, reason: "reception" | "ajustement", note?: string, buyPrice?: number) => void;
  saveForfait: (f: Forfait) => void;
  removeForfait: (id: ID) => void;
  // Communication
  logMsg: (m: Omit<Message, "id">) => void;
  // Paramètres et données
  saveSettings: (s: Settings) => void;
  exportData: () => string;
  importData: (json: string) => boolean;
  resetDemo: () => void;
  startEmpty: () => void;
}

const StoreCtx = createContext<Ctx | null>(null);

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function normalizeDb(raw: Partial<Db>): Db {
  const e = EMPTY_DB();
  return {
    ...e,
    ...raw,
    version: 3,
    settings: mergeSettings(raw.settings),
    counters: raw.counters ?? {},
    chain: raw.chain ?? e.chain,
  } as Db;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [db, setDb] = useState<Db>(EMPTY_DB);
  const [prefs, setPrefsState] = useState<Prefs>({ theme: "light", touch: false });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dbRef = useRef(db);
  dbRef.current = db;
  const warned = useRef(false);

  const notify = useCallback((msg: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  // Chargement après l'hydratation (les données vivent dans le navigateur)
  useEffect(() => {
    const saved = readJson<Partial<Db>>(KEY_DB);
    setDb(saved && saved.version === 3 ? normalizeDb(saved) : buildDemoDb(today()));
    const p = readJson<Prefs>(KEY_PREFS);
    if (p) setPrefsState({ theme: p.theme ?? "light", touch: !!p.touch });
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!writeJson(KEY_DB, db) && !warned.current) {
      warned.current = true;
      notify("Enregistrement impossible : stockage du navigateur plein ou désactivé. Exportez vos données.", "bad");
    }
  }, [db, ready, notify]);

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

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setPrefsState((cur) => {
      const next = { ...cur, ...p };
      writeJson(KEY_PREFS, next);
      return next;
    });
  }, []);

  /** Exécute une règle métier de façon synchrone (pour pouvoir renvoyer un identifiant). */
  const run = useCallback(
    (fn: (d: Db) => Db, ok?: string) => {
      try {
        const next = fn(dbRef.current);
        dbRef.current = next;
        setDb(next);
        if (ok) notify(ok, "ok");
        return true;
      } catch (e) {
        notify(e instanceof RuleError ? e.message : "Action impossible : " + String((e as Error)?.message ?? e), "bad");
        return false;
      }
    },
    [notify],
  );

  /* ---------- Atelier ---------- */

  const addVehicle = useCallback(
    (input: NewVehicleInput): Vehicle => {
      const cur = dbRef.current;
      const type = input.type ?? findType(input.brand, input.model) ?? undefined;
      const plate = input.plate.trim() ? fmtPlate(input.plate) : "—";
      let client = byId(cur.clients, input.clientId) ?? findClientByName(cur, input.client);
      const newClient = !client;
      if (!client)
        client = emptyClient({ name: input.client.trim() || "Client à renseigner", phone: input.phone.trim() });
      else if (input.phone.trim() && !client.phone) client = { ...client, phone: input.phone.trim() };
      let car = byId(cur.cars, input.carId) ?? (plate !== "—" ? findCarByPlate(cur, plate) : undefined);
      if (!car)
        car = emptyCar(client.id, {
          plate,
          brand: input.brand,
          model: input.model,
          year: input.year,
          type,
          color: input.color,
          colorName: input.colorName,
          km: input.km,
          kmDate: today(),
          vin: input.vin ?? "",
          version: input.version ?? "",
          source: input.source ?? "Saisie manuelle",
        });
      else car = { ...car, km: Math.max(car.km, input.km || 0), kmDate: today(), clientId: car.clientId || client.id };
      const t = nowTime();
      const n = cur.vehicles.reduce((m, v) => Math.max(m, Number(v.id.replace(/\D/g, "")) || 0), 200) + 1;
      const v: Vehicle = {
        id: "OR-" + String(n).padStart(4, "0"),
        plate,
        brand: input.brand,
        model: input.model,
        year: input.year,
        phase: input.phase,
        type,
        color: input.color,
        colorName: input.colorName,
        client: client.name,
        phone: client.phone || "—",
        mech: cur.settings.workshop.mechanics[0] ?? "—",
        pont: 0,
        stage: "reception",
        promised: "À fixer",
        arrival: t,
        km: input.km,
        request: input.request.trim() || "Demande à préciser.",
        tasks: [{ t: "État des lieux à l'arrivée", done: false }],
        est: 60,
        spent: 0,
        slot: null,
        amount: 0,
        isNew: true,
        log: [{ t, m: "Véhicule enregistré" }],
        clientId: client.id,
        carId: car.id,
        day: today(),
      };
      const next: Db = {
        ...cur,
        clients: newClient ? [client, ...cur.clients] : upsert(cur.clients, client),
        cars: upsert(cur.cars, car),
        vehicles: [v, ...cur.vehicles],
      };
      dbRef.current = next;
      setDb(next);
      return v;
    },
    [],
  );

  const updateVehicle = useCallback(
    (id: ID, patch: Partial<Vehicle>) => run((d) => ({ ...d, vehicles: d.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)) })),
    [run],
  );

  const moveStage = useCallback(
    (id: string, to: StageId): void => {
      run((d) => ({
        ...d,
        vehicles: d.vehicles.map((v) => {
          if (v.id !== id || !canMove(v.stage, to)) return v;
          return {
            ...v,
            stage: to,
            isNew: false,
            late: to === "reparation" || to === "controle" ? v.late : false,
            log: [{ t: nowTime(), m: `Étape : ${STAGE[to].label}` }, ...v.log],
          };
        }),
        // Le kilométrage relevé à l'atelier met à jour la fiche véhicule
        cars: d.cars.map((c) => {
          const v = d.vehicles.find((x) => x.id === id);
          return v && v.carId === c.id && v.km > c.km ? { ...c, km: v.km, kmDate: today() } : c;
        }),
      }));
    },
    [run],
  );

  const toggleTask = useCallback(
    (id: string, index: number) =>
      run((d) => ({
        ...d,
        vehicles: d.vehicles.map((v) =>
          v.id !== id ? v : { ...v, tasks: v.tasks.map((t, i) => (i === index ? { ...t, done: !t.done } : t)) },
        ),
      })),
    [run],
  );

  /* ---------- Clients et véhicules ---------- */

  const saveClient = useCallback(
    (c: Client) =>
      run((d) => ({
        ...d,
        clients: upsert(d.clients, c),
        vehicles: d.vehicles.map((v) => (v.clientId === c.id ? { ...v, client: c.name, phone: c.phone || v.phone } : v)),
      })),
    [run],
  );
  const removeClient = useCallback((id: ID) => run((d) => deleteClient(d, id), "Client supprimé"), [run]);

  const saveCar = useCallback(
    (c: Car) =>
      run((d) => ({
        ...d,
        cars: upsert(d.cars, c),
        vehicles: d.vehicles.map((v) =>
          v.carId === c.id ? { ...v, plate: c.plate || v.plate, brand: c.brand || v.brand, model: c.model || v.model, year: c.year ?? v.year } : v,
        ),
      })),
    [run],
  );
  const removeCar = useCallback(
    (id: ID) =>
      run((d) => {
        if (d.docs.some((x) => x.carId === id && x.status !== "brouillon"))
          throw new RuleError("Ce véhicule figure sur des documents émis : il doit être conservé.");
        return { ...d, cars: d.cars.filter((c) => c.id !== id), docs: d.docs.filter((x) => x.carId !== id) };
      }, "Véhicule supprimé"),
    [run],
  );

  /* ---------- Documents ---------- */

  const newDoc = useCallback(
    (input: Omit<NewDocInput, "date"> & { date?: string }) => {
      let id: ID | null = null;
      run((d) => {
        const [next, doc] = createDoc(d, { ...input, date: input.date ?? today() });
        id = doc.id;
        return next;
      });
      return id;
    },
    [run],
  );
  const saveDraft = useCallback((id: ID, patch: Partial<Doc>) => void run((d) => updateDraft(d, id, patch)), [run]);
  const issue = useCallback((id: ID) => run((d) => issueDoc(d, id, today()), "Document émis et numéroté"), [run]);
  const removeDraft = useCallback((id: ID) => run((d) => deleteDraft(d, id), "Brouillon supprimé"), [run]);
  const decide = useCallback(
    (id: ID, dec: "accepte" | "refuse") =>
      void run((d) => {
        let next = decideQuote(d, id, dec);
        const q = byId(next.docs, id);
        if (q?.orId)
          next = {
            ...next,
            vehicles: next.vehicles.map((v) =>
              v.id === q.orId
                ? {
                    ...v,
                    block: dec === "accepte" ? undefined : "Devis refusé par le client",
                    stage: dec === "accepte" && v.stage === "accord" ? "reparation" : v.stage,
                    log: [{ t: nowTime(), m: dec === "accepte" ? `Devis ${q.number} accepté` : `Devis ${q.number} refusé` }, ...v.log],
                  }
                : v,
            ),
          };
        return next;
      }, dec === "accepte" ? "Devis accepté" : "Devis marqué refusé"),
    [run],
  );
  const toInvoice = useCallback(
    (quoteId: ID) => {
      let id: ID | null = null;
      run((d) => {
        const [next, doc] = invoiceFromQuote(d, quoteId, today());
        id = doc.id;
        return next;
      });
      return id;
    },
    [run],
  );
  const toCredit = useCallback(
    (invoiceId: ID) => {
      let id: ID | null = null;
      run((d) => {
        const [next, doc] = creditFromInvoice(d, invoiceId, today());
        id = doc.id;
        return next;
      });
      return id;
    },
    [run],
  );
  const pay = useCallback(
    (invoiceId: ID, p: { amount: number; method: PayMethod; date: string; note?: string }) =>
      run((d) => addPayment(d, invoiceId, p), "Encaissement enregistré"),
    [run],
  );

  /* ---------- Stock ---------- */

  const savePart = useCallback((p: Part) => void run((d) => ({ ...d, parts: upsert(d.parts, p) })), [run]);
  const removePart = useCallback(
    (id: ID) => void run((d) => ({ ...d, parts: d.parts.filter((p) => p.id !== id) }), "Article supprimé du stock"),
    [run],
  );
  const moveStock = useCallback(
    (partId: ID, qty: number, reason: "reception" | "ajustement", note = "", buyPrice?: number) =>
      void run((d) => stockMove(d, partId, qty, reason, today(), note, buyPrice), "Stock mis à jour"),
    [run],
  );
  const saveForfait = useCallback((f: Forfait) => void run((d) => ({ ...d, forfaits: upsert(d.forfaits, f) })), [run]);
  const removeForfait = useCallback(
    (id: ID) => void run((d) => ({ ...d, forfaits: d.forfaits.filter((f) => f.id !== id) })),
    [run],
  );

  const logMsg = useCallback((m: Omit<Message, "id">) => void run((d) => logMessage(d, m)), [run]);

  /* ---------- Paramètres et données ---------- */

  const saveSettings = useCallback((s: Settings) => void run((d) => ({ ...d, settings: s }), "Paramètres enregistrés"), [run]);

  const exportData = useCallback(() => JSON.stringify({ ...dbRef.current, exportedAt: new Date().toISOString() }, null, 2), []);

  const importData = useCallback(
    (json: string) => {
      try {
        const raw = JSON.parse(json) as Partial<Db>;
        if (raw.version !== 3 || !Array.isArray(raw.docs) || !Array.isArray(raw.clients)) {
          notify("Fichier non reconnu : ce n'est pas une sauvegarde NEXUS MOTOR.", "bad");
          return false;
        }
        const next = normalizeDb(raw);
        dbRef.current = next;
        setDb(next);
        notify("Sauvegarde restaurée", "ok");
        return true;
      } catch {
        notify("Fichier illisible (JSON invalide).", "bad");
        return false;
      }
    },
    [notify],
  );

  const resetDemo = useCallback(() => {
    const keep = dbRef.current.settings;
    const next = { ...buildDemoDb(today()), settings: keep };
    dbRef.current = next;
    setDb(next);
    notify("Données de démonstration rechargées (vos paramètres sont conservés)", "ok");
  }, [notify]);

  const startEmpty = useCallback(() => {
    const keep = dbRef.current.settings;
    const demo = buildDemoDb(today());
    const next: Db = { ...EMPTY_DB(), settings: keep, forfaits: demo.forfaits.map((f) => ({ ...f, lines: f.lines.map((l) => ({ ...l, partId: undefined, buyPrice: undefined })) })) };
    dbRef.current = next;
    setDb(next);
    notify("Base vide créée : vous pouvez saisir vos premiers clients", "ok");
  }, [notify]);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      db,
      vehicles: db.vehicles,
      settings: db.settings,
      prefs,
      toasts,
      setPrefs,
      notify,
      run,
      addVehicle,
      updateVehicle,
      moveStage,
      toggleTask,
      saveClient,
      removeClient,
      saveCar,
      removeCar,
      newDoc,
      saveDraft,
      issue,
      removeDraft,
      decide,
      toInvoice,
      toCredit,
      pay,
      savePart,
      removePart,
      moveStock,
      saveForfait,
      removeForfait,
      logMsg,
      saveSettings,
      exportData,
      importData,
      resetDemo,
      startEmpty,
    }),
    [ready, db, prefs, toasts, setPrefs, notify, run, addVehicle, updateVehicle, moveStage, toggleTask, saveClient, removeClient, saveCar, removeCar, newDoc, saveDraft, issue, removeDraft, decide, toInvoice, toCredit, pay, savePart, removePart, moveStock, saveForfait, removeForfait, logMsg, saveSettings, exportData, importData, resetDemo, startEmpty],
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
    .replace(/[̀-ͯ]/g, "");

export function matchesQuery(v: Vehicle, q: string): boolean {
  const n = norm(q).trim();
  if (!n) return true;
  const hay = norm(`${v.brand} ${v.model} ${v.plate} ${v.client} ${v.id} ${v.request} ${v.year ?? ""}`);
  return n.split(/\s+/).every((w) => hay.includes(w));
}

/** Recherche plein texte générique. */
export function matchText(hay: string, q: string) {
  const n = norm(q).trim();
  if (!n) return true;
  const h = norm(hay);
  return n.split(/\s+/).every((w) => h.includes(w));
}

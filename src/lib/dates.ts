/** Dates locales au format AAAA-MM-JJ (pas de décalage de fuseau). */

const pad = (n: number) => String(n).padStart(2, "0");

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const today = () => toISO(new Date());

export const fromISO = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const addDays = (iso: string, n: number) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const addMonths = (iso: string, n: number) => {
  const d = fromISO(iso);
  d.setMonth(d.getMonth() + n);
  return toISO(d);
};

export const daysBetween = (a: string, b: string) =>
  Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);

export const fmtDate = (iso?: string) =>
  iso ? new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(fromISO(iso)) : "—";

export const fmtDateLong = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
        fromISO(iso),
      )
    : "—";

export const monthKey = (iso: string) => iso.slice(0, 7);

export const fmtMonth = (key: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit" }).format(fromISO(key + "-01"));

export const nowTime = () =>
  new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export const nowStamp = () => new Date().toISOString();

import { Badge } from "./kit";
import { daysBetween, fmtDate, today } from "@/lib/dates";

/** Échéance colorée : rouge si dépassée, ambre si proche. */
export function dueBadge(iso: string | undefined, within: number) {
  if (!iso) return null;
  const left = daysBetween(today(), iso);
  if (left < 0) return <Badge tone="red">Dépassé · {fmtDate(iso)}</Badge>;
  if (left <= within) return <Badge tone="amber">{fmtDate(iso)}</Badge>;
  return <span className="muted">{fmtDate(iso)}</span>;
}

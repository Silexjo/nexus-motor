/** Étapes de l'atelier et transitions autorisées (graphe de la phase 04). */

export type StageId =
  | "reception"
  | "diagnostic"
  | "accord"
  | "pieces"
  | "reparation"
  | "controle"
  | "pret"
  | "facturation"
  | "cloture";

export type Tone = "neutral" | "blue" | "purple" | "amber" | "green" | "gray";

export interface Stage {
  id: StageId;
  label: string;
  short: string;
  icon: string;
  tone: Tone;
  idx: number;
}

const S = (
  id: StageId,
  label: string,
  short: string,
  icon: string,
  tone: Tone,
): Omit<Stage, "idx"> => ({ id, label, short, icon, tone });

const LIST = [
  S("reception", "À réceptionner", "Réception", "ClipboardList", "gray"),
  S("diagnostic", "Diagnostic", "Diagnostic", "Stethoscope", "purple"),
  S("accord", "Attente d'accord", "Accord client", "Handshake", "amber"),
  S("pieces", "Attente de pièces", "Pièces", "Package", "amber"),
  S("reparation", "En réparation", "Réparation", "Wrench", "blue"),
  S("controle", "Contrôle final", "Contrôle", "ShieldCheck", "blue"),
  S("pret", "Prêt à livrer", "Prêt", "KeyRound", "green"),
  S("facturation", "Facturation", "Facturation", "Receipt", "green"),
  S("cloture", "Clôturé", "Clôturé", "CircleCheck", "gray"),
];

export const STAGES: Stage[] = LIST.map((s, idx) => ({ ...s, idx }));
export const STAGE: Record<StageId, Stage> = Object.fromEntries(
  STAGES.map((s) => [s.id, s]),
) as Record<StageId, Stage>;

export const EDGES: Record<StageId, StageId[]> = {
  reception: ["diagnostic"],
  diagnostic: ["reparation", "accord", "pieces", "pret"],
  accord: ["reparation", "pieces", "pret", "diagnostic"],
  pieces: ["reparation", "accord"],
  reparation: ["controle", "accord", "pieces"],
  controle: ["pret", "reparation"],
  pret: ["facturation", "reparation"],
  facturation: ["cloture"],
  cloture: [],
};

export function canMove(from: StageId, to: StageId): boolean {
  return EDGES[from].includes(to);
}

/** Groupes de la vue Atelier (colonnes). */
export const GROUPS: { id: string; label: string; stages: StageId[] }[] = [
  { id: "reception", label: "Réception", stages: ["reception"] },
  { id: "diagnostic", label: "Diagnostic", stages: ["diagnostic"] },
  { id: "attente", label: "En attente", stages: ["accord", "pieces"] },
  { id: "reparation", label: "Réparation", stages: ["reparation"] },
  { id: "controle", label: "Contrôle", stages: ["controle"] },
  { id: "pret", label: "Prêt / facturation", stages: ["pret", "facturation"] },
];

export const MECHANICS = ["Karim", "Julien", "Sophie"] as const;

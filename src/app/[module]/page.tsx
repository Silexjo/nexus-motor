import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";

const MODULES: Record<
  string,
  { title: string; lead: string; features: { icon: string; title: string; text: string }[] }
> = {
  pieces: {
    title: "Stock",
    lead: "Pièces, commandes et fournisseurs.",
    features: [
      { icon: "Search", title: "Plaque → modèle", text: "Identifier un véhicule depuis son immatriculation (abonnement requis)." },
      { icon: "Package", title: "Besoins en pièces", text: "Saisir « plaquettes avant » et rattacher le besoin au véhicule et au client." },
      { icon: "Receipt", title: "Comparateur fournisseurs", text: "Prix, stock et délai chez vos comptes fournisseurs, commande après confirmation du total." },
    ],
  },
  facturation: {
    title: "Devis & factures",
    lead: "Devis, factures et relances.",
    features: [
      { icon: "FileText", title: "Devis depuis l'intervention", text: "Chiffrage à partir des travaux de la fiche véhicule." },
      { icon: "Receipt", title: "Facturation", text: "Facture générée à la clôture de l'ordre de réparation." },
    ],
  },
  pilotage: {
    title: "Pilotage",
    lead: "Chiffre d'affaires, marge et activité.",
    features: [
      { icon: "ChartLine", title: "Tableaux de bord", text: "Activité par mécanicien, délais moyens, retards." },
      { icon: "Gauge", title: "Taux d'occupation", text: "Charge des ponts et des mécaniciens sur la semaine." },
    ],
  },
  communication: {
    title: "Communication",
    lead: "Messages et rappels clients.",
    features: [
      { icon: "MessageSquare", title: "Messages clients", text: "Prévenir qu'un véhicule est prêt ou qu'un devis attend sa réponse." },
      { icon: "Bell", title: "Rappels", text: "Révisions, contrôle technique, pneus saisonniers." },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(MODULES).map((module) => ({ module }));
}

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const { module } = await params;
  return { title: MODULES[module]?.title ?? "Module" };
}

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const m = MODULES[module];
  if (!m) notFound();
  return (
    <>
      <PageHeader title={m.title} />
      <div className="pad" style={{ marginTop: 18 }}>
        <p style={{ color: "var(--text-2)", fontSize: 17 }}>{m.lead}</p>
        <div className="notice" style={{ marginTop: 16 }}>
          <Icon name="Info" size={18} />
          <div>Ce module est prévu dans une prochaine phase. Voici ce qu&apos;il contiendra.</div>
        </div>
        <div className="feat-grid">
          {m.features.map((f) => (
            <div className="feat" key={f.title}>
              <span className="fi">
                <Icon name={f.icon} size={20} />
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

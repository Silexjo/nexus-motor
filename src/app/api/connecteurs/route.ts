import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** État des connecteurs (sans jamais exposer de clé). */
export function GET() {
  const plateMode = (process.env.PLATE_PROVIDER ?? "demo").toLowerCase() === "http" ? "http" : "demo";
  return NextResponse.json({
    plate: {
      mode: plateMode,
      name: plateMode === "http" ? process.env.PLATE_PROVIDER_NAME ?? "Fournisseur plaque" : "Démonstration",
      configured: plateMode === "demo" || !!process.env.PLATE_API_URL,
    },
    history: {
      name: process.env.HISTORY_PROVIDER_NAME ?? "carVertical",
      // Modèle d'URL de commande de rapport, ex. lien partenaire avec {vin} ou {plate}
      urlTemplate: process.env.HISTORY_REPORT_URL ?? "",
    },
  });
}

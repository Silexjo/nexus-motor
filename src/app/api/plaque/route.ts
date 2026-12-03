import { NextResponse, type NextRequest } from "next/server";
import { DEMO_PLATES, mapProviderJson, type PlateResult } from "@/lib/plate";

export const dynamic = "force-dynamic";

/**
 * GET /api/plaque?plate=AB-123-CD
 *
 * Variables d'environnement (Vercel → Settings → Environment Variables) :
 * - PLATE_PROVIDER        "demo" (défaut) ou "http"
 * - PLATE_PROVIDER_NAME   nom affiché (ex. « Openapi French Car Check »)
 * - PLATE_API_URL         URL avec {plate}, ex. https://fournisseur.example/FR-car/{plate}
 * - PLATE_API_KEY         clé secrète du fournisseur (jamais envoyée au navigateur)
 * - PLATE_API_AUTH        "bearer" (défaut), "header:Nom-En-Tete" ou "query:nom_parametre"
 */

const cache = new Map<string, { at: number; data: PlateResult }>();
const hits = new Map<string, number[]>();
const DAY = 24 * 3600 * 1000;

const normPlate = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

function limited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 30;
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("plate") ?? "";
  const plate = normPlate(raw);
  if (plate.length < 4 || plate.length > 12)
    return NextResponse.json({ found: false, plate: raw, source: "—", message: "Plaque invalide." } satisfies PlateResult, { status: 400 });

  const provider = (process.env.PLATE_PROVIDER ?? "demo").toLowerCase();

  if (provider !== "http") {
    const d = DEMO_PLATES[plate];
    const res: PlateResult = d
      ? { found: true, plate, source: "Démonstration (données fictives)", ...d }
      : {
          found: false,
          plate,
          source: "Démonstration",
          message:
            "Mode démonstration : seules quelques plaques fictives sont reconnues (GT-404-NX, HB-250-RT, FZ-118-DC, EK-733-RV). Branchez un fournisseur pour les vraies plaques.",
        };
    return NextResponse.json(res);
  }

  // Fournisseur réel : on limite les appels (chaque requête est facturée)
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin")
    return NextResponse.json({ found: false, plate, source: "—", message: "Appel refusé." }, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip))
    return NextResponse.json({ found: false, plate, source: "—", message: "Trop de recherches, réessayez dans quelques minutes." }, { status: 429 });

  const hit = cache.get(plate);
  if (hit && Date.now() - hit.at < DAY) return NextResponse.json(hit.data);

  const urlTpl = process.env.PLATE_API_URL;
  const key = process.env.PLATE_API_KEY ?? "";
  const name = process.env.PLATE_PROVIDER_NAME ?? "Fournisseur plaque";
  if (!urlTpl)
    return NextResponse.json({ found: false, plate, source: name, message: "PLATE_API_URL n'est pas configurée." }, { status: 500 });

  const auth = (process.env.PLATE_API_AUTH ?? "bearer").trim();
  let url = urlTpl.replace("{plate}", encodeURIComponent(plate));
  const headers: Record<string, string> = { Accept: "application/json" };
  if (key) {
    if (auth === "bearer") headers.Authorization = `Bearer ${key}`;
    else if (auth.startsWith("header:")) headers[auth.slice(7)] = key;
    else if (auth.startsWith("query:")) url += (url.includes("?") ? "&" : "?") + `${auth.slice(6)}=${encodeURIComponent(key)}`;
  }

  try {
    const r = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!r.ok)
      return NextResponse.json(
        { found: false, plate, source: name, message: `Le fournisseur a répondu ${r.status}.` } satisfies PlateResult,
        { status: 502 },
      );
    const json = await r.json();
    const data = mapProviderJson(json, plate, name);
    if (data.found) cache.set(plate, { at: Date.now(), data });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ found: false, plate, source: name, message: "Fournisseur injoignable." } satisfies PlateResult, { status: 504 });
  }
}

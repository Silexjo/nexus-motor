"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { darken, onColor, PRODUCT } from "@/lib/settings";
import { reminders } from "@/lib/engine";
import { today } from "@/lib/dates";
import { Icon } from "./Icon";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { NewVehicleDialog } from "./NewVehicleDialog";
import { VehicleSheet } from "./VehicleSheet";

export const NAV_MAIN = [
  { href: "/", label: "Tableau de bord", icon: "LayoutDashboard" },
  { href: "/vehicules", label: "Atelier", icon: "Car" },
  { href: "/planning", label: "Planning", icon: "CalendarDays" },
  { href: "/atelier", label: "Interventions", icon: "Wrench" },
  { href: "/facturation", label: "Devis & factures", icon: "FileText" },
  { href: "/clients", label: "Clients", icon: "UserRound" },
  { href: "/parc", label: "Fiches véhicules", icon: "IdCard" },
] as const;

export const NAV_MORE = [
  { href: "/pieces", label: "Stock & forfaits", icon: "Package" },
  { href: "/communication", label: "Relances & messages", icon: "MessageSquare" },
  { href: "/pilotage", label: "Pilotage", icon: "ChartLine" },
  { href: "/galerie", label: "Galerie images", icon: "Images" },
  { href: "/parametres", label: "Paramètres", icon: "Settings" },
] as const;

const BOTTOM = [
  { href: "/", label: "Accueil", icon: "LayoutDashboard" },
  { href: "/vehicules", label: "Atelier", icon: "Car" },
  { href: "/facturation", label: "Factures", icon: "FileText" },
  { href: "/clients", label: "Clients", icon: "UserRound" },
  { href: "/menu", label: "Plus", icon: "Ellipsis" },
] as const;

export function Logo({ size = 84 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} fill="none" aria-hidden="true">
      <rect x="1.5" y="1.5" width="37" height="37" rx="10" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 29V11l16 18V11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="side" aria-label="Navigation principale">
      <BrandBox />
      <nav className="snav" aria-label="Modules">
        {NAV_MAIN.map((n) => (
          <Link key={n.href} href={n.href} aria-current={isCurrent(pathname, n.href) ? "page" : undefined}>
            <Icon name={n.icon} size={23} strokeWidth={1.6} />
            {n.label}
          </Link>
        ))}
      </nav>
      <nav className="snav small" aria-label="Autres modules">
        {NAV_MORE.map((n) => (
          <Link key={n.href} href={n.href} aria-current={isCurrent(pathname, n.href) ? "page" : undefined}>
            <Icon name={n.icon} size={19} strokeWidth={1.6} />
            {n.label}
          </Link>
        ))}
      </nav>
      <PoweredBy className="side-sig" />
    </aside>
  );
}

function BottomNav() {
  const pathname = usePathname();
  const { openWizard } = useUi();
  return (
    <>
      <nav className="bnav" aria-label="Navigation mobile">
        {BOTTOM.map((n) => (
          <Link key={n.href} href={n.href} aria-current={isCurrent(pathname, n.href) ? "page" : undefined}>
            <Icon name={n.icon} size={24} strokeWidth={1.6} />
            <span>{n.label}</span>
          </Link>
        ))}
      </nav>
      <button className="fab" onClick={() => openWizard()} aria-label="Nouveau véhicule">
        <Icon name="Plus" size={26} />
      </button>
    </>
  );
}

function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <Icon name={t.kind === "ok" ? "CircleCheck" : t.kind === "bad" ? "CircleAlert" : "Info"} />
          <div>{t.msg}</div>
        </div>
      ))}
    </div>
  );
}

export function PageHeader({ title, showDate = false }: { title: string; showDate?: boolean }) {
  const { vehicles, notify, settings, db } = useStore();
  const [date, setDate] = useState("");
  useEffect(() => {
    if (showDate)
      setDate(
        new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
          new Date(),
        ),
      );
  }, [showDate]);
  const late = vehicles.filter((v) => v.stage !== "cloture" && (v.late || v.urgent));
  const todo = db.settings ? reminders(db, today()).length : 0;
  return (
    <header className="top">
      <Link href="/" className="m-logo" aria-label={`${settings.brand.name}, accueil`}>
        <BrandMark size={44} />
      </Link>
      <div className="top-t">
        <h1>{title}</h1>
        {showDate && (
          <p>
            <Icon name="Calendar" size={22} />
            {date || " "}
          </p>
        )}
      </div>
      <div className="top-b">
        <button
          className="sq hide-m"
          aria-label={late.length || todo ? `Alertes : ${late.length} retard(s), ${todo} relance(s)` : "Alertes"}
          onClick={() =>
            notify(
              late.length || todo
                ? [
                    late.length ? `${late.length} véhicule(s) en retard : ${late.map((v) => `${v.brand} ${v.model}`).join(", ")}` : "",
                    todo ? `${todo} relance(s) client à faire (menu Relances & messages)` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "Aucune alerte pour le moment",
              late.length ? "bad" : "info",
            )
          }
        >
          <Icon name="Bell" size={24} />
          {(late.length > 0 || todo > 0) && <span className="rdot" />}
        </button>
        <Link href="/parametres" className="sq" aria-label="Paramètres">
          <Icon name="Settings" size={24} />
        </Link>
      </div>
    </header>
  );
}

export function Footer() {
  const { settings } = useStore();
  return (
    <footer className="foot">
      <span>
        {settings.brand.name} · données enregistrées sur cet appareil
      </span>
      <PoweredBy />
    </footer>
  );
}

/** Mention de l'éditeur (désactivable en marque blanche). */
export function PoweredBy({ className }: { className?: string }) {
  const { settings } = useStore();
  if (!settings.brand.poweredBy) return null;
  return (
    <span className={className}>
      Propulsé par <b>{PRODUCT.name}</b> · {PRODUCT.editor}
    </span>
  );
}

/** Logo du garage, ou monogramme à ses initiales. */
export function BrandMark({ size = 64 }: { size?: number }) {
  const { settings } = useStore();
  const b = settings.brand;
  if (b.logo) return <img src={b.logo} alt={b.name} style={{ maxWidth: size * 1.9, maxHeight: size, objectFit: "contain" }} />;
  return (
    <span className="brand-mono" style={{ width: size, height: size, fontSize: size * 0.34, borderRadius: size * 0.28 }} aria-hidden="true">
      {b.initials || "G"}
    </span>
  );
}

function BrandBox() {
  const { settings } = useStore();
  return (
    <Link href="/" className="brand-box" aria-label={`${settings.brand.name}, tableau de bord`}>
      <BrandMark />
      <span className="brand-name">{settings.brand.name}</span>
      {settings.brand.tagline && <span className="brand-tag">{settings.brand.tagline}</span>}
    </Link>
  );
}

/** Couleurs de la marque appliquées à toute l'interface. */
function BrandTheme() {
  const { settings } = useStore();
  const { primary, accent } = settings.brand;
  const css = useMemo(() => {
    const accentInk = onColor(accent) === "#ffffff" ? accent : darken(accent, 0.42);
    return `html[data-theme="light"]{--ink:${primary};--on-ink:${onColor(primary)};--copper:${accent};--accent-ink:${accentInk};--focus:${accentInk};--accent-soft:color-mix(in srgb, ${accent} 16%, transparent);}
html[data-theme="dark"]{--ink:${accent};--on-ink:${onColor(accent)};--copper:${accent};--accent-ink:${accent};--focus:${accent};--accent-soft:color-mix(in srgb, ${accent} 14%, transparent);}`;
  }, [primary, accent]);
  useEffect(() => {
    document.title = settings.brand.name;
  }, [settings.brand.name]);
  return <style>{css}</style>;
}

export function Shell({ children }: { children: ReactNode }) {
  const { sheetId, wizardOpen } = useUi();
  const { ready } = useStore();
  return (
    <div className="app">
      <BrandTheme />
      <a className="skip" href="#main">
        Aller au contenu
      </a>
      <Sidebar />
      <div className="main">
        <main id="main" className="page" tabIndex={-1}>
          {ready ? children : <div className="loading">Chargement…</div>}
        </main>
        <Footer />
      </div>
      <BottomNav />
      {sheetId && <VehicleSheet />}
      {wizardOpen && <NewVehicleDialog />}
      <Toasts />
    </div>
  );
}

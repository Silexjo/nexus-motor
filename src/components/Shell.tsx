"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import { useStore } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { NewVehicleDialog } from "./NewVehicleDialog";
import { VehicleSheet } from "./VehicleSheet";

export const NAV_MAIN = [
  { href: "/", label: "Tableau de bord", icon: "LayoutDashboard" },
  { href: "/vehicules", label: "Véhicules", icon: "Car" },
  { href: "/planning", label: "Planning", icon: "CalendarDays" },
  { href: "/atelier", label: "Interventions", icon: "Wrench" },
  { href: "/clients", label: "Clients", icon: "UserRound" },
  { href: "/pieces", label: "Stock", icon: "Package" },
] as const;

export const NAV_MORE = [
  { href: "/facturation", label: "Devis & factures", icon: "FileText" },
  { href: "/pilotage", label: "Pilotage", icon: "ChartLine" },
  { href: "/communication", label: "Communication", icon: "MessageSquare" },
  { href: "/galerie", label: "Galerie images", icon: "Camera" },
  { href: "/parametres", label: "Paramètres", icon: "Settings" },
] as const;

const BOTTOM = [
  { href: "/", label: "Tableau de bord", icon: "LayoutDashboard" },
  { href: "/vehicules", label: "Véhicules", icon: "Car" },
  { href: "/planning", label: "Planning", icon: "CalendarDays" },
  { href: "/atelier", label: "Interventions", icon: "Wrench" },
  { href: "/parametres", label: "Plus", icon: "Ellipsis" },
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
      <Link href="/" className="logo" aria-label="NEXUS MOTOR, tableau de bord">
        <Logo />
        <b>NEXUS</b>
        <span>MOTOR</span>
        <i />
      </Link>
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
      <div className="side-sig">
        Conçu et développé par <b>MP Nexus</b>
      </div>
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
      <button className="fab" onClick={openWizard} aria-label="Nouveau véhicule">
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
  const { vehicles, notify } = useStore();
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
  return (
    <header className="top">
      <Link href="/" className="m-logo" aria-label="NEXUS MOTOR">
        <Logo size={44} />
        <b>NEXUS</b>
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
          aria-label={late.length ? `Notifications, ${late.length} urgente(s)` : "Notifications"}
          onClick={() =>
            notify(
              late.length
                ? `${late.length} véhicule(s) en retard : ${late.map((v) => `${v.brand} ${v.model}`).join(", ")}`
                : "Aucune alerte pour le moment",
              late.length ? "bad" : "ok",
            )
          }
        >
          <Icon name="Bell" size={24} />
          {late.length > 0 && <span className="rdot" />}
        </button>
        <Link href="/parametres" className="sq" aria-label="Paramètres">
          <Icon name="Settings" size={24} />
        </Link>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <span>NEXUS MOTOR · version de démonstration · données fictives</span>
      <span>
        Conçu et développé par <b>MP Nexus</b>
      </span>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { sheetId, wizardOpen } = useUi();
  return (
    <div className="app">
      <a className="skip" href="#main">
        Aller au contenu
      </a>
      <Sidebar />
      <div className="main">
        <main id="main" className="page" tabIndex={-1}>
          {children}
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

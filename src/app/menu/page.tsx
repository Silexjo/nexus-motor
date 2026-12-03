"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { NAV_MAIN, NAV_MORE, PageHeader } from "@/components/Shell";

/** Menu complet pour mobile (onglet « Plus »). */
export default function MenuPage() {
  return (
    <>
      <PageHeader title="Menu" />
      <div className="pad mt" style={{ paddingBottom: 40 }}>
        <div className="picker" style={{ maxHeight: "none" }}>
          {[...NAV_MAIN, ...NAV_MORE].map((n) => (
            <Link key={n.href} href={n.href} className="btn btn-secondary" style={{ justifyContent: "flex-start", height: 54, fontSize: 16 }}>
              <Icon name={n.icon} size={22} /> {n.label}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}

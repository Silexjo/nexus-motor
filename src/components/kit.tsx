"use client";

import { cloneElement, isValidElement, useEffect, useId, useRef, type ReactElement, type ReactNode } from "react";
import { Icon } from "./Icon";

/** Fenêtre modale accessible (Échap ferme, focus restitué). */
export function Modal({
  title,
  onClose,
  children,
  footer,
  width = 640,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("input, select, textarea, button:not(.x)");
    (first ?? ref.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <>
      <button className="scrim" aria-label="Fermer" onClick={onClose} />
      <div className="dlg">
        <div
          className="modal-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby={id}
          tabIndex={-1}
          ref={ref}
          style={{ ["--w" as string]: `${width}px` }}
        >
          <div className="modal-h">
            <h2 id={id}>{title}</h2>
            <button className="sq x" onClick={onClose} aria-label="Fermer">
              <Icon name="X" size={20} />
            </button>
          </div>
          <div className="modal-b">{children}</div>
          {footer && <div className="modal-f">{footer}</div>}
        </div>
      </div>
    </>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  const auto = useId();
  const el = isValidElement(children) ? (children as ReactElement<{ id?: string }>) : null;
  const id = el?.props.id ?? auto;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {el ? cloneElement(el, { id }) : children}
      {error ? <span className="err">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Badge({ tone = "gray", children }: { tone?: string; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function Empty({ icon = "Info", children }: { icon?: string; children: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} size={26} />
      <div style={{ marginTop: 8 }}>{children}</div>
    </div>
  );
}

export function Kpi({
  label,
  value,
  sub,
  icon,
  tone,
  href,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: string;
  tone?: "warn" | "bad" | "good";
  href?: string;
}) {
  const body = (
    <>
      <div className="kl">
        {icon && <Icon name={icon} size={16} />}
        {label}
      </div>
      <div className="kv2">{value}</div>
      {sub && <div className="ks">{sub}</div>}
    </>
  );
  return href ? (
    <a className={`kpi ${tone ?? ""}`} href={href}>
      {body}
    </a>
  ) : (
    <div className={`kpi ${tone ?? ""}`}>{body}</div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="search">
      <Icon name="Search" size={18} />
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

/** Champ numérique tolérant la virgule française. */
export function NumInput({
  value,
  onChange,
  step = 0.01,
  min,
  className = "input",
  ariaLabel,
  disabled,
  id,
}: {
  id?: string;
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  return (
    <input
      id={id}
      className={`${className} num-in`}
      inputMode="decimal"
      type="number"
      step={step}
      min={min}
      value={Number.isFinite(value) ? value : 0}
      aria-label={ariaLabel}
      disabled={disabled}
      onChange={(e) => {
        const n = parseFloat(e.target.value.replace(",", "."));
        onChange(Number.isFinite(n) ? n : 0);
      }}
    />
  );
}

/** Téléchargement d'un fichier texte généré dans le navigateur. */
export function download(filename: string, content: string, type = "application/json") {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** CSV au format attendu par Excel français (point-virgule, BOM UTF-8). */
export function toCsv(rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = typeof v === "number" ? String(v).replace(".", ",") : v ?? "";
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
}

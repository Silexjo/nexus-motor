"use client";

import { useCallback, useEffect, useState } from "react";
import type { PlateResult } from "./plate";

export function usePlateLookup() {
  const [busy, setBusy] = useState(false);
  const lookup = useCallback(async (plate: string): Promise<PlateResult> => {
    setBusy(true);
    try {
      const r = await fetch(`/api/plaque?plate=${encodeURIComponent(plate)}`, { cache: "no-store" });
      return (await r.json()) as PlateResult;
    } catch {
      return { found: false, plate, source: "—", message: "Connexion impossible au service d'identification." };
    } finally {
      setBusy(false);
    }
  }, []);
  return { lookup, busy };
}

export interface ConnectorStatus {
  plate: { mode: "demo" | "http"; name: string; configured: boolean };
  history: { name: string; urlTemplate: string };
}

export function useConnectors() {
  const [status, setStatus] = useState<ConnectorStatus | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/connecteurs", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => alive && setStatus(j as ConnectorStatus))
      .catch(() => alive && setStatus(null));
    return () => {
      alive = false;
    };
  }, []);
  return status;
}

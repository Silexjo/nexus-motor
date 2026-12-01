"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface UiCtx {
  sheetId: string | null;
  wizardOpen: boolean;
  openVehicle: (id: string) => void;
  closeVehicle: () => void;
  openWizard: () => void;
  closeWizard: () => void;
}

const Ctx = createContext<UiCtx | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const openVehicle = useCallback((id: string) => setSheetId(id), []);
  const closeVehicle = useCallback(() => setSheetId(null), []);
  const openWizard = useCallback(() => setWizardOpen(true), []);
  const closeWizard = useCallback(() => setWizardOpen(false), []);
  const value = useMemo(
    () => ({ sheetId, wizardOpen, openVehicle, closeVehicle, openWizard, closeWizard }),
    [sheetId, wizardOpen, openVehicle, closeVehicle, openWizard, closeWizard],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUi(): UiCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useUi doit être utilisé dans <UiProvider>");
  return c;
}

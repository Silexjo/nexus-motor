"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface UiCtx {
  sheetId: string | null;
  wizardOpen: boolean;
  /** Fiche véhicule à préremplir dans l'assistant */
  wizardCarId: string | null;
  openVehicle: (id: string) => void;
  closeVehicle: () => void;
  openWizard: (carId?: string) => void;
  closeWizard: () => void;
}

const Ctx = createContext<UiCtx | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardCarId, setWizardCarId] = useState<string | null>(null);
  const openVehicle = useCallback((id: string) => setSheetId(id), []);
  const closeVehicle = useCallback(() => setSheetId(null), []);
  const openWizard = useCallback((carId?: string) => {
    setWizardCarId(typeof carId === "string" ? carId : null);
    setWizardOpen(true);
  }, []);
  const closeWizard = useCallback(() => setWizardOpen(false), []);
  const value = useMemo(
    () => ({ sheetId, wizardOpen, wizardCarId, openVehicle, closeVehicle, openWizard, closeWizard }),
    [sheetId, wizardOpen, wizardCarId, openVehicle, closeVehicle, openWizard, closeWizard],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUi(): UiCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useUi doit être utilisé dans <UiProvider>");
  return c;
}

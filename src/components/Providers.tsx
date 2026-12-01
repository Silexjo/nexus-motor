"use client";

import type { ReactNode } from "react";
import { StoreProvider } from "@/lib/store";
import { UiProvider } from "@/lib/ui";
import { Shell } from "./Shell";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <UiProvider>
        <Shell>{children}</Shell>
      </UiProvider>
    </StoreProvider>
  );
}

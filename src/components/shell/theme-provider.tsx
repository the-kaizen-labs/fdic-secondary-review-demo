"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/** Mount once in the root layout, including sign-in, so the bootstrap script is server-rendered. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}

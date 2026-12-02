"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * Mount once in the root layout, including sign-in, so the bootstrap script is server-rendered. The demo is light only:
 * the FDIC theme (fdic-theme.css) is a light design, so dark mode is switched off rather than half supported.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" forcedTheme="light" enableSystem={false} disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}

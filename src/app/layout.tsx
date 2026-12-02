import type { Metadata } from "next";
import { Merriweather, Source_Sans_3 } from "next/font/google";
import type { ReactNode } from "react";

import { DemoProvider } from "@/components/demo/demo-provider";
import { VersionWatch } from "@/components/demo/version-watch";
import { GuideOverlay } from "@/components/guide/guide-overlay";
import { ThemeProvider } from "@/components/shell/theme-provider";
import { demo } from "@/demo/config";

import "./globals.css";

const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-source-sans", display: "swap" });
const serif = Merriweather({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-merriweather", display: "swap" });

export const metadata: Metadata = {
  title: demo.appName,
  description: `${demo.appName}: a Kaizen Labs prototype for ${demo.customer}`,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${serif.variable}`}>
      <body className="min-h-screen bg-surface-primary text-text-primary antialiased">
        <ThemeProvider>
          <DemoProvider>
            {children}
            <GuideOverlay />
            <VersionWatch />
          </DemoProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

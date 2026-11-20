import type { NextConfig } from "next";

const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  // The template ships its own AGENTS.md; stop Next from regenerating one.
  agentRules: false,
  // `STATIC_EXPORT=1 pnpm build` writes a self-contained static copy to out/ for hosting as a shareable link.
  ...(staticExport ? { output: "export" as const, distDir: ".next-export", images: { unoptimized: true } } : {}),
};

export default nextConfig;

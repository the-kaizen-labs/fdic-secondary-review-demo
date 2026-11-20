import type { NextConfig } from "next";

const staticExport = process.env.STATIC_EXPORT === "1";
// Set BASE_PATH (e.g. /fdic) when the site will be served from a sub-path instead of a domain root.
const basePath = process.env.BASE_PATH || undefined;

const nextConfig: NextConfig = {
  // The template ships its own AGENTS.md; stop Next from regenerating one.
  agentRules: false,
  // `pnpm export` writes a self-contained static site to .next-export/ for any static host.
  ...(staticExport
    ? { output: "export" as const, distDir: ".next-export", trailingSlash: true, images: { unoptimized: true }, basePath }
    : {}),
};

export default nextConfig;

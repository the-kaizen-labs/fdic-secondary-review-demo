import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The template ships its own AGENTS.md; stop Next from regenerating one.
  agentRules: false,
};

export default nextConfig;

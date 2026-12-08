import type { NextConfig } from "next";
const config: NextConfig = {
  transpilePackages: ["@academy/core"],
  devIndicators: false,
};
export default config;

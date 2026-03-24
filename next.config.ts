import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.45.160"],
  serverExternalPackages: ["pdf-parse"],
};

export default nextConfig;

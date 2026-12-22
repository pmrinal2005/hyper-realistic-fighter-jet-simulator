import type { NextConfig } from "next";

// Cross-origin isolation lets the render workers share one copy of the world
// maps (SharedArrayBuffer). Without it the game still runs, on per-worker copies.
const headers = [
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
  { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["ws"],
  async headers() {
    return [{ source: "/:path*", headers }];
  },
};

export default nextConfig;

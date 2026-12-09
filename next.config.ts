import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page reads the signed-in user's session and live database records,
  // so pages render per request (no prerendered shells / component caching).
  cacheComponents: false,
  experimental: {
    // Enables forbidden() and forbidden.tsx for role-based access errors.
    authInterrupts: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

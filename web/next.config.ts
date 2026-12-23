import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is off: the app renders from data in the browser and needs no server caching.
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

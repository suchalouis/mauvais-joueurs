import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Racine du projet explicite : sans ça, Next remonte et peut prendre un package-lock.json d'un dossier parent.
  outputFileTracingRoot: import.meta.dirname,
  cacheComponents: true,
  partialPrefetching: true,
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

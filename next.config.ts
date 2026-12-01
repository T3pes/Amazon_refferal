import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Il vecchio indirizzo (con "amazon" nel nome, non ammesso da Amazon Associates) porta al nuovo
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "amazonrefferal.vercel.app" }],
        destination: "https://dealsforever.vercel.app/:path*",
        permanent: true,
      },
    ];
  },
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

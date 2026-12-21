import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // story pages older than the prerendered window render on demand from the JSON in /data
  outputFileTracingIncludes: {
    "/s/[slug]": ["./data/stories/**", "./data/index.json"],
    "/c/[iso]": ["./data/stories/**", "./data/index.json"],
    "/og/s/[slug]/wide.png": ["./data/stories/**", "./data/index.json", "./assets/fonts/**"],
    "/og/s/[slug]/fc.png": ["./data/stories/**", "./data/index.json", "./assets/fonts/**"],
  },
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;

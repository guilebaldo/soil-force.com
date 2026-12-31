import type { NextConfig } from "next";

const staticPages = [
  "about",
  "contact",
  "services",
  "testimonials",
  "videos",
  "privacy",
];

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/", destination: "/index.html" },
      ...staticPages.map((page) => ({
        source: `/${page}`,
        destination: `/${page}.html`,
      })),
    ];
  },
};

export default nextConfig;
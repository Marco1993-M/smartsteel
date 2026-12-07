/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [{
      source: "/warehouses/cflc",
      destination: "/products/cflc-diy-warehouse-kits",
      permanent: true,
    }];
  },
  images: {
    qualities: [75, 85],
  },
  // Resolve aliases and traced files from the project being built on every host.
  turbopack: {
    root: process.cwd(),
  },
  outputFileTracingIncludes: {
    "/api/estimates/*/pdf": [
      "./node_modules/@sparticuz/chromium/**/*",
    ],
  },
};

export default nextConfig;

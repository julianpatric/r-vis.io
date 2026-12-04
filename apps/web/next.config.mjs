import path from "path";
import { fileURLToPath } from "url";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Monorepo: trace dependencies from the repo root (hoisted node_modules).
  outputFileTracingRoot: path.join(dirname, "../.."),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "cms.r-vis.io" },
    ],
  },
};

export default nextConfig;

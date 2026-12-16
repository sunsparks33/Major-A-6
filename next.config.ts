import type { NextConfig } from "next";

// Local images in public/ are served directly at /images/... and work with next/image.
const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  images: {
    unoptimized: false,
  },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.68.113"],
  experimental: {
    serverActions: {
      bodySizeLimit: "9mb",
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "iwyssbrekhwkjnlagxzc.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      ...(process.env.VERCEL_ENV === "preview" ? [{
        protocol: "https" as const,
        hostname: "smnhoxujttckdvjsrhsz.supabase.co",
        pathname: "/storage/v1/object/public/**",
      }] : []),
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;

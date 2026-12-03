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
      ...((process.env.VERCEL_ENV === "preview" || (process.env.TEAM_CLASH_STAGING_SMOKE === "true" && process.env.NEXT_PUBLIC_SUPABASE_URL === "https://smnhoxujttckdvjsrhsz.supabase.co" && process.env.VERCEL_ENV !== "production")) ? [{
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

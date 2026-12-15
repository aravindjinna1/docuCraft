import type { NextConfig } from "next";
import path from "path";

const appOriginHost = (() => {
  try {
    return process.env.APP_URL ? new URL(process.env.APP_URL).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: [
    "**.run.app",
    "*.run.app",
    "localhost",
    "127.0.0.1",
    ...(appOriginHost ? [appOriginHost] : []),
  ],
  turbopack: {
    root: path.resolve(__dirname, ".."),
  },
};

export default nextConfig;

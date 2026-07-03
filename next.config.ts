import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // nodemailer uses dynamic requires; keep it as a runtime dependency rather
  // than letting webpack bundle it (avoids build breakage, incl. Alpine/Linux).
  serverExternalPackages: ["nodemailer"],
};

export default nextConfig;

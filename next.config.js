/** @type {import('next').NextConfig} */
const devDomains = [process.env.REPLIT_DEV_DOMAIN, ...(process.env.REPLIT_DOMAINS ?? "").split(",")]
  .map((d) => (d ?? "").trim())
  .filter(Boolean);

const nextConfig = {
  // The workspace preview is served through a proxy on a different host.
  allowedDevOrigins: devDomains,
  serverExternalPackages: ["pg"],
  distDir: process.env.NEXT_DIST_DIR || ".next",
};
module.exports = nextConfig;

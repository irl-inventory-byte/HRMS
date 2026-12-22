/** @type {import('next').NextConfig} */
const devDomains = [process.env.REPLIT_DEV_DOMAIN, ...(process.env.REPLIT_DOMAINS ?? "").split(",")]
  .map((d) => (d ?? "").trim())
  .filter(Boolean);

const nextConfig = {
  // The workspace preview is served through a proxy on a different host.
  allowedDevOrigins: devDomains,
  serverExternalPackages: ["pg"],
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    // Reuse a page the user opened in the last 30s instead of refetching it.
    // Saving a form still refreshes the page (actions call revalidatePath).
    staleTimes: { dynamic: 30 },
  },
};
module.exports = nextConfig;

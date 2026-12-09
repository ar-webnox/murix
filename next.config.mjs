const media = ["archive.org", "*.archive.org", "*.jamendo.com", "*.wikimedia.org", "*.freemusicarchive.org", "*.ccmixter.org", "openverse.org", "*.openverse.org"].map((h) => `https://${h}`).join(" ");
const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:", "media-src 'self' blob:", "font-src 'self' data:", `connect-src 'self' ${media}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join("; ");
export const securityHeaders = [
  ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: csp }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];
/** @type {import("next").NextConfig} */
export default { reactStrictMode: true, poweredByHeader: false, async headers() { return [{ source: "/(.*)", headers: securityHeaders }]; } };

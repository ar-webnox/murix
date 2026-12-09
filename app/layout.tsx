import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
const title = "MURIX – Your Music. One Link Away.";
const description = "Discover openly licensed music and save it as clean, tagged MP3, right in your browser. Free, verified and DRM-respecting.";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  title: { default: title, template: "%s · MURIX" }, description, applicationName: "MURIX", keywords: ["MURIX", "free music", "Creative Commons music", "MP3 download"],
  openGraph: { title, description, siteName: "MURIX", type: "website" }, twitter: { card: "summary_large_image", title, description },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#0a0b0d" }, { media: "(prefers-color-scheme: light)", color: "#e8eaed" }] };
// Applies the saved theme before first paint (no flash). Also reads the pre-rename "musio:prefs" key.
const themeScript = `(function(){try{var p=JSON.parse(localStorage.getItem('murix:prefs')||localStorage.getItem('musio:prefs')||'{}');var t=p.theme||'dark';if(t==='system')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}})()`;
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head><body>{children}</body></html>);
}

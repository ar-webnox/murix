import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "MURIX", short_name: "MURIX", description: "Your Music. One Link Away.", start_url: "/", display: "standalone", background_color: "#0a0b0d", theme_color: "#0a0b0d", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }] };
}

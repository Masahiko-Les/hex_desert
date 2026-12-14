import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "砂漠 — 優しさで砂漠を耕す", short_name: "砂漠", lang: "ja", start_url: "/", display: "standalone", background_color: "#F3EDDF", theme_color: "#F3EDDF", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }] };
}

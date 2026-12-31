import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Secret Santa",
    short_name: "Secret Santa",
    description: "Ton tirage, tes messages secrets et tes listes de cadeaux.",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f8fb",
    theme_color: "#dce9f3",
    // Raise v when the drawing changes: an installed app only looks for a new icon at a new address.
    icons: [
      { src: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

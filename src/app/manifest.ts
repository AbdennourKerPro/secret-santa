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
    background_color: "#1c0408",
    theme_color: "#1c0408",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

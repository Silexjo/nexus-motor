import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NEXUS MOTOR",
    short_name: "NEXUS",
    description: "Gestion d'atelier pour garages indépendants",
    start_url: "/",
    display: "standalone",
    background_color: "#fafbfc",
    theme_color: "#172231",
    lang: "fr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}

import type { MetadataRoute } from "next";
import { colors } from "@/design/tokens";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Aangan Haat",
    short_name: "Aangan Haat",
    description: "Classes, food and services from neighbours in Tulip Violet.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: colors.bg,
    theme_color: colors.bg,
    lang: "en-IN",
    categories: ["lifestyle", "shopping", "education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-monochrome-512.png", sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ],
  };
}

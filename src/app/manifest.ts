import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Voyara",
    short_name: "Voyara",
    description: "Traveller safety, bookings and trip planning.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#0066cb",
    background_color: "#f5f5f7",
    icons: [192, 512].map((size) => ({
      src: "/voyara-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
      purpose: "any",
    })),
  };
}

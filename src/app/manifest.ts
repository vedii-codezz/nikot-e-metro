import type { MetadataRoute } from "next";

// Makes the app installable. Colours are the light --bg and --primary tokens (DESIGN §2).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nikot-e-Metro",
    short_name: "Nikot-e-Metro",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f5f1",
    theme_color: "#2f5d50",
    icons: [192, 512].map((size) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
  };
}

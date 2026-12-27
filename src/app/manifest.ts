import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Granaa",
    short_name: "Granaa",
    description: "Controle de gastos, cartões e metas de economia.",
    start_url: "/inicio",
    display: "standalone",
    background_color: "#030c08",
    theme_color: "#030c08",
    lang: "pt-BR",
    icons: [
      // o ?v= muda junto com o desenho: é o que faz o Android trocar o ícone já instalado
      { src: "/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

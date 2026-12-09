import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mauvais Joueurs",
    short_name: "Mauvais Joueurs",
    description: "Jeux de société entre amis : parties et suivi des scores",
    lang: "fr",
    // Les pages sont protégées : sans session, l'app ouverte depuis l'écran d'accueil passe par la connexion.
    start_url: "/groupes",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0a0a",
    theme_color: "#7c3aed",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

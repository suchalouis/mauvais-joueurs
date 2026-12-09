import { ImageResponse } from "next/og";
import { DieArt } from "@/lib/icon-art";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Icône de l'écran d'accueil sur iPhone. */
export default function AppleIcon() {
  return new ImageResponse(<DieArt size={180} />, size);
}

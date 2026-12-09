import { ImageResponse } from "next/og";
import { DieArt } from "@/lib/icon-art";

const SIZES = [192, 512] as const;

/** Icônes de l'app aux tailles demandées par le manifeste (192 et 512 px). */
export function generateImageMetadata() {
  return SIZES.map((size) => ({ id: String(size), size: { width: size, height: size }, contentType: "image/png" }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const size = Number(await id);
  return new ImageResponse(<DieArt size={size} />, { width: size, height: size });
}

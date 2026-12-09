import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/lib/player";
import { isUuid } from "@/lib/group-input";
import { pollWolfView } from "@/lib/wolf";

/**
 * Sondage de la partie : `?v=<version connue>`. Répond `{ unchanged: true }` tant que rien n'a bougé,
 * sinon la vue filtrée pour le joueur connecté.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/parties/[id]/loup-garou">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Partie introuvable." }, { status: 404 });

  const player = await getCurrentPlayer();
  if (!player) return NextResponse.json({ error: "Non connecté." }, { status: 401 });

  const known = Number(new URL(request.url).searchParams.get("v"));
  const result = await pollWolfView(id, player.id, Number.isFinite(known) ? known : -1);
  if (!result) return NextResponse.json({ error: "Partie introuvable." }, { status: 404 });

  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

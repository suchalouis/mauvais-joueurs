import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/lib/player";
import { isUuid } from "@/lib/group-input";
import { pollDiceView } from "@/lib/dice";

/** Sondage de la partie : `?v=<version connue>`. `{ unchanged: true }` tant que rien n'a bougé, sinon la vue du joueur. */
export async function GET(request: Request, ctx: RouteContext<"/api/parties/[id]/des-menteurs">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Partie introuvable." }, { status: 404 });

  const player = await getCurrentPlayer();
  if (!player) return NextResponse.json({ error: "Non connecté." }, { status: 401 });

  const known = Number(new URL(request.url).searchParams.get("v"));
  const result = await pollDiceView(id, player.id, Number.isFinite(known) ? known : -1);
  if (!result) return NextResponse.json({ error: "Partie introuvable." }, { status: 404 });

  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

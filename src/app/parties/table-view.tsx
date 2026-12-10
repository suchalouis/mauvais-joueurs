import { seatPosition } from "@/lib/seating";

/**
 * Plan de la table : les joueurs en cercle, dans l'ordre de la liste, le premier en haut puis dans le sens
 * des aiguilles d'une montre. Peut marquer le donneur et celui qui commence.
 */
export function TableView({
  players,
  dealerId,
  leaderId,
  meId,
}: {
  players: { id: string; name: string }[];
  dealerId?: string;
  leaderId?: string;
  meId?: string;
}) {
  const crowded = players.length > 9;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-xs">
      <div className="absolute inset-[16%] rounded-full border border-emerald-600/30 bg-emerald-600/10" aria-hidden />
      <ol aria-label="Plan de table, dans le sens des aiguilles d'une montre">
        {players.map((p, i) => {
          const { left, top } = seatPosition(i, players.length, crowded ? 40 : 38);
          const isDealer = p.id === dealerId;
          const isLeader = p.id === leaderId;
          return (
            <li
              key={p.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${left}%`, top: `${top}%` }}
            >
              <span
                className={`flex items-center gap-1 rounded-full border px-2 py-1 font-medium whitespace-nowrap ${crowded ? "text-[10px]" : "text-xs"} ${isDealer ? "border-violet-600 bg-violet-600 text-white" : isLeader ? "border-violet-600/60 bg-violet-500/10" : "border-current/20 bg-[color:var(--background,transparent)]"}`}
              >
                <span className="opacity-60">{i + 1}</span>
                <span className="max-w-[4.5rem] truncate">{p.name}</span>
                {p.id === meId && <span className="opacity-60">(toi)</span>}
                {isDealer && <span aria-label="donneur" title="Donneur">🃏</span>}
                {isLeader && !isDealer && <span aria-label="commence" title="Commence">▶</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

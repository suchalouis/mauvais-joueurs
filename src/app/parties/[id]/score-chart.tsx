/** Évolution des scores cumulés, en SVG pur (aucune dépendance). */
const COLORS = ["#7c3aed", "#ea580c", "#0d9488", "#db2777", "#2563eb"];

export const playerColor = (seat: number) => COLORS[seat % COLORS.length];

export function ScoreChart({
  players,
  rounds,
}: {
  players: { playerId: string; name: string; seat: number }[];
  rounds: { scores: Record<string, number> }[];
}) {
  if (rounds.length === 0) return null;

  const W = 600;
  const H = 220;
  const pad = { l: 44, r: 12, t: 12, b: 24 };

  // Cumul par joueur, en partant de 0 avant la première donne.
  const series = players.map((p) => {
    let sum = 0;
    return { ...p, points: [0, ...rounds.map((r) => (sum += r.scores[p.playerId] ?? 0))] };
  });
  const all = series.flatMap((s) => s.points);
  const min = Math.min(...all, 0);
  const max = Math.max(...all, 0);
  const span = max - min || 1;
  const steps = rounds.length;

  const x = (i: number) => pad.l + (steps === 0 ? 0 : (i / steps) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - min) / span) * (H - pad.t - pad.b);

  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Évolution des scores par donne" className="w-full">
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity={0.25} strokeDasharray="4 4" />
        <text x={pad.l - 6} y={y(0) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity={0.6}>0</text>
        {max > 0 && <text x={pad.l - 6} y={y(max) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity={0.6}>{max}</text>}
        {min < 0 && <text x={pad.l - 6} y={y(min) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity={0.6}>{min}</text>}
        {series.map((s) => (
          <g key={s.playerId}>
            <polyline
              fill="none"
              stroke={playerColor(s.seat)}
              strokeWidth={2.5}
              strokeLinejoin="round"
              points={s.points.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
            />
            <circle cx={x(steps)} cy={y(s.points[steps])} r={4} fill={playerColor(s.seat)} />
          </g>
        ))}
        {Array.from({ length: steps }, (_, i) => (
          <text key={i} x={x(i + 1)} y={H - 6} textAnchor="middle" fontSize="11" fill="currentColor" opacity={0.6}>
            {i + 1}
          </text>
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {series.map((s) => (
          <span key={s.playerId} className="flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-full" style={{ background: playerColor(s.seat) }} />
            {s.name}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

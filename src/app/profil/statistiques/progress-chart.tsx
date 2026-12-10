/** Courbe des points de progression cumulés, en SVG pur (comme le graphique des scores). */
export function ProgressChart({ points }: { points: { at: string; total: number }[] }) {
  if (points.length < 2) {
    return <p className="rounded-xl border border-dashed border-current/20 p-4 text-sm opacity-60">La courbe apparaîtra après ta deuxième partie.</p>;
  }

  const W = 600;
  const H = 200;
  const pad = { l: 44, r: 12, t: 12, b: 24 };
  const max = Math.max(...points.map((p) => p.total), 1);
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(" ");
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
  const last = points[points.length - 1];

  return (
    <figure className="rounded-xl border border-current/10 p-3">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Points cumulés : de ${points[0].total} à ${last.total} en ${points.length} parties`} className="w-full">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={y(max * f)} y2={y(max * f)} stroke="currentColor" strokeOpacity="0.12" />
            <text x={pad.l - 6} y={y(max * f) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">{Math.round(max * f)}</text>
          </g>
        ))}
        <path d={path} fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(points.length - 1)} cy={y(last.total)} r="4" fill="#7c3aed" />
        <text x={pad.l} y={H - 6} fontSize="11" fill="currentColor" opacity="0.6">{fmtDate(points[0].at)}</text>
        <text x={W - pad.r} y={H - 6} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">{fmtDate(last.at)}</text>
      </svg>
    </figure>
  );
}

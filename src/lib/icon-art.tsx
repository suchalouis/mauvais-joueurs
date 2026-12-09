/** Dessin de l'icône de l'app (un dé blanc sur fond violet), partagé par les icônes générées. */
export function DieArt({ size }: { size: number }) {
  // Le dé reste dans les ~60 % centraux : l'icône supporte ainsi les masques arrondis d'Android.
  const die = Math.round(size * 0.56);
  const dot = Math.round(die * 0.17);
  const at = (ratio: number) => Math.round(die * ratio - dot / 2);
  const dots: [number, number][] = [
    [0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75],
  ];
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: "#7c3aed" }}>
      <div style={{ position: "relative", display: "flex", width: die, height: die, background: "#ffffff", borderRadius: Math.round(die * 0.22) }}>
        {dots.map(([x, y], i) => (
          <div key={i} style={{ position: "absolute", left: at(x), top: at(y), width: dot, height: dot, borderRadius: dot, background: "#4c1d95" }} />
        ))}
      </div>
    </div>
  );
}

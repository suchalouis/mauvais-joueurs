"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Relit la page toutes les `seconds` secondes tant qu'elle est visible : on voit arriver les amis
 * qui rejoignent avec le code, et la partie qu'on vient de lancer pour nous. Pas de temps réel,
 * comme pour les parties (sondage léger).
 */
export function LiveRefresh({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}

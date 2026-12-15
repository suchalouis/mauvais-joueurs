"use client";

import { useEffect } from "react";

/**
 * Garde l'écran allumé tant que `active` : un téléphone qui se met en veille en pleine nuit ferait
 * rater son tour au joueur. Le verrou saute quand l'onglet passe en arrière-plan : on le reprend au retour.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const acquire = async () => {
      if (document.hidden || lock) return;
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (stopped) return void sentinel.release();
        lock = sentinel;
        sentinel.addEventListener("release", () => {
          if (lock === sentinel) lock = null;
        });
      } catch {
        // Refusé (économie d'énergie…) : le jeu continue, l'écran pourra s'éteindre.
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [active]);
}

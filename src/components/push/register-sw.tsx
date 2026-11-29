"use client";

import { useEffect } from "react";

/** Enregistre le service worker au chargement (nécessaire pour le push et le mode installé).
 *  Pas en développement : il sert /_next/static en « cache d'abord » et masquerait les modifications en cours. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") { navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {}); return; }
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

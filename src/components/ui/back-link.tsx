"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

const KEY = "acco:nav-depth";
const depth = () => { try { return Number(sessionStorage.getItem(KEY) ?? 0); } catch { return 0; } };
const setDepth = (n: number) => { try { sessionStorage.setItem(KEY, String(Math.max(0, n))); } catch { /* navigation privée */ } };

/** À poser une fois dans le layout : compte les pages visitées dans l'onglet, pour que « Retour » revienne vraiment à la page précédente. */
export function NavTracker() {
  const pathname = usePathname();
  useEffect(() => { setDepth(depth() + 1); }, [pathname]);
  return null;
}

/**
 * Retour à la page précédente de l'app quand il y en a une (Accompagnement → Documents → Retour = Accompagnement),
 * sinon vers `fallback` (page ouverte directement, depuis un e-mail ou une notification).
 */
export function BackLink({ fallback, label, className = "" }: { fallback: string; label: string; className?: string }) {
  const router = useRouter();
  // Lu côté navigateur seulement (false au rendu serveur, donc pas de différence d'hydratation).
  const precedente = useSyncExternalStore(() => () => {}, () => depth() > 1 && window.history.length > 1, () => false);
  return (
    <a
      href={fallback}
      onClick={(e) => {
        e.preventDefault();
        if (precedente) { setDepth(depth() - 2); router.back(); } else router.push(fallback);
      }}
      className={`inline-flex items-center gap-1 text-sm text-text hover:text-title ${className}`}
    >
      <ChevronLeft size={16} /> {precedente ? "Retour" : label}
    </a>
  );
}

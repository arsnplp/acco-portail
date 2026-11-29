"use client";

import { Bell } from "lucide-react";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/** Cloche de l'en-tête : fait défiler jusqu'à « Quoi de neuf » sur l'accueil, sinon y renvoie. */
export function BoutonNotifs({ nonLues = 0 }: { nonLues?: number }) {
  const pathname = usePathname();
  const router = useRouter();
  // Arrivée sur l’accueil avec #quoi-de-neuf (depuis une autre page) : on fait défiler une fois la page rendue.
  useEffect(() => {
    if (pathname !== "/" || window.location.hash !== "#quoi-de-neuf") return;
    // La page d’accueil arrive en streaming : on attend que la rubrique existe (4 s max).
    let essais = 0;
    const t = setInterval(() => {
      const cible = document.getElementById("quoi-de-neuf");
      if (cible) { cible.scrollIntoView({ behavior: "smooth", block: "start" }); clearInterval(t); }
      else if (++essais > 40) clearInterval(t);
    }, 100);
    return () => clearInterval(t);
  }, [pathname]);
  const aller = () => {
    const cible = pathname === "/" ? document.getElementById("quoi-de-neuf") : null;
    if (cible) { cible.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    router.push("/#quoi-de-neuf");
  };
  return (
    <button type="button" onClick={aller} aria-label="Quoi de neuf" className="relative ml-auto flex size-10 items-center justify-center rounded-[12px] bg-surface-2 text-title">
      <Bell size={19} strokeWidth={1.8} />
      {nonLues > 0 && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-pink ring-2 ring-surface-2" aria-hidden />}
    </button>
  );
}

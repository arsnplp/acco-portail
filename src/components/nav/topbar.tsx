"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type LienNav = { href: string; label: string; exact?: boolean; hint?: string };
export type AppNav = { href: string; label: string; icon: React.ReactNode; actif: "suivi" | "prospection" | "pilotage" };

const estActif = (pathname: string, l: LienNav) => (l.exact ? pathname === l.href : pathname === l.href || pathname.startsWith(l.href + "/"));
const appActive = (pathname: string): AppNav["actif"] => (pathname.startsWith("/crm") ? "prospection" : pathname.startsWith("/admin/pilotage") ? "pilotage" : "suivi");

/**
 * Barre du haut de l'équipe (charte ACCO V2, maquette V5.5) : noire, sélecteur d'application à gauche (Suivi, Prospection,
 * Pilotage), onglets principaux en pastilles (blanche = page ouverte), le reste dans « Plus », outils et compte à droite.
 */
export function Topbar({ apps, principaux, plus, outils }: { apps: AppNav[]; principaux: LienNav[]; plus: LienNav[]; outils: React.ReactNode }) {
  const pathname = usePathname();
  const [ouvert, setOuvert] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOuvert(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvert(false); };
    document.addEventListener("mousedown", f); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", f); document.removeEventListener("keydown", k); };
  }, [ouvert]);
  const app = appActive(pathname);
  const plusActif = plus.find((l) => estActif(pathname, l));
  // Un onglet « Plus » ouvert remonte dans la barre à la place du libellé « Plus » (on voit toujours où l'on est).
  return (
    <header className="acco-topbar sticky top-0 z-30" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center gap-3 px-4 lg:gap-5 lg:px-10">
        {apps.length > 1 && (
          <nav className="flex shrink-0 items-center gap-2" aria-label="Applications ACCO">
            {apps.map((a) => (
              <Link key={a.href} href={a.href} title={a.label} aria-label={a.label} aria-current={a.actif === app ? "page" : undefined}
                className={cn("flex size-10 items-center justify-center rounded-[10px] border transition-colors", a.actif === app ? "border-white bg-white text-black" : "border-[#414141] bg-[#1b1b1b] text-white hover:border-white/60")}>
                {a.icon}
              </Link>
            ))}
          </nav>
        )}
        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] lg:ml-6 [&::-webkit-scrollbar]:hidden" aria-label="Navigation du module">
          {principaux.map((l) => {
            const on = estActif(pathname, l);
            return <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={cn("shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-bold transition-colors", on ? "bg-white text-black" : "text-white hover:bg-white/10")}>{l.label}</Link>;
          })}
          {plus.length > 0 && (
            <div ref={ref} className="relative shrink-0">
              <button type="button" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPos({ left: Math.min(r.left, window.innerWidth - 300), top: r.bottom + 8 }); setOuvert((o) => !o); }} aria-expanded={ouvert}
                className={cn("flex items-center gap-1 whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-bold transition-colors", plusActif ? "bg-white text-black" : "text-white hover:bg-white/10")}>
                {plusActif ? plusActif.label : "Plus"} <ChevronDownIcon size={15} aria-hidden />
              </button>
              {ouvert && (
                <div style={pos ? { left: Math.max(8, pos.left), top: pos.top } : undefined} className="fixed z-50 max-h-[70vh] w-72 max-w-[calc(100vw-16px)] overflow-y-auto rounded-[10px] border border-[#dedede] bg-white p-2 text-black shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
                  <ul className="grid gap-0.5">
                    {plus.map((l) => {
                      const on = estActif(pathname, l);
                      return (
                        <li key={l.href}>
                          <Link href={l.href} onClick={() => setOuvert(false)} className={cn("block rounded-[8px] px-3 py-2 text-sm", on ? "bg-black font-semibold text-white" : "text-[#262626] hover:bg-[#f5f5f5]")}>
                            {l.label}{l.hint && <span className={cn("block truncate text-xs", on ? "text-white/70" : "text-[#656565]")}>{l.hint}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </nav>
        <div className="flex shrink-0 items-center gap-2">{outils}</div>
      </div>
    </header>
  );
}

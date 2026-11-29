"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Layers, Sparkles, HeartHandshake, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type Item = { href: string; label: string; icon: LucideIcon; aussi?: string[] };

const NAV: Item[] = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/services", label: "Mes services", icon: Layers, aussi: ["/sites"] },
  { href: "/studio", label: "Studio", icon: Sparkles },
  { href: "/accompagnement", label: "Accompagnement", icon: HeartHandshake, aussi: ["/messages", "/historique", "/conseils", "/difficultes"] },
];

/** Barre du bas de la nouvelle DA : l'onglet actif est une pastille noire soulignée du trait quatre couleurs. */
export function BottomNavDa2() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 bg-surface/95 shadow-[0_-8px_30px_rgba(17,17,17,0.06)] backdrop-blur" style={{ paddingBottom: "env(safe-area-inset-bottom)" }} aria-label="Navigation principale">
      <ul className="mx-auto grid max-w-lg gap-1 px-2 pt-1.5 pb-1.5" style={{ height: "var(--nav-h)", gridTemplateColumns: "1fr 1.1fr 1fr 1.35fr" }}>
        {NAV.map(({ href, label, icon: Icon, aussi }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href) || (aussi ?? []).some((a) => pathname.startsWith(a));
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined}
                className={cn("relative flex h-full flex-col items-center justify-center gap-1 overflow-hidden rounded-[18px] text-[10px] font-semibold leading-none tracking-tight transition-colors", active ? "bg-title text-bg" : "text-title")}>
                <Icon size={21} strokeWidth={active ? 2 : 1.7} />
                <span className="max-w-full px-0.5 whitespace-nowrap">{label}</span>
                {active && <span className="da2-rainbow absolute inset-x-0 bottom-0 h-[3px]" aria-hidden />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

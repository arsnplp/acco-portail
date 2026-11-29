import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Teintes de la nouvelle DA (couleurs ACCO uniquement : bleu, rouge, jaune, vert). */
export const TEINTES = {
  bleu: "bg-[#dfe7ff]",
  jaune: "bg-[#fdefb4]",
  vert: "bg-[#d3f4e0]",
  rouge: "bg-[#fde0dd]",
  jauneFort: "bg-yellow",
} as const;
export type Teinte = keyof typeof TEINTES;

/** Titre de page de la nouvelle DA : grand titre, sous-titre, et quart de cercle jaune en haut à droite. */
export function EnTeteDa2({ titre, sousTitre }: { titre: string; sousTitre?: React.ReactNode }) {
  return (
    <div className="relative -mx-4 -mt-6 mb-2 overflow-hidden px-4 pt-7 pb-3">
      <span aria-hidden className="absolute -right-16 -top-16 size-[150px] rounded-full bg-yellow" />
      <h1 className="relative text-[34px] font-extrabold leading-none tracking-[-0.03em] text-title">{titre}</h1>
      {sousTitre && <p className="relative mt-2 text-[16px] text-text">{sousTitre}</p>}
    </div>
  );
}

/** Titre de rubrique : icône filaire + titre Poppins. */
export function RubriqueDa2({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <h2 className="mb-3 mt-7 flex items-center gap-3 text-[22px] font-extrabold text-title first:mt-2">
      <Icon size={24} strokeWidth={1.8} className="shrink-0" aria-hidden />
      {children}
    </h2>
  );
}

/** Carte blanche arrondie de la nouvelle DA, avec quart de cercle coloré en bas à droite si demandé. */
export function CarteDa2({ href, coin, className, children }: { href?: string; coin?: Teinte; className?: string; children: React.ReactNode }) {
  const cls = cn("relative block overflow-hidden rounded-[22px] bg-surface shadow-[0_2px_14px_rgba(17,17,17,0.05)]", className);
  const corps = (
    <>
      {coin && <span aria-hidden className={cn("pointer-events-none absolute -bottom-10 -right-10 size-[96px] rounded-full", TEINTES[coin])} />}
      <div className="relative">{children}</div>
    </>
  );
  return href ? <Link href={href} className={cls}>{corps}</Link> : <div className={cls}>{corps}</div>;
}

/** Ligne de menu : icône dans un carré teinté, titre, sous-titre, chevron. */
export function LigneDa2({ href, icon: Icon, titre, texte, teinte, coin }: { href: string; icon: LucideIcon; titre: string; texte?: string; teinte?: Teinte; coin?: Teinte }) {
  return (
    <CarteDa2 href={href} coin={coin} className="p-3.5">
      <div className="flex items-center gap-3.5">
        <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-[14px] text-title", teinte ? TEINTES[teinte] : "bg-surface-2")}><Icon size={22} strokeWidth={1.7} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-extrabold leading-tight text-title">{titre}</p>
          {texte && <p className="mt-0.5 text-[13px] leading-snug text-text">{texte}</p>}
        </div>
        <ChevronRight size={20} strokeWidth={2.2} className="shrink-0 text-title" />
      </div>
    </CarteDa2>
  );
}

/** Classes communes des boutons en pilule (contour) et pleins. */
export const PILULE = "inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-[15px] font-bold text-title";
export const PILULE_NOIRE = "inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#111111] px-5 text-[15px] font-bold text-white";

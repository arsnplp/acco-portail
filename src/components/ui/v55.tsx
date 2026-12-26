/**
 * Briques de la charte ACCO V2 (maquette V5.5) : panneau à en-tête, ligne avec pastille d'icône et bouton, raccourci,
 * chiffre clé, bandeau d'information. Traits fins, angles de 10 px, pas d'ombre.
 */
import Link from "next/link";
import { ArrowRightIcon, InfoIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Bouton blanc à trait fin (« Voir », « Tout voir », « Ouvrir »…). */
export function BoutonTrait({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={cn("inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border border-border bg-bg px-4 text-[13px] font-bold text-title transition-colors hover:border-title", className)}>{children}</Link>;
}

/** Panneau : titre, sous-titre et action dans un en-tête séparé par un trait, puis le contenu. */
export function Panneau({ titre, sousTitre, action, icon: Icon, children, className, corps = "px-6 py-3" }: { titre: React.ReactNode; sousTitre?: React.ReactNode; action?: React.ReactNode; icon?: LucideIcon; children: React.ReactNode; className?: string; corps?: string }) {
  return (
    <section className={cn("rounded-[10px] border border-border bg-surface", className)}>
      <header className="flex min-h-16 items-center justify-between gap-3 border-b border-border px-6 py-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-title text-[17px] font-extrabold tracking-[-0.035em] text-title">{Icon && <Icon size={18} strokeWidth={1.8} className="shrink-0" aria-hidden />}{titre}</h2>
          {sousTitre && <p className="mt-0.5 text-[13px] text-text">{sousTitre}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className={corps}>{children}</div>
    </section>
  );
}

/** Ligne d'un panneau : pastille d'icône (ou logo), titre, détail, action à droite. Toute la ligne est cliquable si `href`. */
export function Ligne({ icon: Icon, visuel, titre, detail, action, href, className }: { icon?: LucideIcon; visuel?: React.ReactNode; titre: React.ReactNode; detail?: React.ReactNode; action?: React.ReactNode; href?: string; className?: string }) {
  const contenu = (
    <>
      {visuel ?? (Icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface-2 text-title"><Icon size={16} strokeWidth={1.7} aria-hidden /></span>)}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-bold text-title">{titre}</p>
        {detail && <div className="mt-0.5 truncate text-[12px] text-text">{detail}</div>}
      </div>
    </>
  );
  return (
    <div className={cn("flex items-center gap-3 border-b border-border py-3.5 last:border-b-0", className)}>
      {href ? <Link href={href} className="flex min-w-0 flex-1 items-center gap-3 hover:opacity-80">{contenu}</Link> : <div className="flex min-w-0 flex-1 items-center gap-3">{contenu}</div>}
      {action}
    </div>
  );
}

/** Raccourci de l'accueil : pastille d'icône, titre, détail, flèche. */
export function Raccourci({ href, icon: Icon, titre, detail }: { href: string; icon: LucideIcon; titre: string; detail: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-[10px] border border-border bg-surface px-4 py-4 transition-colors hover:border-title">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface-2 text-title"><Icon size={16} strokeWidth={1.7} aria-hidden /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-bold text-title">{titre}</span><span className="block text-[11px] leading-snug text-text">{detail}</span></span>
      <ArrowRightIcon size={14} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-title" aria-hidden />
    </Link>
  );
}

/** Chiffre clé : libellé, grand nombre, détail, pastille d'icône en haut à droite. */
export function Chiffre({ libelle, valeur, detail, icon: Icon, href, alerte }: { libelle: string; valeur: React.ReactNode; detail?: React.ReactNode; icon: LucideIcon; href?: string; alerte?: boolean }) {
  const cls = cn("relative block min-h-[150px] rounded-[10px] border bg-surface px-6 py-6 transition-colors", alerte ? "border-pink/50" : "border-border", href && "hover:border-title");
  const contenu = (
    <>
      <span className="absolute right-5 top-5 flex size-9 items-center justify-center rounded-[8px] border border-border bg-surface-2 text-title"><Icon size={16} strokeWidth={1.7} aria-hidden /></span>
      <p className="pr-12 text-[13px] font-bold text-text-strong">{libelle}</p>
      <p className="mt-3 font-title text-[34px] font-extrabold leading-none tracking-[-0.04em] text-title">{valeur}</p>
      {detail && <p className="mt-4 text-[12px] text-text">{detail}</p>}
    </>
  );
  return href ? <Link href={href} className={cls}>{contenu}</Link> : <div className={cls}>{contenu}</div>;
}

/** Bandeau d'information gris (« Vue Commercial · … »). */
export function BandeauInfo({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[10px] border border-border bg-surface-2/70 px-5 py-3 text-[12px] text-text-strong">
      <InfoIcon size={15} className="shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

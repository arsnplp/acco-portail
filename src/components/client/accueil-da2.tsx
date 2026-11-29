/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, ChevronRight, Gift, Laptop, UserRound, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Portrait du bandeau : photo de démonstration en attendant les portraits ACCO (humains, authentiques). */
const PORTRAIT = "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=560&q=80";

/** Bandeau d'accueil (maquette validée) : surtitre, « Bonjour Prénom ! », accroche, pastille Mon espace client et portrait sur pastille rouge. */
export function HeroAccueil({ prenom, salutation = "Bonjour" }: { prenom?: string | null; salutation?: string }) {
  return (
    <section className="relative -mx-4 mb-5 overflow-hidden px-4 pt-3">
      <div aria-hidden className="absolute -right-10 top-[88px] size-[236px] rounded-full bg-pink" />
      <img src={PORTRAIT} alt="" aria-hidden className="da2-portrait absolute -right-3 top-1 h-[316px] w-[196px] object-cover object-[50%_18%]" />
      <div className="relative min-h-[300px] max-w-[62%]">
        <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[3px] text-title"><span className="h-px w-8 bg-title" aria-hidden /> Votre espace Acco</p>
        <h1 className="mt-4 text-[46px] font-extrabold leading-[0.98] text-title">{salutation}<br />{prenom ? `${prenom} !` : "!"}</h1>
        <p className="mt-5 whitespace-nowrap text-[21px] leading-[1.25] text-text-strong">Vous êtes bon.<br /><span className="font-bold text-title">Faites-le savoir.</span></p>
        <Link href="/compte" className="relative mt-5 inline-flex whitespace-nowrap items-center gap-2 rounded-full bg-[var(--lavande)] px-4 py-2.5 text-[15px] font-semibold text-title"><UserRound size={18} strokeWidth={2} /> Mon espace client</Link>
      </div>
    </section>
  );
}

/** Carte noire « Soyez alerté » : cloche, titre, texte, bouton jaune. Les états (activé, bloqué, non pris en charge) changent le texte et le bouton. */
export function CarteNotifications({ titre, texte, bouton, onClick, disabled, note }: { titre: string; texte: string; bouton?: string; onClick?: () => void; disabled?: boolean; note?: React.ReactNode }) {
  return (
    <section className="relative mb-4 overflow-hidden rounded-[26px] bg-[#111111] p-5 text-white">
      <span aria-hidden className="absolute -right-9 -top-12 size-[88px] rounded-full bg-yellow" />
      <div className="relative z-10 flex gap-4">
        <span className="relative mt-1 flex w-[62px] shrink-0 items-start justify-center">
          <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden>
            <path d="M28 46c-2.5 0-4.5-1.8-4.5-4h9c0 2.2-2 4-4.5 4Z" fill="#fff" />
            <path d="M16 38h24c-2.2-2.4-3-5-3-8v-5c0-5-4-9-9-9s-9 4-9 9v5c0 3-.8 5.6-3 8Z" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M28 14v-2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M41 10l-3 5M47 18l-5 2M44 7l-5 1" stroke="#f6c90e" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </span>
        <span className="w-px self-stretch bg-white/25" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="pr-4 text-[20px] font-extrabold leading-[1.15] text-white!">{titre}</h2>
          <p className="mt-1.5 text-[13px] leading-snug text-white/70">{texte}</p>
          {bouton && (
            <button type="button" onClick={onClick} disabled={disabled} className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-yellow px-5 text-[15px] font-bold text-[#111111] transition-transform active:scale-[0.98] disabled:opacity-60">
              {bouton} <ArrowRight size={18} strokeWidth={2.4} />
            </button>
          )}
          {note && <p className="mt-3 text-[12px] text-white/60">{note}</p>}
        </div>
      </div>
    </section>
  );
}

/** Carte lavande « Un commerçant autour de vous cherche un site ? » : cadeau, deux traits rouges, bouton blanc Je recommande. */
export function CarteParrainage() {
  return (
    <Link href="/compte/recommandations" className="relative mb-5 block overflow-hidden rounded-[26px] bg-[var(--lavande)] p-5 text-title">
      <span aria-hidden className="absolute -bottom-20 -right-10 size-[200px] rounded-full bg-[var(--lavande-2)]" />
      <span aria-hidden className="absolute right-6 top-5 flex gap-2 -rotate-[20deg]"><span className="h-6 w-1 rounded-full bg-pink" /><span className="mt-2 h-6 w-1 rounded-full bg-pink" /></span>
      <div className="relative flex gap-4">
        <span className="mt-1 flex w-[62px] shrink-0 items-start justify-center text-title"><Gift size={46} strokeWidth={1.4} /></span>
        <span className="w-px self-stretch bg-title/25" aria-hidden />
        <div className="min-w-0 flex-1 pr-6">
          <h2 className="text-[21px] font-extrabold leading-[1.15]">Un commerçant autour de vous cherche un site ?</h2>
          <p className="mt-1.5 text-[13px] leading-snug text-text">Recommandez ACCO et recevez une récompense à la signature !</p>
          <span className="mt-4 inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-full bg-white px-5 text-[15px] font-bold text-title shadow-[0_2px_10px_rgba(17,17,17,0.08)]">Je recommande <ArrowRight size={18} strokeWidth={2.4} /></span>
        </div>
      </div>
    </Link>
  );
}

/** Raccourci du quotidien : carte blanche, quart de cercle coloré en haut à droite, icône, titre, sous-titre, flèche. */
export function Raccourci({ href, icon: Icon, titre, texte, couleur }: { href: string; icon: LucideIcon; titre: string; texte: string; couleur: "bg-blue" | "bg-pink" | "bg-green" | "bg-yellow" }) {
  return (
    <Link href={href} className="relative flex min-h-[176px] flex-col overflow-hidden rounded-[22px] bg-surface p-3.5 text-title shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
      <span aria-hidden className={cn("absolute -right-7 -top-7 size-[66px] rounded-full", couleur)} />
      <Icon size={30} strokeWidth={1.6} className="relative" />
      <p className="relative mt-5 text-[16px] font-extrabold leading-tight">{titre}</p>
      <p className="relative mt-1 text-[11px] leading-snug text-text">{texte}</p>
      <span className="absolute bottom-3 right-3 flex size-7 items-center justify-center rounded-full bg-surface-2 text-title"><ArrowRight size={14} strokeWidth={2.4} /></span>
    </Link>
  );
}

/** Ligne « Vos sites » : ordinateur, nom du site, état en pastille, chevron. */
export function LigneSite({ href, nom, etat, tone }: { href: string; nom: string; etat: string; tone: "green" | "yellow" }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-[22px] bg-surface px-4 py-4 text-title shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
      <Laptop size={26} strokeWidth={1.6} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate text-[18px] font-extrabold">{nom}</span>
      <span className="h-8 w-px bg-border" aria-hidden />
      <span className={cn("flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[14px] font-bold", tone === "green" ? "bg-[#d9f5e3] text-[#0c7a3f]" : "bg-[#fdf0c2] text-[#8a6a00]")}><span className={cn("size-2 rounded-full", tone === "green" ? "bg-green" : "bg-yellow")} /> {etat}</span>
      <ChevronRight size={22} strokeWidth={2.2} className="shrink-0" />
    </Link>
  );
}

/** Titre de rubrique de la nouvelle DA, avec un lien à droite si besoin. */
export function TitreDa2({ children, lien, href, id }: { children: React.ReactNode; lien?: string; href?: string; id?: string }) {
  return (
    <div id={id} className="mb-3 mt-7 flex items-baseline justify-between gap-3 scroll-mt-24">
      <h2 className="text-[26px] font-extrabold text-title">{children}</h2>
      {lien && href && <Link href={href} className="flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-title">{lien} <ArrowRight size={16} strokeWidth={2.4} /></Link>}
    </div>
  );
}

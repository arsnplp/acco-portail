/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, Star, TrendingUp, ChevronRight, Gift, Laptop, UserRound, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Bandeau d'accueil (maquette validée) : surtitre, « Bonjour Prénom ! », accroche, pastille Mon espace client et portrait détouré sur pastille rouge. */
export function HeroAccueil({ prenom, salutation = "Bonjour" }: { prenom?: string | null; salutation?: string }) {
  return (
    <section className="relative -mx-4 -mt-5 mb-2.5 min-h-[196px] pb-3 overflow-hidden px-4 pt-3">
      <img src="/bannieres/portrait-accueil.png" alt="" aria-hidden width={1122} height={1402} className="pointer-events-none absolute -right-5 top-0 w-[min(55%,226px)] select-none" />
      <div className="relative max-w-[62%]">
        <p className="flex items-center gap-3 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[2.6px] text-title"><span className="h-px w-7 bg-title" aria-hidden /> Votre espace Acco</p>
        <h1 className="mt-1.5 break-words text-[clamp(28px,8.5vw,35px)] font-extrabold leading-[1.02] text-title">{prenom ? <>{salutation}<br />{prenom} !</> : `${salutation} !`}</h1>
        <p className="mt-2 whitespace-nowrap text-[16px] leading-[1.3] text-text-strong">Vous êtes bon.<br /><span className="bg-yellow px-1 font-bold text-black">Faites-le savoir.</span></p>
        <Link href="/compte" className="relative mt-2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border border-border bg-surface px-3.5 py-2 text-[13px] font-semibold text-title"><UserRound size={15} strokeWidth={2} /> Mon espace client</Link>
      </div>
    </section>
  );
}

/** Carte noire « Soyez alerté » : cloche, titre, texte, bouton jaune. Les états (activé, bloqué, non pris en charge) changent le texte et le bouton. */
export function CarteNotifications({ titre, texte, bouton, onClick, disabled, note }: { titre: string; texte: string; bouton?: string; onClick?: () => void; disabled?: boolean; note?: React.ReactNode }) {
  return (
    <section className="relative mb-2.5 overflow-hidden rounded-[22px] bg-[#111111] p-3 text-white">
      <span aria-hidden className="absolute right-0 top-0 h-1 w-12 bg-yellow" />
      <div className="relative z-10 flex gap-4">
        <span className="relative mt-0.5 flex w-[48px] shrink-0 items-start justify-center">
          <svg width="46" height="46" viewBox="0 0 56 56" fill="none" aria-hidden>
            <path d="M28 46c-2.5 0-4.5-1.8-4.5-4h9c0 2.2-2 4-4.5 4Z" fill="#fff" />
            <path d="M16 38h24c-2.2-2.4-3-5-3-8v-5c0-5-4-9-9-9s-9 4-9 9v5c0 3-.8 5.6-3 8Z" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M28 14v-2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M41 10l-3 5M47 18l-5 2M44 7l-5 1" stroke="#f6c90e" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </span>
        <span className="w-px self-stretch bg-white/25" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="pr-7 text-[16px] font-extrabold leading-[1.15] text-white!">{titre}</h2>
          <p className="mt-1 text-[11px] leading-snug text-white/70">{texte}</p>
          {bouton && (
            <button type="button" onClick={onClick} disabled={disabled} className="mt-2 inline-flex h-9 items-center gap-2 rounded-full bg-yellow px-4 text-[13px] font-bold text-[#111111] transition-transform active:scale-[0.98] disabled:opacity-60">
              {bouton} <ArrowRight size={16} strokeWidth={2.4} />
            </button>
          )}
          {note && <p className="mt-2 text-[11px] text-white/60">{note}</p>}
        </div>
      </div>
    </section>
  );
}

/** Carte vert clair « Un commerçant autour de vous cherche un site ? » : cadeau, deux traits rouges, bouton blanc Je recommande. */
export function CarteParrainage() {
  return (
    <Link href="/compte/recommandations" className="relative mb-2.5 block overflow-hidden rounded-[22px] bg-[var(--lavande)] p-3 text-title">
      <span aria-hidden className="absolute -bottom-20 -right-10 size-[200px] rounded-full bg-[var(--lavande-2)]" />
      <div className="relative flex gap-4">
        <span className="mt-0.5 flex w-[48px] shrink-0 items-start justify-center text-title"><Gift size={38} strokeWidth={1.4} /></span>
        <span className="w-px self-stretch bg-title/25" aria-hidden />
        <div className="min-w-0 flex-1 pr-5">
          <h2 className="text-[16px] font-extrabold leading-[1.15]">Un commerçant autour de vous cherche un site ?</h2>
          <p className="mt-1 text-[11px] leading-snug text-text">Recommandez ACCO et recevez une récompense à la signature !</p>
          <span className="mt-2 inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[13px] font-bold text-title shadow-[0_2px_10px_rgba(17,17,17,0.08)]">Je recommande <ArrowRight size={16} strokeWidth={2.4} /></span>
        </div>
      </div>
    </Link>
  );
}

/** Raccourci du quotidien : carte blanche, quart de cercle coloré en haut à droite, icône, titre, sous-titre, flèche. */
export function Raccourci({ href, icon: Icon, titre, texte, couleur }: { href: string; icon: LucideIcon; titre: string; texte: string; couleur: "bg-blue" | "bg-pink" | "bg-green" | "bg-yellow" }) {
  return (
    <Link href={href} className="relative flex min-h-[88px] flex-col overflow-hidden rounded-[18px] bg-surface p-2.5 pb-2 text-title shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
      <span aria-hidden className={cn("absolute right-0 top-0 h-1 w-8", couleur)} />
      <Icon size={22} strokeWidth={1.7} className="relative" />
      <p className="relative mt-1.5 text-[12.5px] font-extrabold leading-tight">{titre}</p>
      <p className="relative mt-0.5 pr-4 text-[11px] leading-[1.25] text-text">{texte}</p>
      <span className="absolute bottom-2 right-2 flex size-6 items-center justify-center rounded-full bg-surface-2 text-title"><ArrowRight size={12} strokeWidth={2.4} /></span>
    </Link>
  );
}

/** Ligne « Vos sites » : ordinateur, nom du site, état en pastille, chevron. */
export function LigneSite({ href, nom, etat, tone }: { href: string; nom: string; etat: string; tone: "green" | "yellow" }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-[18px] bg-surface px-4 py-3 text-title shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
      <Laptop size={22} strokeWidth={1.6} className="shrink-0" />
      <span className="h-9 w-px shrink-0 bg-border" aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <span className="block max-w-full truncate text-[16px] font-extrabold leading-tight">{nom}</span>
        <span className={cn("flex max-w-full items-start gap-1.5 rounded-[12px] px-2.5 py-1 text-[12px] font-bold leading-snug", tone === "green" ? "bg-[#d9f5e3] text-[#0c7a3f]" : "bg-[#fdf0c2] text-[#8a6a00]")}><span className={cn("mt-[5px] size-2 shrink-0 rounded-full", tone === "green" ? "bg-green" : "bg-yellow")} /> <span className="min-w-0">{etat}</span></span>
      </span>
      <ChevronRight size={20} strokeWidth={2.2} className="shrink-0" />
    </Link>
  );
}

/** Titre de rubrique de la nouvelle DA, avec un lien à droite si besoin. */
export function TitreDa2({ children, lien, href, id, grand }: { children: React.ReactNode; lien?: string; href?: string; id?: string; grand?: boolean }) {
  return (
    <div id={id} className={cn("mb-2 mt-3 flex items-baseline justify-between gap-3 scroll-mt-24", grand && "mb-4 mt-6")}>
      <h2 className={cn("font-extrabold text-title", grand ? "text-[34px] leading-none tracking-[-0.03em]" : "text-[22px]")}>{children}</h2>
      {lien && href && <Link href={href} className="flex shrink-0 items-center gap-1.5 text-[12.5px] font-semibold text-title">{lien} <ArrowRight size={14} strokeWidth={2.4} /></Link>}
    </div>
  );
}

const COINS = ["bg-yellow", "bg-blue", "bg-pink", "bg-green"] as const;

/** Carte « Quoi de neuf » (maquette) : icône sur fond neutre, trait vertical, titre, texte, site, date en haut à droite, quart de cercle coloré en bas à droite. */
export function CarteActu({ href, icon: Icon, titre, texte, site, date, index, nonLue, alerte }: { href?: string; icon: LucideIcon; titre: string; texte?: string | null; site?: string | null; date: string; index: number; nonLue?: boolean; alerte?: boolean }) {
  const coin = COINS[index % COINS.length];
  const corps = (
    <>
      <span aria-hidden className={cn("absolute bottom-0 right-0 h-1 w-12", coin)} />
      <div className="relative flex gap-2.5">
        <span className={cn("mt-0.5 flex size-[38px] shrink-0 items-center justify-center rounded-full bg-surface-2", alerte ? "text-pink" : "text-title")}><Icon size={18} strokeWidth={1.9} /></span>
        <span className="w-px shrink-0 self-stretch bg-border" aria-hidden />
        <div className="min-w-0 flex-1 pr-2">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[16px] font-extrabold leading-[1.2] text-title">{titre}</p>
            <span className="mt-0.5 flex shrink-0 items-center gap-1.5 text-[11.5px] text-text">{nonLue && <span className="size-1.5 rounded-full bg-blue" aria-hidden />}{date}</span>
          </div>
          {texte && <p className="mt-1.5 text-[13px] leading-snug text-text-strong">{texte}</p>}
          {site && <p className="mt-1.5 text-[12px] text-muted">{site}</p>}
        </div>
      </div>
    </>
  );
  const cls = "relative block overflow-hidden rounded-[22px] bg-surface p-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]";
  return href ? <Link href={href} className={cls}>{corps}</Link> : <div className={cls}>{corps}</div>;
}

/** Bandeau noir de Mes services (référence fournie) : point rouge, « Vous êtes bon. Google doit le savoir. » surligné en rouge, texte, portrait détouré à droite. */
export function BandeauServices() {
  return (
    <section className="relative mb-4 h-[196px] overflow-hidden rounded-[22px] bg-[#111111] text-white">
      <img src="/bannieres/portrait-services.png" alt="" aria-hidden width={800} height={721} className="pointer-events-none absolute -right-6 top-3 w-[200px] select-none" />
      <div className="relative max-w-[62%] p-4 pr-0">
        <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[2.4px] text-white/90"><span className="size-2 rounded-full bg-pink" aria-hidden /> Votre visibilité</p>
        <h1 className="mt-2 text-[24px] font-extrabold leading-[1.18] text-white!">Vous êtes<br />bon. <span className="bg-pink px-1.5 text-white [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">Google doit le savoir.</span></h1>
        <p className="mt-3 text-[12px] leading-snug text-white/80">Vos résultats au premier coup d’œil. Les détails si vous les voulez.</p>
      </div>
    </section>
  );
}

/** Chiffres de l'accueil (nouvelle DA), affichés quand les notifications sont déjà activées, à la place de la carte noire. */
export type StatsAccueil = { visites: number; impressions: number; avis: number; dVisites: number | null; dImpressions: number | null; dAvis: number | null; hrefResultats: string; hrefAvis: string };

const nb = (n: number) => n.toLocaleString("fr-FR");
const pct = (d: number | null) => (d === null ? null : `${d >= 0 ? "+" : "−"}${Math.abs(d)} %`);

function GoogleG() {
  return (
    <svg width="34" height="34" viewBox="0 0 48 48" aria-hidden>
      <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.2Z" />
      <path fill="#34A853" d="M24 46c6 0 11-2 14.6-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.5 2.1-5.8 0-10.7-3.9-12.4-9.2H4.3v5.7C7.9 40.9 15.4 46 24 46Z" />
      <path fill="#FBBC05" d="M11.6 28c-.5-1.3-.7-2.7-.7-4s.3-2.8.7-4v-5.7H4.3A22 22 0 0 0 2 24c0 3.6.9 6.9 2.3 9.7L11.6 28Z" />
      <path fill="#EA4335" d="M24 10.8c3.3 0 6.2 1.1 8.5 3.3l6.3-6.3C35 4.3 30 2 24 2 15.4 2 7.9 7.1 4.3 14.3l7.3 5.7c1.7-5.3 6.6-9.2 12.4-9.2Z" />
    </svg>
  );
}

export function TuilesStats({ stats, anime }: { stats: StatsAccueil; anime?: boolean }) {
  const tuiles: { href: string; icone: React.ReactNode; valeur: string; label: string; delta: string | null }[] = [
    { href: stats.hrefResultats, icone: <TrendingUp size={32} strokeWidth={2.6} className="text-blue" />, valeur: nb(stats.visites), label: "Visites site", delta: pct(stats.dVisites) },
    { href: stats.hrefResultats, icone: <GoogleG />, valeur: nb(stats.impressions), label: "Impressions", delta: pct(stats.dImpressions) },
    { href: stats.hrefAvis, icone: <Star size={32} strokeWidth={0} fill="#eab308" />, valeur: nb(stats.avis), label: "Nouveaux avis", delta: stats.dAvis === null ? null : `${stats.dAvis >= 0 ? "+" : "−"}${Math.abs(stats.dAvis)}` },
  ];
  return (
    <div className={cn("mb-2.5 grid grid-cols-3 gap-2.5", anime && "da2-entree")}>
      {tuiles.map((t, i) => (
        <Link key={i} href={t.href} className="flex flex-col items-center rounded-[22px] bg-surface px-2 pb-3 pt-3.5 text-center shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
          <span className="flex h-9 items-center justify-center">{t.icone}</span>
          <span className="mt-2 font-title text-[clamp(18px,5vw,24px)] font-extrabold leading-none tracking-[-0.03em] text-title">{t.valeur}</span>
          <span className="mt-1 text-[12px] leading-tight text-text">{t.label}</span>
          {t.delta && <span className="mt-2 rounded-full bg-[#d3f4e0] px-2.5 py-0.5 text-[12px] font-bold text-[#0c7a3f]">{t.delta}</span>}
        </Link>
      ))}
    </div>
  );
}

import { cn } from "@/lib/cn";

/** Photos d'en-tête de la charte ACCO V2 (public/brand/v55). */
export const PHOTOS_ENTETE = {
  dashboard: "/brand/v55/brand-dashboard.jpg",
  clients: "/brand/v55/brand-clients.jpg",
  production: "/brand/v55/brand-production.jpg",
  services: "/brand/v55/brand-services.jpg",
  blogs: "/brand/v55/brand-blogs.jpg",
  pilotage: "/brand/v55/brand-pilotage.jpg",
} as const;
export type PhotoEntete = keyof typeof PHOTOS_ENTETE;

/**
 * En-tête de page de la charte ACCO V2 : sur-titre, grand titre Poppins, sous-titre, actions à droite, photo éditoriale
 * en fondu sur le côté (visible sur mobile pour les bandeaux sombres), trait noir et liseré quatre couleurs en bas. `sombre` : fond noir (accueils).
 */
export function PageHeader({ titre, sousTitre, surTitre = "Espace de travail", actions, photo, sombre, compact, className }: {
  titre: React.ReactNode; sousTitre?: React.ReactNode; surTitre?: React.ReactNode | null; actions?: React.ReactNode; photo?: PhotoEntete; sombre?: boolean; compact?: boolean; className?: string;
}) {
  const fond = sombre ? "#090909" : photo ? "var(--bg)" : "var(--surface-2)";
  const url = photo ? PHOTOS_ENTETE[photo] : null;
  return (
    <header className={cn("relative isolate overflow-hidden border-b", sombre ? "border-black text-white" : "border-title", className)} style={{ background: fond }}>
      {url && (
        <div aria-hidden className={`absolute inset-y-0 right-0 -z-10 w-[46%] bg-cover bg-center sm:block ${sombre ? "opacity-40 sm:opacity-100" : "hidden"}`} style={{ backgroundImage: `linear-gradient(90deg, ${fond} 0%, color-mix(in srgb, ${fond} 45%, transparent) 35%, transparent 70%), url(${url})` }} />
      )}
      <div className={cn("flex flex-col justify-end items-start gap-3 sm:justify-start px-5 py-6 sm:flex-row sm:flex-wrap sm:items-end sm:gap-4 sm:py-7 lg:px-9", compact ? "lg:py-8" : "min-h-[190px] lg:min-h-[239px] lg:py-9")}>
        <div className="min-w-0 w-full max-w-[740px] sm:w-auto sm:flex-[1_1_300px]">
          {surTitre && <p className={cn("mb-3 text-[10px] font-extrabold uppercase tracking-[0.14em]", sombre ? "text-white/80" : "text-text-strong")}>{surTitre}</p>}
          <h1 className={cn("font-title font-extrabold leading-[1.04] tracking-[-0.05em] break-words", compact ? "text-[clamp(28px,3vw,42px)]" : "text-[clamp(28px,6.6vw,36px)] md:text-[clamp(34px,3.8vw,56px)]", sombre ? "!text-white" : "text-title")}>{titre}</h1>
          {sousTitre && <div className={cn("mt-3 max-w-[560px] text-[13px] leading-relaxed", sombre ? "text-white/85" : "text-text")}>{sousTitre}</div>}
        </div>
        {actions && <div className={cn("relative z-10 flex max-w-full flex-wrap items-center gap-2 sm:ml-auto", sombre && "acco-sur-sombre")}>{actions}</div>}
      </div>
      <span aria-hidden className="acco-stripe absolute bottom-0 left-0 h-1 w-32" />
    </header>
  );
}

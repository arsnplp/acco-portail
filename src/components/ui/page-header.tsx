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

/** Fondus de la maquette (theme_v55.css), page par page. */
const FONDUS: Record<PhotoEntete, string> = {
  dashboard: "linear-gradient(90deg,#090909 0%,#090909 59%,rgba(9,9,9,.5) 81%,rgba(9,9,9,.12) 100%)",
  clients: "linear-gradient(90deg,#fff 0%,#fff 58%,rgba(255,255,255,.55) 78%,rgba(255,255,255,.01) 100%)",
  production: "linear-gradient(90deg,#fff 0%,#fff 56%,rgba(255,255,255,.40) 79%,rgba(255,255,255,.02) 100%)",
  services: "linear-gradient(90deg,#fff 0%,#fff 55%,rgba(255,255,255,.40) 77%,rgba(255,255,255,.02) 100%)",
  blogs: "linear-gradient(90deg,#fff 0%,#fff 55%,rgba(255,255,255,.40) 80%,rgba(255,255,255,.02) 100%)",
  pilotage: "linear-gradient(90deg,#0b0b0b 0%,#0b0b0b 58%,rgba(11,11,11,.48) 83%,rgba(11,11,11,.03) 100%)",
};

/**
 * En-tête de page de la charte ACCO V2 : sur-titre, grand titre, sous-titre, actions à droite, photo éditoriale
 * en fondu sur le côté (visible sur mobile pour les bandeaux sombres), trait noir et liseré quatre couleurs en bas. `sombre` : fond noir (accueils).
 */
export function PageHeader({ titre, sousTitre, surTitre = "Espace de travail", actions, photo, sombre, compact, className }: {
  titre: React.ReactNode; sousTitre?: React.ReactNode; surTitre?: React.ReactNode | null; actions?: React.ReactNode; photo?: PhotoEntete; sombre?: boolean; compact?: boolean; className?: string;
}) {
  const fond = sombre ? (photo === "pilotage" ? "#0b0b0b" : "#090909") : photo ? "#fff" : "var(--surface-2)";
  const url = photo ? PHOTOS_ENTETE[photo] : null;
  // Rendu exact de la maquette V5.5 : photo entière calée à droite sur toute la hauteur du bandeau, fondu propre à chaque page ; fond uni sur mobile.
  const photoCss = url ? `${FONDUS[photo!]}, url(${url}) right center / auto 100% no-repeat, ${fond}` : fond;
  return (
    <header className={cn("relative isolate overflow-hidden border-b [background:var(--entete-fond)] sm:[background:var(--entete-photo)]", sombre ? "border-black text-white" : "border-title", className)} style={{ "--entete-fond": fond, "--entete-photo": photoCss, ...(!sombre && photo ? { "--bg": "#fff", "--surface": "#fff", "--surface-2": "#f5f5f5", "--border": "#dedede", "--title": "#090909", "--text": "#4a4a4a", "--text-strong": "#262626" } : {}) } as React.CSSProperties}>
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

import { ArrowDownRightIcon, ArrowUpRightIcon, EyeIcon, MousePointerClickIcon, SearchIcon, TrophyIcon } from "lucide-react";
import { monthLabel } from "@/lib/recaps";

export type SeoQuery = { query: string; clicks: number; impressions: number; position: number };
type Mois = { year: number; month: number; clicks: number; impressions: number; position: number; topQueries: SeoQuery[] };

const nb = (n: number) => n.toLocaleString("fr-FR");

/** Variation par rapport au mois d'avant ; pour la position, plus bas = mieux. */
function Ecart({ actuel, avant, inverse = false }: { actuel: number; avant: number | undefined; inverse?: boolean }) {
  if (avant === undefined || avant === 0) return null;
  const diff = actuel - avant;
  if (Math.abs(diff) < 0.05) return <span className="text-[11px] text-text">stable</span>;
  const mieux = inverse ? diff < 0 : diff > 0;
  const Icone = diff > 0 ? ArrowUpRightIcon : ArrowDownRightIcon;
  const texte = inverse ? `${diff > 0 ? "+" : ""}${diff.toFixed(1)}` : `${diff > 0 ? "+" : ""}${Math.round((diff / avant) * 100)} %`;
  return <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${mieux ? "text-green" : "text-pink"}`}><Icone size={12} aria-hidden /> {texte}</span>;
}

/** Onglet SEO de la prestation Site : récap Search Console des derniers mois synchronisés (tableau SearchStatsMonthly). */
export function SeoRecap({ stats, propriete, enLigne }: { stats: Mois[]; propriete: string | null; enLigne: boolean }) {
  if (stats.length === 0) {
    return (
      <div className="rounded-[10px] border border-border bg-surface p-6 text-sm text-text">
        <p className="font-bold text-title">Pas encore de données Search Console.</p>
        <p className="mt-1">{!enLigne ? "Le récap apparaît une fois le site en ligne." : !propriete ? "Renseignez la propriété Search Console du site (onglet Réglages et production), puis synchronisez ci-dessous." : "Lancez une synchronisation ci-dessous pour récupérer le mois écoulé."}</p>
      </div>
    );
  }
  const [dernier, avant] = stats;
  const max = Math.max(...stats.map((m) => m.clicks), 1);
  const chiffres = [
    { label: "Clics depuis Google", valeur: nb(dernier.clicks), icon: MousePointerClickIcon, ecart: <Ecart actuel={dernier.clicks} avant={avant?.clicks} /> },
    { label: "Impressions", valeur: nb(dernier.impressions), icon: EyeIcon, ecart: <Ecart actuel={dernier.impressions} avant={avant?.impressions} /> },
    { label: "Position moyenne", valeur: dernier.position.toFixed(1), icon: TrophyIcon, ecart: <Ecart actuel={dernier.position} avant={avant?.position} inverse /> },
    { label: "Taux de clic", valeur: dernier.impressions ? `${((dernier.clicks / dernier.impressions) * 100).toFixed(1)} %` : "—", icon: SearchIcon, ecart: null },
  ];
  return (
    <div className="space-y-5">
      <p className="text-[13px] text-text">Mois de <b className="text-title">{monthLabel(dernier.year, dernier.month)}</b>{propriete ? ` · ${propriete}` : ""}{avant ? ` · comparé à ${monthLabel(avant.year, avant.month)}` : ""}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {chiffres.map((c) => (
          <div key={c.label} className="rounded-[10px] border border-border bg-surface p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[12px] font-bold text-text">{c.label}</p>
              <span className="flex size-9 items-center justify-center rounded-[8px] bg-surface-2 text-title"><c.icon size={16} aria-hidden /></span>
            </div>
            <p className="mt-2 font-title text-[32px] leading-none font-extrabold tracking-[-0.04em] text-title">{c.valeur}</p>
            <div className="mt-2 h-4">{c.ecart}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[10px] border border-border bg-surface">
          <h3 className="border-b border-border px-6 py-4 font-title text-[17px] font-extrabold tracking-[-0.035em] text-title">Clics par mois</h3>
          <ul className="space-y-2.5 px-6 py-4">
            {[...stats].reverse().map((m) => (
              <li key={`${m.year}-${m.month}`} className="flex items-center gap-3 text-[13px]">
                <span className="w-28 shrink-0 text-text">{monthLabel(m.year, m.month)}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-blue" style={{ width: `${(m.clicks / max) * 100}%` }} /></span>
                <span className="w-14 shrink-0 text-right font-bold text-title">{nb(m.clicks)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-[10px] border border-border bg-surface">
          <h3 className="border-b border-border px-6 py-4 font-title text-[17px] font-extrabold tracking-[-0.035em] text-title">Principales recherches</h3>
          {dernier.topQueries.length === 0 ? <p className="px-6 py-4 text-sm text-text">Aucune requête remontée ce mois-ci.</p> : (
            <table className="w-full text-[13px]">
              <thead><tr className="text-left text-[11px] tracking-[0.08em] text-text uppercase"><th className="px-6 py-2 font-bold">Recherche</th><th className="px-2 py-2 text-right font-bold">Clics</th><th className="px-2 py-2 text-right font-bold">Impr.</th><th className="px-6 py-2 text-right font-bold">Pos.</th></tr></thead>
              <tbody>
                {dernier.topQueries.slice(0, 10).map((q) => (
                  <tr key={q.query} className="border-t border-border">
                    <td className="max-w-0 truncate px-6 py-2.5 font-semibold text-title">{q.query}</td>
                    <td className="px-2 py-2.5 text-right text-title">{nb(q.clicks)}</td>
                    <td className="px-2 py-2.5 text-right text-text">{nb(q.impressions)}</td>
                    <td className="px-6 py-2.5 text-right text-text">{q.position.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}

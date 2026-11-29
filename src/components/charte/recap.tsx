/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { CheckIcon, DownloadIcon, XIcon, PaletteIcon, ImageIcon, SparklesIcon, MessageCircleIcon, LightbulbIcon, InfoIcon, LayoutIcon, FolderIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { DENSITES, FORMES, MODES, PIECE_KINDS, lab, type Charte } from "@/lib/charte";
import { fmtDate } from "@/lib/format";

export type PieceAffichee = { id: string; kind: string; fileName: string; contentType: string | null; sizeBytes: number; createdAt: Date; url: string | null; image: boolean; action?: React.ReactNode };
export type VoletCharte = "identite" | "esprit";

/** Carte blanche de la nouvelle DA : icône dans un carré beige + titre Poppins, puis le contenu. */
const Bloc = ({ icon: Icon, aa, t, children }: { icon?: LucideIcon; aa?: boolean; t: string; children: React.ReactNode }) => (
  <section className="rounded-[22px] bg-surface p-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
    <h2 className="mb-3 flex items-center gap-3 text-[20px] font-extrabold tracking-[-0.02em] text-title">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-surface-2 text-title">{aa ? <span className="text-[15px] font-bold">Aa</span> : Icon ? <Icon size={20} strokeWidth={1.8} /> : null}</span>
      {t}
    </h2>
    {children}
  </section>
);

/** Onglets du récap : « Mon identité visuelle » / « Mon esprit de marque & conseils ». `base` = URL de la page, le volet passe en ?v=. */
export function VoletsCharte({ base, volet }: { base: string; volet: VoletCharte }) {
  const items: [VoletCharte, string][] = [["identite", "Mon identité visuelle"], ["esprit", "Mon esprit de marque & conseils"]];
  return (
    <div className="mb-4 border-b border-border">
      <ul className="flex gap-1">
        {items.map(([k, l]) => <li key={k} className="min-w-0"><Link href={k === "identite" ? base : `${base}?v=${k}`} className={cn("-mb-px block whitespace-nowrap border-b-[3px] px-1 py-2.5 text-[12px] tracking-[-0.01em]", volet === k ? "border-blue font-bold text-title" : "border-transparent font-medium text-text")}>{l}</Link></li>)}
      </ul>
    </div>
  );
}

/** Récapitulatif de la charte, en lecture : côté client (« Votre DA ») et en aperçu côté équipe. */
export function RecapCharte({ c, pieces, volet = "identite" }: { c: Charte; pieces: PieceAffichee[]; volet?: VoletCharte }) {
  const logos = pieces.filter((p) => p.kind === "logo"), photos = pieces.filter((p) => p.kind === "photo" && p.image && p.url), autres = pieces.filter((p) => p.kind !== "logo" && p.kind !== "photo");
  const logoPrincipal = logos.find((p) => p.image && p.url) ?? null;
  const style = [c.densite && ["Espacements", lab(DENSITES, c.densite)], c.formes && ["Formes", lab(FORMES, c.formes)], c.mode && ["Clair / sombre", lab(MODES, c.mode)]].filter(Boolean) as [string, string][];

  if (volet === "esprit") {
    return (
      <div className="grid gap-3">
        {(c.espritTexte || c.adjectifs.length > 0 || c.ressenti) && (
          <Bloc icon={SparklesIcon} t="L’esprit de ma marque">
            {c.espritTexte && <p className="text-[15px] leading-relaxed text-title">{c.espritTexte}</p>}
            {c.adjectifs.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{c.adjectifs.map((a) => <span key={a} className="rounded-full bg-[#d3f4e0] px-3 py-1.5 text-[13px] font-semibold text-[#0c7a3f]">{a}</span>)}</div>}
            {c.ressenti && <p className="mt-3 text-[14px] text-text">Ce que vos clients doivent ressentir : {c.ressenti}</p>}
          </Bloc>
        )}
        {(c.ton || c.privilegier || c.eviter) && (
          <Bloc icon={MessageCircleIcon} t="Ma façon de communiquer">
            {c.ton && <p className="text-[15px] leading-relaxed text-title">{c.ton}</p>}
            {c.privilegier && <div className="mt-3 rounded-[16px] bg-[#d3f4e0] p-3"><p className="flex items-center gap-1.5 text-[13px] font-bold text-[#0c7a3f]"><CheckIcon size={15} strokeWidth={2.5} /> À privilégier</p><p className="mt-1 text-[14px] text-title">« {c.privilegier} »</p></div>}
            {c.eviter && <div className="mt-2 rounded-[16px] bg-[#fde0dd] p-3"><p className="flex items-center gap-1.5 text-[13px] font-bold text-[#b42318]"><XIcon size={15} strokeWidth={2.5} /> À éviter</p><p className="mt-1 text-[14px] text-title">« {c.eviter} »</p></div>}
          </Bloc>
        )}
        {c.conseils.length > 0 && (
          <Bloc icon={LightbulbIcon} t="Mes conseils ACCO">
            <ol className="grid gap-2">{c.conseils.map((p, i) => <li key={i} className="flex gap-3 rounded-[16px] bg-surface-2 p-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#d3f4e0] text-[12px] font-bold text-title">{String(i + 1).padStart(2, "0")}</span><div><p className="text-[15px] font-bold text-title">{p.titre}</p>{p.texte && <p className="mt-0.5 text-[14px] text-text">{p.texte}</p>}</div></li>)}</ol>
          </Bloc>
        )}
        {c.note && <Bloc icon={InfoIcon} t="Bon à savoir"><p className="whitespace-pre-line text-[14px] text-title">{c.note}</p></Bloc>}
        {!c.espritTexte && !c.ton && c.conseils.length === 0 && !c.note && <p className="text-sm text-text">Cette partie n’est pas encore renseignée.</p>}
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {(logoPrincipal || logos.length > 0) && (
        <section className="rounded-[22px] bg-surface p-3.5 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
          <div className="flex items-center gap-4">
            <div className="relative flex h-[150px] w-[34%] shrink-0 items-center justify-center overflow-hidden rounded-[16px] bg-[#d3f4e0]">
              <span aria-hidden className="absolute left-[18%] top-[14%] h-5 w-[3px] -rotate-[30deg] rounded-full bg-yellow" />
              <span aria-hidden className="absolute left-[10%] top-[26%] h-5 w-[3px] -rotate-[60deg] rounded-full bg-yellow" />
              <span aria-hidden className="absolute right-[12%] top-[22%] size-[62%] rotate-6 rounded-[14px] bg-[#f3efea]" />
              <span className="relative flex size-[62%] -rotate-3 items-center justify-center rounded-[14px] bg-white p-3 shadow-[0_6px_18px_rgba(17,17,17,0.12)]">
                {logoPrincipal ? <img src={logoPrincipal.url!} alt="" className="max-h-full max-w-full object-contain" /> : <ImageIcon className="text-text" />}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-title">Mon logo</h2>
              <p className="mt-1 text-[13px] leading-snug text-text">Votre logo officiel, prêt à être utilisé sur vos supports de communication.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {logos.map((p) => <a key={p.id} href={p.url ?? "#"} target="_blank" rel="noreferrer" className="inline-flex h-10 max-w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-[#111111] px-3 text-[12px] font-bold text-white"><DownloadIcon size={14} strokeWidth={2.2} className="shrink-0" /> {logos.length > 1 ? p.fileName : "Télécharger mon logo"}</a>)}
              </div>
              {logos.length === 1 && <p className="mt-2 text-[12px] text-text">{logos[0].fileName.split(".").pop()?.toUpperCase()} · {Math.round(logos[0].sizeBytes / 1024)} Ko</p>}
            </div>
          </div>
        </section>
      )}
      {c.couleurs.length > 0 && (
        <Bloc icon={PaletteIcon} t="Mes couleurs">
          <div className="grid grid-cols-4 gap-2.5">
            {c.couleurs.map((k, i) => (
              <div key={i} className="min-w-0 text-center">
                <div className="h-14 rounded-[12px]" style={{ background: k.hex }} title={k.nom || undefined} />
                <p className="mt-1.5 text-[11px] font-medium text-text">{k.hex.toUpperCase()}</p>
                {k.nom && <p className="truncate text-[11px] text-muted">{k.nom}</p>}
              </div>
            ))}
          </div>
        </Bloc>
      )}
      {(c.policeTitres || c.policeTextes) && (
        <Bloc aa t="Mes typographies">
          <div className="grid grid-cols-2 gap-2.5">
            {c.policeTitres && <div className="rounded-[16px] bg-surface-2 p-3.5"><p className="text-[32px] font-extrabold leading-none text-title">Aa</p><p className="mt-2 text-[17px] font-extrabold leading-tight text-title">{c.policeTitres}</p><p className="mt-0.5 text-[12px] text-text">Titres et accroches</p></div>}
            {c.policeTextes && <div className="rounded-[16px] bg-surface-2 p-3.5"><p className="text-[32px] leading-none text-title">Aa</p><p className="mt-2 text-[17px] font-extrabold leading-tight text-title">{c.policeTextes}</p><p className="mt-0.5 text-[12px] text-text">Textes et informations</p></div>}
          </div>
          {c.policesNote && <p className="mt-3 whitespace-pre-line text-[14px] text-title">{c.policesNote}</p>}
        </Bloc>
      )}
      <Bloc icon={ImageIcon} t="Mon univers photographique">
          {c.photoTexte && <p className="text-[14px] leading-relaxed text-title">{c.photoTexte}</p>}
          {photos.length === 0 ? (
            <ul className={`grid grid-cols-2 gap-2 ${c.photoTexte ? "mt-3" : ""}`} aria-label="Emplacements des photos du site">
              {[0, 1, 2].map((i) => <li key={i} className={`flex items-center justify-center rounded-[16px] bg-surface-2 text-text/50 ${i === 0 ? "col-span-2 aspect-[16/9]" : "aspect-square"}`}><ImageIcon size={i === 0 ? 30 : 24} strokeWidth={1.5} /></li>)}
            </ul>
          ) : (
            <ul className={`grid gap-2 ${c.photoTexte ? "mt-3" : ""} ${photos.length === 1 ? "grid-cols-1" : photos.length <= 4 ? "grid-cols-2" : "grid-cols-3"}`}>
              {photos.map((p, i) => <li key={p.id} className={`overflow-hidden rounded-[16px] bg-surface-2 ${photos.length === 1 ? "aspect-[16/10]" : photos.length === 3 && i === 0 ? "col-span-2 aspect-[16/9]" : "aspect-square"}`}><img src={p.url!} alt="" className="size-full object-cover" /></li>)}
            </ul>
          )}
      </Bloc>
      {style.length > 0 && <Bloc icon={LayoutIcon} t="Style"><ul className="divide-y divide-border text-[14px]">{style.map(([l, v]) => <li key={l} className="flex justify-between py-2"><span className="text-text">{l}</span><span className="font-bold text-title">{v}</span></li>)}</ul></Bloc>}
      {autres.length > 0 && (
        <Bloc icon={FolderIcon} t="Autres fichiers">
          <ul className="grid gap-2">{autres.map((p) => <li key={p.id} className="flex items-center gap-3 rounded-[16px] bg-surface-2 p-2.5"><span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-surface text-[10px] font-bold uppercase text-text">{p.fileName.split(".").pop()?.slice(0, 4)}</span><div className="min-w-0 flex-1"><p className="truncate text-[14px] font-bold text-title">{p.fileName}</p><p className="text-[11px] text-text">{PIECE_KINDS[p.kind] ?? p.kind} · {fmtDate(p.createdAt)} · {Math.round(p.sizeBytes / 1024)} Ko</p></div>{p.url && <a href={p.url} target="_blank" rel="noreferrer" className="text-[13px] font-bold text-title underline underline-offset-2">Télécharger</a>}{p.action}</li>)}</ul>
        </Bloc>
      )}
      {!logoPrincipal && c.couleurs.length === 0 && !c.policeTitres && !c.photoTexte && <p className="text-sm text-text">Cette partie n’est pas encore renseignée.</p>}
    </div>
  );
}

/* eslint-disable @next/next/no-img-element */
/** Bandeau photo en tête de page (nouvelle DA) : photo pleine largeur, dégradé sombre à gauche, surtitre, titre souligné en jaune, texte et index en bas à droite. */
export function BannierePhoto({ image, surtitre, titre, souligne, texte, index, couleur = "bg-green", position = "68% 40%" }: { image: "home" | "visibility" | "accompagnement" | "season" | "journal"; surtitre: string; titre: React.ReactNode; souligne?: boolean; texte: string; index: string; couleur?: string; position?: string }) {
  return (
    <section className="relative mb-4 flex min-h-[290px] items-center overflow-hidden rounded-[22px] bg-[#111111] text-white">
      <img src={`/bannieres/${image}.jpg`} alt="" aria-hidden className="absolute inset-0 size-full object-cover" style={{ objectPosition: position }} />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,.72)_0%,rgba(0,0,0,.42)_48%,rgba(0,0,0,0)_78%)]" aria-hidden />
      <div className="relative max-w-[82%] px-5 pb-11 pt-6">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[2.4px] text-white/90"><span className={`size-2 rounded-full ${couleur}`} /> {surtitre}</p>
        <h1 className="mt-3 whitespace-nowrap text-[33px] font-extrabold leading-[1.08] tracking-[-0.03em] text-white!">{titre}</h1>
        {souligne && <span aria-hidden className="mt-2 block h-[5px] w-[110px] rounded-full bg-yellow [transform:rotate(-2deg)]" />}
        <p className="mt-3 max-w-[215px] text-[14px] leading-snug text-white/90">{texte}</p>
      </div>
      <span className="absolute bottom-4 right-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[2.4px] text-white"><span className={`size-2 rounded-full ${couleur}`} /> {index}</span>
    </section>
  );
}

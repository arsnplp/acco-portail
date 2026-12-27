/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState, useTransition } from "react";
import { CheckIcon, ImagePlusIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { ajouterModeleClient, retirerModeleClient } from "../actions";

export type ModeleChoix = { id: string; titre: string; url: string | null; ajoutePar: "equipe" | "client" };

/** Réduit l'image (2000 px au plus, JPEG) avant l'envoi, comme les photos. */
async function reduire(f: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (k === 1 && f.size < 900_000) return f;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.88));
    return blob ? new File([blob], f.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }
}

/** Studio → Créer : partir d'un modèle de sa collection (facultatif), ou en ajouter un en déposant une image de référence. */
export function ChoixModele({ modeles: initiaux }: { modeles: ModeleChoix[] }) {
  const [modeles, setModeles] = useState(initiaux);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const ajouter = (f: File | undefined) => {
    if (!f) return;
    setMessage(null);
    start(async () => {
      const fd = new FormData();
      fd.set("image", await reduire(f));
      const r = await ajouterModeleClient(fd);
      if (r.error || !r.modele) { setMessage(r.error ?? "Image refusée."); return; }
      setModeles((l) => [r.modele!, ...l]);
      setChoisi(r.modele.id);
    });
  };
  const retirer = (id: string) => {
    if (!confirm("Retirer ce modèle de votre collection ?")) return;
    start(async () => { await retirerModeleClient(id); setModeles((l) => l.filter((m) => m.id !== id)); if (choisi === id) setChoisi(null); });
  };

  return (
    <div>
      <input type="hidden" name="modeleId" value={choisi ?? ""} />
      <p className="text-sm font-medium text-text-strong">Partir d’un modèle <span className="font-normal text-text">(facultatif)</span></p>
      <p className="mb-2 text-xs text-text">Le visuel reprend la mise en page du modèle choisi, avec votre texte et votre image.</p>
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        <button type="button" onClick={() => setChoisi(null)} aria-pressed={choisi === null} className={cn("flex h-24 w-20 shrink-0 items-center justify-center rounded-[14px] border text-center text-[12px] font-semibold", choisi === null ? "border-title bg-title text-bg" : "border-border text-text")}>Sans modèle</button>
        {modeles.map((m) => (
          <div key={m.id} className="relative shrink-0">
            <button type="button" onClick={() => setChoisi(m.id)} aria-pressed={choisi === m.id} title={m.titre} className={cn("block h-24 w-20 overflow-hidden rounded-[14px] border bg-surface-2", choisi === m.id ? "border-title ring-2 ring-title" : "border-border")}>
              {m.url ? <img src={m.url} alt={m.titre} className="size-full object-cover" /> : <span className="text-[10px] text-text">{m.titre}</span>}
              {choisi === m.id && <span className="absolute left-1 top-1 flex size-5 items-center justify-center rounded-full bg-title text-bg"><CheckIcon size={12} strokeWidth={3} /></span>}
            </button>
            {m.ajoutePar === "client" && <button type="button" disabled={pending} onClick={() => retirer(m.id)} aria-label={`Retirer ${m.titre}`} className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full border border-border bg-surface text-text"><XIcon size={11} /></button>}
          </div>
        ))}
        <button type="button" disabled={pending} onClick={() => input.current?.click()} className="flex h-24 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-border text-center text-[11px] font-semibold text-text disabled:opacity-50">
          <ImagePlusIcon size={18} aria-hidden /> {pending ? "Envoi…" : "Ajouter un modèle"}
        </button>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { ajouter(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {choisi && <p className="mt-1.5 text-xs font-semibold text-title">Modèle choisi : {modeles.find((m) => m.id === choisi)?.titre}</p>}
      {message && <p className="mt-1.5 text-xs text-pink">{message}</p>}
    </div>
  );
}

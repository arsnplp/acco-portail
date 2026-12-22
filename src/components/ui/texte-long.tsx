"use client";

import { useState } from "react";

/** Texte long (notes d'échange…) : coupé après `max` caractères avec « Lire la suite » pour tout afficher, sans jamais perdre la fin. */
export function TexteLong({ texte, max = 400, className }: { texte: string; max?: number; className?: string }) {
  const [ouvert, setOuvert] = useState(false);
  const long = texte.length > max;
  return (
    <p className={className}>
      {long && !ouvert ? `${texte.slice(0, max).trimEnd()}…` : texte}
      {long && (
        <>
          {" "}
          <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOuvert(!ouvert); }} className="whitespace-nowrap text-xs font-semibold text-blue hover:underline">
            {ouvert ? "Réduire" : "Lire la suite"}
          </button>
        </>
      )}
    </p>
  );
}

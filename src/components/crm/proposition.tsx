"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";

type Question = { question: string; choix: string[] };
const titres = {
  situation: "Situation actuelle",
  objectifs: "Objectifs",
  solutions: "Solutions proposées",
};
type Brouillon = Record<keyof typeof titres, string>;
type Resultat<T> = { data: T } | { error: string };

type Props = {
  societe: string;
  notesInitiales?: string;
  analyserAction: (societe: string, notes: string) => Promise<Resultat<Question[]>>;
  redigerAction: (societe: string, notes: string, precisions: string) => Promise<Resultat<Brouillon>>;
};

const champ = "mt-2 w-full rounded-card border border-border bg-bg p-3 text-sm text-title";
const bouton = "rounded-card bg-title px-4 py-2 text-sm font-semibold text-bg disabled:opacity-50";

export function Proposition({ societe, notesInitiales = "", analyserAction, redigerAction }: Props) {
  const id = useId();
  const [notes, setNotes] = useState(notesInitiales);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [reponses, setReponses] = useState<Record<number, { choix: string; autre?: string }>>({});
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null);
  const [message, setMessage] = useState("");
  const [pending, transition] = useTransition();
  const resultatRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (brouillon && message === "Brouillon généré.") resultatRef.current?.focus();
  }, [brouillon, message]);

  function analyser() {
    setMessage("");
    transition(async () => {
      try {
        const resultat = await analyserAction(societe, notes);
        if ("error" in resultat) return setMessage(resultat.error);
        setQuestions(resultat.data);
        setReponses({});
      } catch {
        setMessage("Analyse indisponible. Réessaie dans un instant.");
      }
    });
  }

  function rediger() {
    if (Object.values(reponses).some((r) => r.choix === "Autre" && !r.autre?.trim())) {
      setMessage("Ajoute une réponse dans le champ Autre, ou choisis À confirmer.");
      return;
    }
    const precisions = (questions ?? []).flatMap(({ question }, index) => {
      const reponse = reponses[index];
      const valeur = reponse?.choix === "Autre" ? reponse.autre?.trim() : reponse?.choix;
      return valeur && valeur !== "À confirmer" ? [`${question} ${valeur}`] : [];
    }).join("\n");
    setMessage("");
    transition(async () => {
      try {
        const resultat = await redigerAction(societe, notes, precisions);
        if ("error" in resultat) return setMessage(resultat.error);
        setBrouillon(resultat.data);
        setMessage("Brouillon généré.");
      } catch {
        setMessage("Génération indisponible. Réessaie dans un instant.");
      }
    });
  }

  return (
    <details open={notesInitiales ? true : undefined} className="rounded-card border border-border bg-surface p-4">
      <summary className="cursor-pointer font-semibold text-title">Créer une proposition commerciale</summary>
      <fieldset disabled={pending} className="mt-4 space-y-4">
        <label className="block text-sm font-medium">
          Compte rendu du rendez-vous
          <textarea className={champ} rows={5} value={notes} maxLength={12000} onChange={(event) => {
            setNotes(event.target.value);
            setQuestions(null);
          }} />
        </label>
        <p className="text-xs text-text">Pour dicter, utilise le micro du clavier ou Windows + H dans le champ.</p>
        <button type="button" className={bouton} onClick={analyser} disabled={notes.trim().length < 10}>Analyser le compte rendu</button>
        {questions?.map(({ question, choix }, index) => (
          <fieldset key={question + index} className="space-y-2 border-t border-border pt-3">
            <legend className="text-sm font-semibold text-title">{question}</legend>
            {[...new Set([...choix, "Autre", "À confirmer"])].map((option) => (
              <label key={option} className="flex items-center gap-2 text-sm">
                <input type="radio" name={`${id}-${index}`} checked={reponses[index]?.choix === option} onChange={() => setReponses({ ...reponses, [index]: { ...reponses[index], choix: option } })} />
                {option}
              </label>
            ))}
            {reponses[index]?.choix === "Autre" && (
              <textarea aria-label={`Autre réponse — ${question}`} className={champ} placeholder="Écris ou dicte ta réponse" maxLength={1000} value={reponses[index]?.autre ?? ""} onChange={(event) => setReponses({ ...reponses, [index]: { choix: "Autre", autre: event.target.value } })} />
            )}
          </fieldset>
        ))}
        {questions !== null && <button type="button" className={bouton} onClick={rediger}>Générer le brouillon</button>}
        {brouillon && <h2 tabIndex={-1} ref={resultatRef} className="text-lg font-semibold text-title">Brouillon de la proposition</h2>}
        {brouillon && Object.entries(titres).map(([section, titre]) => (
          <label key={section} className="block text-sm font-medium">
            {titre}
            <textarea className={champ} rows={6} value={brouillon[section as keyof Brouillon]} onChange={(event) => {
              setMessage("");
              setBrouillon({ ...brouillon, [section]: event.target.value });
            }} />
          </label>
        ))}
      </fieldset>
      <p className="mt-2 text-sm text-text" role="status">{pending ? "En cours…" : message}</p>
    </details>
  );
}

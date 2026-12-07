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

const AUTRE = "Autre";
const A_CONFIRMER = "À confirmer";

const champ = "mt-2 w-full rounded-card border border-border bg-bg p-3 text-sm text-title";
const bouton = "rounded-card bg-title px-4 py-2 text-sm font-semibold text-bg disabled:opacity-50";

export function Proposition({ societe, notesInitiales = "", analyserAction, redigerAction }: Props) {
  const id = useId();
  const [notes, setNotes] = useState(notesInitiales);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [reponses, setReponses] = useState<Record<number, { choix: string[]; autre?: string }>>({});
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null);
  const [afficherBrouillon, setAfficherBrouillon] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, transition] = useTransition();
  const resultatRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (afficherBrouillon) {
      resultatRef.current?.scrollIntoView({ block: "start" });
      resultatRef.current?.focus({ preventScroll: true });
    }
  }, [afficherBrouillon]);

  function basculerChoix(index: number, option: string, coche: boolean) {
    setReponses((actuelles) => {
      const reponse = actuelles[index];
      const precedents = reponse?.choix ?? [];
      const choix = !coche
        ? precedents.filter((valeur) => valeur !== option)
        : option === A_CONFIRMER
          ? [A_CONFIRMER]
          : [...precedents.filter((valeur) => valeur !== A_CONFIRMER), option];
      return { ...actuelles, [index]: { ...reponse, choix } };
    });
  }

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
    if (Object.values(reponses).some((r) => r.choix.includes(AUTRE) && !r.autre?.trim())) {
      setMessage("Ajoute une réponse dans le champ Autre, ou choisis À confirmer.");
      return;
    }
    const precisions = (questions ?? []).flatMap(({ question }, index) => {
      const reponse = reponses[index];
      const valeurs = reponse?.choix.filter((option) => option !== A_CONFIRMER)
        .map((option) => option === AUTRE ? reponse.autre?.trim() : option).filter(Boolean);
      return valeurs?.length ? [`${question} ${valeurs.join(" · ")}`] : [];
    }).join("\n");
    setMessage("");
    transition(async () => {
      try {
        const resultat = await redigerAction(societe, notes, precisions);
        if ("error" in resultat) return setMessage(resultat.error);
        setBrouillon(resultat.data);
        setAfficherBrouillon(true);
        setMessage("Brouillon généré.");
      } catch {
        setMessage("Génération indisponible. Réessaie dans un instant.");
      }
    });
  }

  return (
    <details open={notesInitiales ? true : undefined} className="rounded-card border border-border bg-surface p-4">
      <summary className="cursor-pointer font-semibold text-title">Créer une proposition commerciale</summary>
      {!afficherBrouillon && <fieldset disabled={pending} className="mt-4 space-y-4">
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
            {[...new Set([...choix, AUTRE, A_CONFIRMER])].map((option) => (
              <label key={option} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`${id}-${index}`} checked={reponses[index]?.choix.includes(option) ?? false} onChange={(event) => basculerChoix(index, option, event.target.checked)} />
                {option}
              </label>
            ))}
            {reponses[index]?.choix.includes(AUTRE) && (
              <textarea aria-label={`Autre réponse — ${question}`} className={champ} placeholder="Écris ou dicte ta réponse" maxLength={1000} value={reponses[index]?.autre ?? ""} onChange={(event) => setReponses({ ...reponses, [index]: { ...reponses[index], autre: event.target.value } })} />
            )}
          </fieldset>
        ))}
        {questions !== null && <button type="button" className={bouton} onClick={rediger}>Générer le brouillon</button>}
      </fieldset>}
      {afficherBrouillon && brouillon && (
        <section className="mt-4 space-y-4" aria-labelledby={`${id}-brouillon`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id={`${id}-brouillon`} tabIndex={-1} ref={resultatRef} className="scroll-mt-6 text-lg font-semibold text-title">Brouillon de la proposition</h2>
            <button type="button" className={bouton} onClick={() => { setAfficherBrouillon(false); setMessage(""); }}>Modifier les réponses</button>
          </div>
          {Object.entries(titres).map(([section, titre]) => (
            <label key={section} className="block text-sm font-medium">
              {titre}
              <textarea className={champ} rows={6} value={brouillon[section as keyof Brouillon]} onChange={(event) => setBrouillon({ ...brouillon, [section]: event.target.value })} />
            </label>
          ))}
        </section>
      )}
      <p className="mt-2 text-sm text-text" role="status">{pending ? "En cours…" : message}</p>
    </details>
  );
}

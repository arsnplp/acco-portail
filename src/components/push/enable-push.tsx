"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CarteNotifications, TuilesStats, type StatsAccueil } from "@/components/client/accueil-da2";

type State = "unsupported" | "denied" | "off" | "on" | "loading";

/** Une promesse qui échoue au bout de `ms` : le bouton ne reste jamais bloqué sur « Un instant… ». */
const avecDelai = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("delai")), ms))]);

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function EnablePush({ compact = false, texte = "Soyez prévenu dès qu’un client vous écrit.", da2 = false, stats = null }: { compact?: boolean; texte?: string; da2?: boolean; stats?: StatsAccueil | null }) {
  const [state, setState] = useState<State>("loading");
  // Accueil : après activation, la carte noire glisse vers la gauche puis laisse place aux chiffres.
  const [sortie, setSortie] = useState(false);
  const [arrivee, setArrivee] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: State = "unsupported";
      if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
        if (Notification.permission === "denied") next = "denied";
        else {
          try {
            const reg = await navigator.serviceWorker.register("/sw.js");
            const sub = await reg.pushManager.getSubscription();
            next = sub ? "on" : "off";
          } catch { next = "unsupported"; }
        }
      }
      if (!cancelled) setState(next);
    })();
    return () => { cancelled = true; };
  }, []);

  const [echec, setEchec] = useState(false);
  async function enable() {
    setState("loading"); setEchec(false);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState(perm === "denied" ? "denied" : "off");
      const reg = await avecDelai(navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready), 10_000);
      const sub = await avecDelai(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) }), 15_000);
      const res = await avecDelai(fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) }), 15_000);
      if (!res.ok) throw new Error("api");
      if (da2 && stats) { setSortie(true); setArrivee(true); await new Promise((r) => setTimeout(r, 450)); }
      setState("on");
    } catch {
      setEchec(true); setState("off");
    }
  }

  async function disable() {
    setState("loading");
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setState("off");
  }

  // Nouvelle DA : la carte noire de la maquette est toujours affichée, son texte et son bouton suivent l'état.
  if (da2) {
    const titre = "Soyez alerté quand un client vous écrit.";
    if (state === "on" && stats) return <TuilesStats stats={stats} anime={arrivee} />;
    if (state === "on") return <CarteNotifications titre={titre} texte="Les notifications sont activées sur cet appareil : vous ne manquerez aucune demande." note={<button type="button" onClick={disable} className="underline underline-offset-2">Désactiver sur cet appareil</button>} />;
    if (state === "denied") return <CarteNotifications titre={titre} texte="Les notifications sont bloquées dans les réglages de votre navigateur. Autorisez-les pour ne manquer aucune demande." />;
    if (state === "unsupported") return <CarteNotifications titre={titre} texte="Activez les notifications pour ne manquer aucune demande." note="Sur iPhone, ajoutez d’abord l’app à votre écran d’accueil (Partager → « Sur l’écran d’accueil »), puis revenez ici." />;
    return <div className={sortie ? "da2-sortie" : undefined}><CarteNotifications titre={titre} texte="Activez les notifications pour ne manquer aucune demande." bouton={state === "loading" ? "Un instant…" : "Activer les notifications"} onClick={enable} disabled={state === "loading"} note={echec ? "L’activation n’a pas abouti. Réessayez, ou vérifiez que les notifications sont autorisées pour ce site." : undefined} /></div>;
  }
  if (state === "unsupported") {
    return compact ? null : (
      <p className="text-xs text-muted">
        Pour recevoir les notifications sur iPhone, ajoutez d’abord l’app à votre écran d’accueil (Partager → « Sur l’écran d’accueil »), puis revenez ici.
      </p>
    );
  }
  if (state === "denied") return compact ? null : <p className="text-xs text-pink">Les notifications sont bloquées dans les réglages de votre navigateur.</p>;
  if (state === "on") {
    if (compact) return null;
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-green"><Check size={16} /> Notifications activées sur cet appareil</p>
        {!compact && <Button variant="ghost" size="sm" onClick={disable}><BellOff size={14} /> Désactiver</Button>}
      </div>
    );
  }
  if (state === "loading" && compact) return null;
  if (compact) {
    return (
      <div className="mb-6 flex items-center justify-between gap-3 rounded-card border border-border bg-surface px-4 py-3">
        <p className="text-sm text-text-strong">{texte}</p>
        <Button variant="secondary" size="sm" onClick={enable}><Bell size={14} /> Activer</Button>
      </div>
    );
  }
  return (
    <Button onClick={enable} disabled={state === "loading"} className="h-12 w-full whitespace-nowrap rounded-full bg-[#111111] px-4 text-[14px] font-bold text-white">
      <Bell size={16} /> {state === "loading" ? "…" : "Activer les notifications sur cet appareil"}
    </Button>
  );
}

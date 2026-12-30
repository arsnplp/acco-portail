import { Resend } from "resend";
import { getSecret } from "@/lib/settings";

const FROM = process.env.EMAIL_FROM ?? "Acco <contact@acco-lab.fr>";
/** Expéditeur des mails de l'app (affiché dans les aperçus). */
export const EXPEDITEUR = FROM;
const APP = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/** Envoie un email via Resend. Sans clé (dev), on journalise seulement. */
export async function sendEmail(opts: { to: string; subject: string; html: string; text?: string }) {
  const key = await getSecret("resend_api_key");
  if (!key) {
    console.info(`[email non envoyé — clé Resend absente] à ${opts.to} : ${opts.subject}`);
    return { sent: false as const };
  }
  const resend = new Resend(key);
  const { data, error } = await resend.emails.send({ from: FROM, to: opts.to, subject: opts.subject, html: opts.html, text: opts.text });
  if (error) {
    console.error("[email]", error);
    return { sent: false as const, error: error.message };
  }
  return { sent: true as const, id: data?.id ?? null };
}

/** Dernier événement d'un mail chez Resend (sent, delivered, opened, bounced…), ou null si inconnu. */
export async function statutEmail(id: string): Promise<string | null> {
  const key = await getSecret("resend_api_key");
  if (!key) return null;
  const { data, error } = await new Resend(key).emails.get(id);
  if (error || !data) return null;
  return data.last_event ?? null;
}

/** Gabarit commun : sobre, lisible sur téléphone. */
export function layout(title: string, bodyHtml: string, cta?: { label: string; href: string }) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f4f4f5;font-family:Inter,Helvetica,Arial,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden"><tr><td style="background:#0e0e0f;padding:18px 28px">
<img src="${APP}/brand/acco-wordmark-600.png" alt="Acco" height="22" style="height:22px;display:block">
</td></tr><tr><td style="padding:24px 28px 0">
<h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0e0e0f">${title}</h1>
<div style="font-size:15px;line-height:1.55;color:#3f3f46">${bodyHtml}</div>
${cta ? `<p style="margin:24px 0 8px"><a href="${cta.href}" style="display:inline-block;background:#0e0e0f;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">${cta.label}</a></p>` : ""}
</td></tr><tr><td style="padding:16px 28px 24px;font-size:12px;color:#a1a1aa">Acco · agence web, Paris · <a href="${APP}/compte" style="color:#a1a1aa">Gérer mes notifications</a></td></tr></table>
</td></tr></table></body></html>`;
}

export const appUrl = (path: string) => `${APP}${path}`;

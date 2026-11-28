import { redirect } from "next/navigation";

/** Plus de chat côté client : l'ancienne page Messages renvoie vers Accompagnement → Mes échanges (e-mails). */
export default function MessagesPage() { redirect("/accompagnement/echanges"); }

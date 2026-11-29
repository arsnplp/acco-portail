/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import Link from "next/link";
import { Bell, UserRound } from "lucide-react";
import { BottomNavDa2 } from "./bottom-nav-da2";

/** En-tête de la nouvelle DA : accès au compte à gauche, logo au centre (trait quatre couleurs), cloche à droite. */
export function HeaderDa2({ avatarUrl, nonLues = 0 }: { avatarUrl?: string | null; nonLues?: number }) {
  return (
    <header className="sticky top-0 z-30 bg-bg/92 backdrop-blur" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto grid h-[58px] max-w-lg grid-cols-[1fr_auto_1fr] items-center px-4">
        <Link href="/compte" aria-label="Mon compte" className="flex size-10 items-center justify-center rounded-[12px] bg-surface-2 text-title">
          {avatarUrl ? <span className="size-7 overflow-hidden rounded-full"><img src={avatarUrl} alt="" className="size-full object-cover" /></span> : <UserRound size={20} strokeWidth={1.8} />}
        </Link>
        <Link href="/" aria-label="Accueil" className="flex flex-col items-center gap-1">
          <Image src="/brand/acco-wordmark-600.png" alt="Acco" width={600} height={134} priority className="brand-logo h-[20px] w-auto select-none" draggable={false} />
          <span className="da2-rainbow h-[3px] w-[64px] rounded-full" aria-hidden />
        </Link>
        <Link href="/#quoi-de-neuf" aria-label="Quoi de neuf" className="relative ml-auto flex size-10 items-center justify-center rounded-[12px] bg-surface-2 text-title">
          <Bell size={19} strokeWidth={1.8} />
          {nonLues > 0 && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-pink ring-2 ring-surface-2" aria-hidden />}
        </Link>
      </div>
    </header>
  );
}

export { BottomNavDa2 };

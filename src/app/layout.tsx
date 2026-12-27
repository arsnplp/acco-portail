import type { Metadata, Viewport } from "next";
import { getTheme } from "@/lib/theme";
import "./globals.css";
import { RegisterServiceWorker } from "@/components/push/register-sw";

// Police : Arial, comme la maquette V5.5 telle qu’elle s’affiche (elle n’embarque ni Inter ni Poppins).

export const metadata: Metadata = {
  title: { default: "Acco", template: "%s · Acco" },
  description: "Votre espace client Acco : vos sites, vos demandes, vos résultats.",
  applicationName: "Acco",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Acco", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Mode jour / nuit choisi par l'utilisateur (cookie posé par le bouton soleil / lune), appliqué dès le serveur : pas de flash.
  const theme = await getTheme();
  return (
    <html lang="fr" data-theme={theme} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <RegisterServiceWorker />
        {children}
      </body>
    </html>
  );
}

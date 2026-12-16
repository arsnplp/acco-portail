import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pas de badge « N » de Next.js en bas à gauche en développement : il cachait l'onglet Accueil sur téléphone.
  devIndicators: false,
  // Retour arrière / onglets instantanés : la page visitée reste en cache côté navigateur 30 s.
  // agentUpgrade: false → l'alerte de mise à jour Next.js n'interrompt plus `next build` (elle a cassé un déploiement).
  // serverActions.bodySizeLimit : par défaut Next refuse un formulaire de plus de 1 Mo, donc presque toute photo ; 30 Mo = la limite de nginx.
  experimental: { staleTimes: { dynamic: 30, static: 180 }, agentUpgrade: false, serverActions: { bodySizeLimit: "30mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "yihzyaephrlbejhwyufs.supabase.co" }],
  },
};

export default nextConfig;

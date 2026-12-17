/** @type {import("next").NextConfig} */
// France Politique draait als eigen app en wordt onder /politiek getoond (rewrite, geen redirect). Alleen deze twee paden.
const FP_ORIGIN = (process.env.FP_ORIGIN || "https://france-politique.vercel.app").replace(/\/+$/, "");
const nextConfig = {
  async rewrites() {
    return [
      { source: "/politiek", destination: `${FP_ORIGIN}/politiek` },
      { source: "/politiek/:pad*", destination: `${FP_ORIGIN}/politiek/:pad*` },
    ];
  },
  async headers() {
    // Het beheeroverzicht is nooit voor zoekmachines of tussenopslag.
    return [{ source: "/beheer/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
            // De redactie-app (/redactie) is nooit voor zoekmachines of tussenopslag.
            { source: "/redactie/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
            { source: "/redactie", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
            // Inbedvenster (/inbed): bewust in een iframe op de eigen sites; geen X-Frame-Options, wel frame-ancestors met alleen die sites.
            { source: "/inbed", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://www.nederlanders.fr https://nederlanders.fr https://*.ning.com https://infofrankrijk.com https://*.infofrankrijk.com https://infopoche.fr https://www.infopoche.fr" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
            // De zijbalk staat ook op de proefadressen van het nieuwe Nederlanders.fr (17-12-2026), zodat proefleden hem vóór de overstap zien.
            // Die twee adressen mogen eruit als het forum op www.nederlanders.fr staat.
            { source: "/inbed/zijbalk", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://www.nederlanders.fr https://nederlanders.fr https://*.ning.com https://infofrankrijk.com https://*.infofrankrijk.com https://infopoche.fr https://www.infopoche.fr https://v2.nederlanders.fr https://nlfr-v2.vercel.app" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
            // Los blok "Belangrijk voor u?" (04-12-2026), ook voor Infopoche (met en zonder www).
            { source: "/inbed/peil", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://www.nederlanders.fr https://nederlanders.fr https://*.ning.com https://infofrankrijk.com https://*.infofrankrijk.com https://infopoche.fr https://www.infopoche.fr https://if-mobiel.vercel.app" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
            { source: "/beheer", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] }];
  },
};
export default nextConfig;

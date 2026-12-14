import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./huisstijl.css";
import "./site.css";
import Script from "next/script";
import { BASIS_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(BASIS_URL),
  title: { default: "Nieuws uit Frankrijk voor Nederlanders en Belgen", template: "%s | Nieuws uit Frankrijk" },
  description: "Dagelijks nieuws uit Frankrijk in gewoon Nederlands: eigen samenvattingen uit meerdere bronnen, met een controle vóór plaatsing en een koppeling met PEIL.",
  openGraph: { type: "website", locale: "nl_NL", siteName: "Nieuws uit Frankrijk" },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body>
        <a className="sla-over" href="#inhoud">Direct naar de inhoud</a>
        <div id="canet-slot" style={{ minHeight: 66 }} />
        <Script src="https://nlfr-menu.vercel.app/canet.js" strategy="afterInteractive" />
        {children}
        <footer>
          <div className="wrap">
            <span>Een uitgave van Communities Abroad</span>
            <span>
              <a href="/werkwijze">Bronnen en werkwijze</a> · <a href="/beeldmateriaal">Beeldmateriaal</a> · <a href="/werkwijze#correcties">Correcties</a> · <a href="mailto:info@nederlanders.fr">Contact</a>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}

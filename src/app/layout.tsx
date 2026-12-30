import type { Metadata, Viewport } from "next";
import { Antonio, Fraunces, Inter, Mountains_of_Christmas } from "next/font/google";
import "./globals.css";
import { SnowLayer } from "@/components/SnowProvider";

const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["600"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "600"] });
const antonio = Antonio({ variable: "--font-antonio", subsets: ["latin"], weight: ["200", "400"] });
const christmas = Mountains_of_Christmas({ variable: "--font-christmas", subsets: ["latin"], weight: ["700"] });

export const metadata: Metadata = {
  title: "Secret Santa",
  description: "Organise ton Secret Santa : tirage au sort confidentiel et e-mails pour chaque participant.",
  appleWebApp: { title: "Secret Santa" },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#1c0408" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${fraunces.variable} ${inter.variable} ${christmas.variable} ${antonio.variable}`}>
      <body className="relative min-h-dvh">
        <SnowLayer />
        <div className="relative z-10 flex min-h-dvh flex-col">{children}</div>
      </body>
    </html>
  );
}

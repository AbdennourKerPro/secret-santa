import type { Metadata, Viewport } from "next";
import { Antonio, Fraunces, Inter, Mountains_of_Christmas } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { SiteMenu, SiteMenuPlaceholder } from "@/components/SiteMenu";
import { SnowLayer } from "@/components/SnowProvider";
import { accountsEnabled } from "@/lib/account/config";
import { currentAccount } from "@/lib/account/session";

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
        <Suspense fallback={<SiteMenuPlaceholder />}><VisitorMenu /></Suspense>
        <div className="relative z-10 flex min-h-dvh flex-col">{children}</div>
      </body>
    </html>
  );
}

/** The menu knows who is signed in. Until the session is read, it shows what a visitor sees. */
async function VisitorMenu() {
  const accounts = accountsEnabled();
  const owner = accounts ? await currentAccount() : null;
  return <SiteMenu email={owner?.email} accounts={accounts} />;
}

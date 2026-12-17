import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Club Major A-6 | Casablanca Running Club",
  description: "Club Major A-6 — Group Casablanca Running. Un groupe de course à pied privé avec entraîneurs et sorties de loisirs de qualité.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}

import type { ReactNode } from "react";
import "./globals.css";
export const viewport = { themeColor: "#1a1033", colorScheme: "dark" };
export const metadata = { title: "Chifoumi", icons: { icon: "/logo.svg" } };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,800&family=Lilita+One&display=swap" /></head><body>{children}</body></html>;
}

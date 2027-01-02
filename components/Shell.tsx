import Link from "next/link";
import type { ReactNode } from "react";
import { db } from "@/lib/db";

export default function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="wax min-h-dvh p-4">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 text-sm font-bold">
        <Link href="/" className="mr-auto flex w-full items-center justify-center gap-3 sm:w-auto">
          <img src="/logo.svg" alt="" className="h-12 w-12 -rotate-6 rounded-2xl bg-amber-50 p-1 shadow-[4px_4px_0_#ff8a1f]" />
          <span className="brand text-3xl">Chifoumi</span>
        </Link>
        {[["/classe", "Match classé"], ["/tournoi", "Tournoi"], ["/classement", "Classement"], ["/compte", "Profil"]].map(([href, name]) => (
          <Link key={href} href={href} className="flex-1 whitespace-nowrap rounded-full bg-white/10 px-2 py-2 text-center text-xs sm:flex-none sm:px-4 sm:text-sm">{name}</Link>
        ))}
      </nav>
      <div className="mx-auto max-w-5xl py-6 text-center">{db ? children : "Supabase n’est pas configuré (.env.local)."}</div>
    </main>
  );
}

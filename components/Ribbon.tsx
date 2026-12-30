"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { db, type Profile } from "@/lib/db";

/** Les meilleurs joueurs réels ; rien n'est affiché tant qu'il n'y en a pas. */
export default function Ribbon() {
  const [list, setList] = useState<Profile[]>([]);
  useEffect(() => {
    db?.from("profiles").select("*").or("wins.gt.0,losses.gt.0").order("rating", { ascending: false }).limit(10).then(({ data }) => setList(data ?? []));
  }, []);
  if (!list.length) return null;
  return (
    <div className="flex items-center gap-2 overflow-x-auto p-3 text-sm whitespace-nowrap">
      <Link href="/classement" className="brand text-lg text-amber-300">Classement →</Link>
      {list.map((p, i) => (
        <span key={p.id} className={`rounded-full px-4 py-2 ${i < 3 ? "bg-amber-400 text-[#1a1033]" : "bg-white/10"}`}>
          <b>{i + 1}</b> · {p.country} · {p.pseudo} · <b>{p.rating}</b>
        </span>
      ))}
    </div>
  );
}

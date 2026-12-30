"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { db, type Profile } from "@/lib/db";

export default function Ranking() {
  const [list, setList] = useState<Profile[] | null>(null);
  useEffect(() => {
    db?.from("profiles").select("*").or("wins.gt.0,losses.gt.0").order("rating", { ascending: false }).limit(50).then(({ data }) => setList(data ?? []));
  }, []);
  return (
    <Shell>
      <h1 className="brand mb-4 text-4xl">Classement</h1>
      {!list ? "Chargement…" : !list.length ? "Aucun match classé pour le moment." : (
        <ol className="space-y-2">
          {list.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-3 rounded-full px-5 py-3 ${i < 3 ? "bg-amber-400 text-[#1a1033]" : "bg-white/10"}`}>
              <b>{i + 1}</b><span className="text-xs font-bold">{p.country}</span><span>{p.pseudo}</span><b className="ml-auto">{p.rating}</b>
            </li>
          ))}
        </ol>
      )}
    </Shell>
  );
}

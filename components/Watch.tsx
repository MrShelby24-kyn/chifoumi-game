"use client";
import { useEffect, useState } from "react";
import Hand3D from "@/components/Hand3D";
import { db } from "@/lib/db";
import type { Move } from "@/lib/game";

type View = { a: string; b: string; s1: number; s2: number; round: number; done: boolean; last: Move[] | null; comments: { id: number; who: string; body: string }[] | null };

export default function Watch({ id, onBack }: { id: string; onBack: () => void }) {
  const [v, setV] = useState<View | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const refresh = async () => {
      const { data, error } = await db!.rpc("watch", { d: id });
      if (error) return setError(error.message);
      setV(data);
    };
    refresh();
    const t = setInterval(refresh, 1500);
    return () => clearInterval(t);
  }, [id]);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const { error } = await db!.rpc("add_comment", { d: id, t: text });
    if (error) return setError(error.message.includes("doucement") ? "Attendez deux secondes entre deux messages." : error.message);
    setText(""); setError("");
  }
  return (
    <>
      <button onClick={onBack} className="underline">← Retour au tableau</button>
      {v && (
        <>
          <p className="my-2 font-bold">{v.a} <span className="brand mx-2 text-3xl text-amber-300">{v.s1} : {v.s2}</span> {v.b}</p>
          <p className="text-sm">{v.done ? "Match terminé" : `Manche ${v.round} en cours`}</p>
          <div className="grid grid-cols-2">
            <Hand3D mirror={false} move={v.last?.[0] ?? 0} skin="#8d5a41" sleeve="#ff8a1f" />
            <Hand3D mirror move={v.last?.[1] ?? 0} skin="#edbd9c" sleeve="#7b4dff" />
          </div>
          <div className="rounded-2xl bg-black/40 p-3 text-left">
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {!v.comments && <li className="text-sm opacity-70">Aucun commentaire. Les deux joueurs ne les voient pas pendant le match.</li>}
              {v.comments?.map((c) => <li key={c.id}><b className="text-amber-300">{c.who}</b> {c.body}</li>)}
            </ul>
            <form onSubmit={send} className="mt-2 flex gap-2">
              <input value={text} maxLength={140} onChange={(e) => setText(e.target.value)} aria-label="Commentaire" placeholder="Votre commentaire" className="min-w-0 flex-1 rounded-xl bg-white/10 p-3" />
              <button className="rounded-xl bg-orange-500 px-4 font-bold text-[#1a1033]">Envoyer</button>
            </form>
          </div>
        </>
      )}
      <p role="status" className="py-2">{error}</p>
    </>
  );
}

"use client";
import { useEffect, useState } from "react";
import Table, { type Result } from "@/components/Table";
import { db } from "@/lib/db";
import type { Move } from "@/lib/game";

type State = { opponent: string; me: number; them: number; mine: Move | null; last: Move[] | null; won: boolean | null };

export default function Duel({ id, onDone }: { id: string; onDone: () => void }) {
  const [s, setS] = useState<State | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    const refresh = async () => { const { data } = await db!.rpc("duel_state", { d: id }); if (data) setS(data); };
    refresh();
    const t = setInterval(refresh, 1200);
    return () => clearInterval(t);
  }, [id]);
  // Les joueurs lisent les commentaires, sans pouvoir répondre pendant leur match.
  const [comments, setComments] = useState<{ id: number; who: string; body: string }[]>([]);
  useEffect(() => {
    const refresh = async () => { const { data } = await db!.rpc("watch", { d: id }); if (data) setComments(data.comments ?? []); };
    const t = setInterval(refresh, 2500);
    return () => clearInterval(t);
  }, [id]);
  useEffect(() => {
    if (!s) return;
    if (s.mine !== null) setPending(true);
    else if (pending && s.last) { setPending(false); setResult((r) => ({ mine: s.last![0], theirs: s.last![1], n: (r?.n ?? 0) + 1 })); }
  }, [s]); // eslint-disable-line
  async function play(m: Move) {
    const { error } = await db!.rpc("duel_play", { d: id, m });
    if (error) return;
    setPending(true);
    setS((v) => v && { ...v, mine: m });
  }
  if (!s) return <p>Préparation du match…</p>;
  return (
    <>
      <Table them={s.opponent} target={3} score={[s.me, s.them]} locked={s.mine} result={result} over={s.won !== null} onPlay={play} onAgain={onDone} againLabel="Retour au tableau" />
      {comments.length > 0 && (
        <ul aria-label="Commentaires du public" className="mx-auto mt-3 max-h-24 max-w-md space-y-1 overflow-y-auto rounded-2xl bg-black/40 p-3 text-left text-sm">
          {comments.slice(-5).map((c) => <li key={c.id}><b className="text-amber-300">{c.who}</b> {c.body}</li>)}
        </ul>
      )}
    </>
  );
}

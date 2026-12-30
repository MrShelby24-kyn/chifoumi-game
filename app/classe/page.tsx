"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import Table, { type Result } from "@/components/Table";
import { db } from "@/lib/db";
import { type Move } from "@/lib/game";

type State = { opponent: string | null; rating: number; me: number; them: number; mine: Move | null; last: Move[] | null; won: boolean | null; delta: number | null };

export default function Ranked() {
  const [duel, setDuel] = useState<string | null>(null);
  const [s, setS] = useState<State | null>(null);
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState(false);
  // La manche est jouée quand mon coup verrouillé disparaît côté serveur.
  useEffect(() => {
    if (!s) return;
    if (s.mine !== null) setPending(true);
    else if (pending && s.last) { setPending(false); setResult((r) => ({ mine: s.last![0], theirs: s.last![1], n: (r?.n ?? 0) + 1 })); }
  }, [s]); // eslint-disable-line

  async function search() {
    const { data, error } = await db!.rpc("find_match");
    if (error) return setMsg("Connectez-vous dans « Profil » pour jouer en classé.");
    setMsg(""); setS(null); setResult(null); setPending(false); setDuel(data);
  }
  useEffect(() => {
    if (!duel) return;
    const refresh = async () => { const { data } = await db!.rpc("duel_state", { d: duel }); if (data) setS(data); };
    refresh();
    const id = setInterval(refresh, 1500);
    return () => clearInterval(id);
  }, [duel]);

  async function play(m: Move) {
    const { error } = await db!.rpc("duel_play", { d: duel, m });
    if (error) return setMsg("Coup refusé.");
    setPending(true);
    setS((v) => v && { ...v, mine: m });
  }
  const over = s && s.won !== null;

  return (
    <Shell>
      {!duel ? (
        <button onClick={search} className="ticket mx-auto bg-orange-500 text-[#1a1033]"><b>Chercher un adversaire</b><span>Le premier à 3 manches gagne</span></button>
      ) : !s?.opponent ? (
        <p className="brand animate-pulse text-3xl">Recherche d’un adversaire…</p>
      ) : (
        <>
          <p className="mb-2">Contre <b>{s.opponent}</b> ({s.rating} points){over ? `, ${s.won ? "+" : "-"}${s.delta} points` : ""}</p>
          <Table key={duel} them={s.opponent} target={3} score={[s.me, s.them]} locked={s.mine} result={result} over={!!over} onPlay={play} onAgain={search} />
        </>
      )}
      <p role="alert" className="py-3">{msg} {msg && <Link href="/compte" className="underline">Profil</Link>}</p>
    </Shell>
  );
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import Table, { type Result } from "@/components/Table";
import { db } from "@/lib/db";
import { type Move } from "@/lib/game";

type State = { bot: number | null; opponent: string | null; rating: number; me: number; them: number; mine: Move | null; last: Move[] | null; won: boolean | null; delta: number | null };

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
    if (error) {
      // On n’invite à se connecter que si personne n’est connecté ; sinon on montre la vraie erreur.
      const { data: auth } = await db!.auth.getSession();
      return setMsg(auth.session ? `La recherche a échoué : ${error.message}` : "Connectez-vous dans « Profil » pour jouer en classé.");
    }
    setMsg(""); setS(null); setResult(null); setPending(false); setDuel(data);
  }
  useEffect(() => {
    if (!duel) return;
    const refresh = async () => { const { data } = await db!.rpc("duel_state", { d: duel }); if (data) setS(data); };
    refresh();
    const id = setInterval(refresh, 1500);
    return () => clearInterval(id);
  }, [duel]);

  // Tant qu’il n’y a personne : on relance la recherche, puis un bot prend la place après 15 s.
  const waiting = !!duel && !s?.opponent;
  useEffect(() => {
    if (!waiting) return;
    const start = Date.now();
    const id = setInterval(async () => {
      if (Date.now() - start > 15000) {
        const { error } = await db!.rpc("start_bot", { d: duel });
        if (error) setMsg(error.message.includes("limite") ? "Limite de 10 matchs contre des bots par jour atteinte. On attend un vrai joueur." : "Bot indisponible.");
      } else {
        const { data } = await db!.rpc("find_match");
        if (data && data !== duel) { setS(null); setDuel(data); }
      }
    }, 3000 + Math.random() * 1000);
    return () => clearInterval(id);
  }, [waiting, duel]);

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
        <p className="brand animate-pulse text-3xl">Recherche d’un adversaire… <span className="mt-2 block text-base">Sans joueur après 15 secondes, un adversaire IA te défie.</span></p>
      ) : (
        <>
          <p className="mb-2">Contre <b>{s.opponent}</b> {s.bot ? <span className="rounded-full bg-violet-500 px-2 py-0.5 text-xs font-bold" title="Joueur contrôlé par l’ordinateur">IA</span> : `(${s.rating} points)`}{over ? `, ${s.won ? "+" : "-"}${s.delta} points` : ""}</p>
          <Table key={duel} them={s.bot ? `${s.opponent} · IA` : s.opponent} target={3} score={[s.me, s.them]} locked={s.mine} result={result} over={!!over} onPlay={play} onAgain={search} />
        </>
      )}
      <p role="alert" className="py-3">{msg} {msg && <Link href="/compte" className="underline">Profil</Link>}</p>
    </Shell>
  );
}

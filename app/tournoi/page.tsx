"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import Duel from "@/components/Duel";
import Watch from "@/components/Watch";
import { db } from "@/lib/db";

type Match = { round: number; pos: number; a: string; b: string; s1: number; s2: number; winner: 1 | 2 | null };
type Tour = { size: number; started: boolean; players: string[]; mine: string | null; matches: Match[] | null; public: boolean; next: string | null; member: boolean; voted: boolean; votes: number };
const NAMES: Record<number, string> = { 2: "Finale", 4: "Demi-finales", 8: "Quarts de finale", 16: "8es de finale" };

export default function Tournament() {
  const [input, setInput] = useState("");
  const [code, setCode] = useState("");
  const [t, setT] = useState<Tour | null>(null);
  const [duel, setDuel] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [ids, setIds] = useState<Record<string, string>>({});
  const [declined, setDeclined] = useState(false);
  const [watching, setWatching] = useState<string | null>(null);
  useEffect(() => { setInput(new URLSearchParams(location.search).get("code") ?? ""); }, []);

  const fail = (m: string) => setMsg(m.includes("connexion") ? "Connectez-vous dans « Profil » pour jouer un tournoi." : m);
  async function create(n: number) {
    const { data, error } = await db!.rpc("tour_create", { n });
    if (error) return fail(error.message);
    setMsg(""); setCode(data);
  }
  async function online(n: number) {
    const { data, error } = await db!.rpc("tour_public", { n });
    if (error) return fail(error.message);
    setMsg(""); setCode(data);
  }
  async function join() {
    const c = input.trim().toLowerCase();
    const { error } = await db!.rpc("tour_join", { c });
    if (error) return fail(error.message);
    setMsg(""); setCode(c);
  }
  useEffect(() => {
    if (!code) return;
    const refresh = async () => {
      const { data, error } = await db!.rpc("tour_state", { c: code });
      if (error) return setMsg(error.message);
      setT(data);
      const { data: matchIds } = await db!.rpc("tour_matches_ids", { c: code });
      setIds(matchIds ?? {});
      if (data.next && data.member) { setDuel(null); setWatching(null); setT(null); setDeclined(false); setCode(data.next); }
    };
    refresh();
    const id = setInterval(refresh, 2000);
    return () => clearInterval(id);
  }, [code]);

  const rounds = t ? Array.from({ length: Math.log2(t.size) }, (_, i) => t.size >> i) : [];
  const final = t?.matches?.find((m) => m.round === rounds.length && m.winner);

  return (
    <Shell>
      {duel ? <Duel key={duel} id={duel} onDone={() => setDuel(null)} /> : watching ? <Watch key={watching} id={watching} onBack={() => setWatching(null)} /> : !code ? (
        <div className="mx-auto flex max-w-sm flex-col gap-3">
          <h1 className="brand text-4xl">Tournoi</h1>
          <b>Contre des inconnus : tes points sont en jeu</b>
          <div className="flex gap-2">
            {[4, 8, 16].map((n) => <button key={n} onClick={() => online(n)} className="flex-1 rounded-2xl bg-violet-500 py-4 font-bold">À {n}</button>)}
          </div>
          <p>Entre amis, pour le plaisir :</p>
          <div className="flex gap-2">
            {[4, 8, 16].map((n) => <button key={n} onClick={() => create(n)} className="flex-1 rounded-2xl bg-orange-500 py-4 font-bold text-[#1a1033]">Créer à {n}</button>)}
          </div>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Code du tournoi" aria-label="Code du tournoi" className="rounded-2xl bg-white/10 p-4 text-center" />
          <button onClick={join} className="rounded-2xl bg-emerald-500 py-4 font-bold text-[#05251a]">Rejoindre</button>
        </div>
      ) : !t ? "Chargement…" : (
        <>
          <p>Code : <b className="brand text-2xl text-amber-300">{code}</b>{" "}
            <button className="underline" onClick={() => navigator.clipboard.writeText(`${location.origin}/tournoi?code=${code}`).then(() => setMsg("Lien copié."))}>Copier le lien</button>
          </p>
          {!t.started ? (
            <>
              <p className="brand my-3 text-3xl">{t.players.length} / {t.size} joueurs</p>
              <ul className="flex flex-wrap justify-center gap-2">{t.players.map((p) => <li key={p} className="rounded-full bg-white/10 px-4 py-2">{p}</li>)}</ul>
              <p className="mt-3">Le tournoi démarre dès que la salle est pleine. Restez sur cette page.</p>
            </>
          ) : (
            <>
              {final && <p className="brand my-3 text-4xl text-amber-300">🏆 Champion : {final.winner === 1 ? final.a : final.b}</p>}
              {t.mine && <button onClick={() => setDuel(t.mine)} className="ticket mx-auto my-3 animate-pulse bg-orange-500 text-[#1a1033]"><b>Jouer mon match</b><span>Entre vite : 30 secondes d’absence et c’est forfait</span></button>}
              <div className="my-4 flex gap-3 overflow-x-auto text-left">
                {rounds.map((players, r) => (
                  <div key={players} className="flex min-w-44 flex-1 flex-col justify-around gap-3">
                    <h2 className="brand text-center text-lg">{NAMES[players]}</h2>
                    {Array.from({ length: players / 2 }, (_, pos) => {
                      const m = t.matches?.find((x) => x.round === r + 1 && x.pos === pos);
                      return (
                        <div key={pos} className="rounded-2xl bg-black/40 p-2 text-sm">
                          {([1, 2] as const).map((side) => (
                            <p key={side} className={`flex justify-between gap-2 ${m?.winner === side ? "font-bold text-amber-300" : m?.winner ? "opacity-50" : ""}`}>
                              <span className="truncate">{m ? (side === 1 ? m.a : m.b) : "À venir"}</span><span>{m ? (side === 1 ? m.s1 : m.s2) : ""}</span>
                            </p>
                          ))}
                          {m && ids[`${r + 1}-${pos}`] && (
                            <button onClick={() => setWatching(ids[`${r + 1}-${pos}`])} className="mt-1 w-full rounded-full bg-white/10 py-1 text-xs font-bold">{m.winner ? "Revoir le score" : "Regarder en direct"}</button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {final && t?.member && !t.next && !declined && !duel && !watching && (
        <div role="dialog" aria-label="Revanche" className="fixed inset-0 z-20 grid place-items-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-amber-300 bg-[#1a1033] p-6">
            <h2 className="brand text-3xl">On reprend ?</h2>
            <p className="my-2">{t.votes} / {t.size} joueurs ont accepté. Nouveau tirage quand tout le monde est d’accord.</p>
            <button disabled={t.voted} onClick={() => db!.rpc("tour_vote", { c: code })} className="w-full rounded-2xl bg-orange-500 py-3 font-bold text-[#1a1033] disabled:opacity-60">{t.voted ? "En attente des autres…" : "J’accepte"}</button>
            <button onClick={() => setDeclined(true)} className="mt-3 underline">Non merci</button>
          </div>
        </div>
      )}
      <p role="status" className="py-3">{msg}</p>
    </Shell>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Table, { type Result } from "@/components/Table";
import { db } from "@/lib/db";
import type { Move } from "@/lib/game";

type State = { round: number; mine: Move | null; theirs: Move | null; here: boolean; wins: number; losses: number };
const field = "rounded-2xl bg-white/10 p-4 text-center";

export default function Online() {
  const [input, setInput] = useState("");
  const [stake, setStake] = useState("");
  const [room, setRoom] = useState<{ code: string; token: string } | null>(null);
  const [s, setS] = useState<State | null>(null);
  const [met, setMet] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [base, setBase] = useState<[number, number]>([0, 0]);
  const [msg, setMsg] = useState("");
  const seen = useRef<number | null>(null);
  const end = useRef<[number, number] | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    setInput(q.get("code") ?? ""); setStake((q.get("mise") ?? "").slice(0, 60));
  }, []);

  async function join(code: string) {
    if (!db || code.length < 4) return setMsg("Code d’au moins 4 caractères.");
    let token = sessionStorage.getItem("pfc-token");
    if (!token) sessionStorage.setItem("pfc-token", (token = crypto.randomUUID()));
    const { data, error } = await db.rpc("join_room", { c: code, t: token });
    if (error || !data) return setMsg(error ? "Connexion impossible." : "Ce salon est complet.");
    setMsg(""); setRoom({ code, token });
  }

  useEffect(() => {
    if (!db || !room) return;
    const refresh = async () => {
      const { data, error } = await db!.rpc("room_state", { c: room.code, t: room.token });
      setMsg(error ? "Connexion perdue, nouvelle tentative…" : "");
      if (!data) return;
      const d = data as State;
      const both = d.mine !== null && d.theirs !== null;
      if (seen.current === null) { seen.current = both ? d.round : d.round - 1; setBase([d.wins, d.losses]); }
      else if (both && d.round > seen.current) { seen.current = d.round; setResult({ mine: d.mine!, theirs: d.theirs!, n: d.round }); }
      setS(d);
      if (d.here) setMet(true);
    };
    refresh();
    const id = setInterval(refresh, 1200);
    return () => clearInterval(id);
  }, [room]);

  async function play(m: Move) {
    const { error } = await db!.rpc("play", { c: room!.code, t: room!.token, m });
    if (error) return setMsg("Coup refusé, réessayez.");
    setS((v) => v && { ...v, mine: m, theirs: v.mine === null ? v.theirs : null });
  }
  // Fin de match : on fige les totaux, pour que les deux joueurs repartent du même point.
  const reached = s && Math.max(s.wins - base[0], s.losses - base[1]) >= 2;
  if (reached && !end.current) end.current = [s.wins, s.losses];
  const totals = end.current ?? (s ? [s.wins, s.losses] : base);
  const score: [number, number] = [totals[0] - base[0], totals[1] - base[1]];
  const again = () => { if (!end.current) return; setBase(end.current); end.current = null; setResult(null); };
  const link = () => `${location.origin}/online?code=${room!.code}&mise=${encodeURIComponent(stake)}`;

  return (
    <main className="wax min-h-dvh overflow-x-hidden p-3 text-center">
      <Link href="/" className="float-left rounded-full bg-black/30 px-4 py-2 text-sm font-bold">← Accueil</Link>
      <h1 className="brand mb-4 text-4xl text-amber-300">Entre amis</h1>
      {!db ? <p>Supabase n’est pas configuré (.env.local).</p> : !room ? (
        <div className="mx-auto flex max-w-sm flex-col gap-3">
          <input className={field} maxLength={60} placeholder="La mise (ex. le perdant paie le garba)" aria-label="La mise" value={stake} onChange={(e) => setStake(e.target.value)} />
          <button className="ticket bg-orange-500 text-center text-[#1a1033]" onClick={() => join(Math.random().toString(36).slice(2, 8))}><b>Créer un salon</b></button>
          <input className={field} placeholder="Code d’invitation" aria-label="Code d’invitation" value={input} onChange={(e) => setInput(e.target.value.trim().toLowerCase())} />
          <button className="ticket bg-emerald-500 text-center text-[#05251a]" onClick={() => join(input)}><b>Rejoindre</b></button>
        </div>
      ) : (
        <>
          <p className="mb-2 clear-both">Code : <b>{room.code}</b> · {s?.here ? "Ami connecté" : "En attente de ton ami"}{" "}
            <button className="underline" onClick={() => navigator.clipboard.writeText(link()).then(() => setMsg("Lien copié."), () => setMsg(link()))}>Copier le lien d’invitation</button>
          </p>
          {met && <Table them="Ton ami" target={2} score={score} locked={s && s.theirs === null ? s.mine : null} result={result} over={!!end.current} onPlay={play} onAgain={again} stake={stake} />}
        </>
      )}
      <p role="status" className="py-2 break-all">{msg}</p>
    </main>
  );
}

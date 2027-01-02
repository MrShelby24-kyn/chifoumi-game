"use client";
import { useEffect, useState } from "react";
import { motion, MotionConfig } from "motion/react";
import Hand3D from "@/components/Hand3D";
import { shareCard } from "@/lib/share";
import { useArm } from "@/lib/arm";
import { db } from "@/lib/db";
import { muted, setMuted, sounds, unlock } from "@/lib/sound";
import { judge, MOVES, type Move, type Outcome } from "@/lib/game";

export type Result = { mine: Move; theirs: Move; n: number };
type Props = { them: string; target: number; score: [number, number]; locked: Move | null; result: Result | null; over: boolean; onPlay: (m: Move) => void; onAgain: () => void; stake?: string; againLabel?: string };
const COLOR: Record<Outcome, string> = { win: "bg-blue-600", lose: "bg-red-600", draw: "bg-slate-500" };
const WORD: Record<Outcome, string> = { win: "Gagné !", lose: "Perdu…", draw: "Égalité" };

export default function Table({ them, target, score, locked, result, over, onPlay, onAgain, stake = "", againLabel = "Rejouer" }: Props) {
  const [phase, setPhase] = useState<"choose" | "shake" | "show">("choose");
  const [log, setLog] = useState<Result[]>([]);
  const [time, setTime] = useState(20);
  const arm = useArm();
  const [off, setOff] = useState(false);
  useEffect(() => {
    setOff(muted());
    window.addEventListener("pointerdown", unlock);
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);
  const [me, setMe] = useState("Moi");
  useEffect(() => {
    db?.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: p } = await db!.from("profiles").select("pseudo").eq("id", data.user.id).single();
      if (p) setMe(p.pseudo);
    });
  }, []);
  const [icons, setIcons] = useState<string[]>([]);

  // Une nouvelle manche : les poings se secouent, puis les gestes se révèlent.
  useEffect(() => {
    if (!result) { setLog([]); setPhase("choose"); return; }
    setPhase("shake");
    sounds.shake();
    const a = setTimeout(() => { setPhase("show"); sounds[judge(result.mine, result.theirs)](); setLog((l) => [...l.slice(-9), result]); }, 1500);
    const b = setTimeout(() => setPhase("choose"), 4000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [result?.n]); // eslint-disable-line

  const open = phase === "choose" && locked === null && !over;
  useEffect(() => { if (open) setTime(20); }, [open]);
  useEffect(() => {
    if (!open) return;
    if (time <= 0) { onPlay(Math.floor(Math.random() * 3) as Move); return; }
    if (time <= 5) sounds.tick();
    const id = setTimeout(() => setTime(time - 1), 1000);
    return () => clearTimeout(id);
  }, [open, time]); // eslint-disable-line

  const shown = phase === "show" && result;
  // Le résultat final attend que la dernière manche soit révélée.
  const done = over && (!result || log.at(-1)?.n === result.n);
  const outcome = shown ? judge(result.mine, result.theirs) : null;
  const won = score[0] > score[1];
  const card = (move: Move | null) => (
    <div className="grid h-20 w-16 place-items-center sm:h-28 sm:w-20 rounded-xl border border-amber-200/30 bg-black/50 p-1 text-xs font-bold">
      {move === null ? <span className="brand text-4xl">?</span> : <>{icons[move] && <img src={icons[move]} alt="" />}{MOVES[move]}</>}
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3">
        <button onClick={() => { setMuted(!off); setOff(!off); unlock(); }} aria-pressed={!off} className="self-end rounded-full bg-black/30 px-3 py-1 text-xs font-bold">{off ? "🔇 Son coupé" : "🔊 Son"}</button>
        {stake && <p className="rounded-full bg-orange-500 px-4 py-1 font-bold text-[#1a1033]">La mise : {stake}</p>}
        <div className="flex items-center gap-4">
          {[0, 1].map((side) => (
            <div key={side} className={`flex gap-1 ${side ? "order-3" : ""}`}>
              {Array.from({ length: target }, (_, i) => <span key={i} className={`size-3 rounded-full border border-amber-300 ${i < score[side] ? "bg-amber-300" : ""}`} />)}
            </div>
          ))}
          <b className="brand order-2 text-2xl">{done ? "Match terminé" : `Premier à ${target}`}</b>
        </div>

        <div className="grid w-full grid-cols-2 gap-3 text-xs">
          {["Vous", them].map((name, side) => (
            <div key={side} className={`rounded-xl bg-black/30 p-2 ${side ? "text-right" : "text-left"}`}>
              <b className="text-sm">{name}</b>
              <div className={`mt-1 flex min-h-6 flex-wrap gap-1 ${side ? "justify-end" : ""}`}>
                {log.map((r) => {
                  const o = side ? judge(r.theirs, r.mine) : judge(r.mine, r.theirs);
                  const m = side ? r.theirs : r.mine;
                  return <span key={r.n} title={MOVES[m]} className={`grid h-6 w-5 place-items-center rounded font-bold ${COLOR[o]}`}>{MOVES[m][0]}</span>;
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="relative h-[19rem] w-full overflow-hidden sm:h-[clamp(15rem,min(38vw,42vh),25rem)]">
          {[0, 1].map((side) => {
            const winner = done && (side ? !won : won);
            const loser = done && !winner;
            return (
            <motion.div key={side} className={`absolute top-1/2 -translate-y-1/2 sm:w-[46%] ${done ? "w-[40%]" : "w-1/2"} ${side ? "right-0" : "left-0"}`}
              initial={{ x: side ? 300 : -300 }}
              animate={phase === "shake" ? { x: 0, y: [0, -45, 0, -45, 0, -45, 0], scale: 1 } : { x: 0, y: winner ? [0, -28, 0] : loser ? 30 : 0, scale: winner ? 1.12 : loser ? 0.88 : 1 }}
              transition={{ duration: phase === "shake" ? 1.5 : 0.6, y: winner ? { repeat: Infinity, duration: 0.8 } : undefined }}>
              <div className={loser ? "flip grayscale-[60%] opacity-70" : winner ? "brightness-110" : ""}>
              <Hand3D mirror={side === 1} skin={side ? "#edbd9c" : arm.skin} sleeve={side ? "#4556d8" : arm.sleeve}
                move={done ? 3 : shown ? (side ? result.theirs : result.mine) : 0} onReady={side ? undefined : setIcons} />
              </div>
              {done && <p className={`brand absolute inset-x-0 -bottom-6 text-2xl ${winner ? "text-amber-300" : "text-rose-300"}`}>{winner ? "Gagnant" : "Perdant"}</p>}
            </motion.div>
            );
          })}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between gap-2 py-1 sm:justify-center" aria-live="polite">
            {done ? (
              <>
                <p className="brand text-3xl text-amber-300 sm:text-4xl">{won ? "Victoire" : "Défaite"}</p>
                <p className="brand text-3xl sm:text-5xl">{score[0]} – {score[1]}</p>
                <div className="flex gap-2 text-sm"><button onClick={onAgain} className="pointer-events-auto rounded-full bg-amber-300 px-6 py-2 font-bold text-emerald-950">{againLabel}</button>
                <button onClick={() => shareCard({ me, them, score, stake, icons, rounds: log })} className="pointer-events-auto rounded-full bg-white/15 px-6 py-2 font-bold">Partager ma carte</button></div>
              </>
            ) : (
              <>
                {open && <div className="brand grid size-14 place-items-center rounded-full border-4 border-amber-300 text-3xl">{time}</div>}
                {outcome && <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} className="brand text-4xl text-amber-300">{WORD[outcome]}</motion.p>}
                <div className="flex items-center gap-2">
                  {card(shown ? result.mine : locked)}<b className="brand text-2xl text-amber-300">VS</b>{card(shown ? result.theirs : null)}
                </div>
              </>
            )}
          </div>
          {(outcome === "win" || (done && won)) && Array.from({ length: 28 }, (_, i) => (
            <motion.i key={i} className="absolute left-1/2 top-1/3 h-3 w-2" style={{ background: ["#fcd34d", "#f97316", "#22c55e", "#fff"][i % 4] }}
              animate={{ x: Math.cos(i * 2.4) * (80 + i * 7), y: [0, -100 - (i % 5) * 20, 200], rotate: i * 90, opacity: [1, 1, 0] }} transition={{ duration: 1.8 }} />
          ))}
        </div>

        <div className="flex justify-center gap-3">
          {MOVES.map((name, i) => (
            <motion.button key={name} disabled={!open} onClick={() => { unlock(); sounds.pick(); onPlay(i as Move); }} whileHover={{ y: -12, rotate: 0 }} whileTap={{ scale: 0.92 }}
              style={{ rotate: (i - 1) * 6 }} className={`h-28 w-24 rounded-2xl sm:h-36 border-2 bg-emerald-950 p-2 font-bold shadow-xl disabled:opacity-40 ${locked === i ? "border-amber-300" : "border-white/20"}`}>
              {icons[i] && <img src={icons[i]} alt="" />}
              <span className="brand text-lg">{name}</span>
            </motion.button>
          ))}
        </div>
      </div>
    </MotionConfig>
  );
}

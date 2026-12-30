"use client";
import { useRef, useState } from "react";
import Home from "@/components/Home";
import Table, { type Result } from "@/components/Table";
import { judge, randomMove, type Move } from "@/lib/game";
import { counter, predict } from "@/lib/brain";

export default function Page() {
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [locked, setLocked] = useState<Move | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [sage, setSage] = useState(false);
  const [read, setRead] = useState({ hit: 0, tried: 0, last: "" });
  const past = useRef<Move[]>([]);
  const over = Math.max(...score) >= 2;
  const reset = () => { clearTimeout(timer.current); setResult(null); setScore([0, 0]); setLocked(null); };

  function play(mine: Move) {
    if (!past.current.length) try { past.current = JSON.parse(localStorage.getItem("chifoumi-coups") ?? "[]"); } catch {}
    // La prédiction est faite AVANT d’ajouter le coup en cours : il ne triche pas.
    const guess = sage ? predict(past.current) : null;
    // Une part de hasard pour qu’il reste imprévisible.
    const theirs = guess !== null && Math.random() < 0.85 ? counter(guess) : randomMove();
    past.current = [...past.current, mine].slice(-200);
    try { localStorage.setItem("chifoumi-coups", JSON.stringify(past.current)); } catch {}
    const o = judge(mine, theirs);
    setLocked(null);
    setResult({ mine, theirs, n: (result?.n ?? 0) + 1 });
    // Le score change au moment de la révélation.
    timer.current = setTimeout(() => {
      setScore(([a, b]) => [a + +(o === "win"), b + +(o === "lose")]);
      if (guess !== null) setRead((r) => ({ hit: r.hit + +(guess === mine), tried: r.tried + 1, last: guess === mine ? "Il avait lu ton coup !" : "Tu l’as surpris." }));
    }, 1500);
  }

  if (!started) return <Home onPlay={() => setStarted(true)} />;
  return (
    <main className="min-h-dvh overflow-x-hidden p-2 sm:p-3">
      <button onClick={() => { reset(); setStarted(false); }} className="rounded-full bg-black/30 px-4 py-2 text-sm font-bold">← Accueil</button>
      <div className="my-2 flex flex-wrap items-center justify-center gap-2 text-sm font-bold">
        {[false, true].map((v) => (
          <button key={String(v)} aria-pressed={sage === v} onClick={() => { reset(); setRead({ hit: 0, tried: 0, last: "" }); setSage(v); }}
            className={`rounded-full px-4 py-2 ${sage === v ? "bg-amber-300 text-emerald-950" : "bg-black/30"}`}>{v ? "Le Vieux Père" : "Le Petit (hasard)"}</button>
        ))}
        {sage && <p className="w-full text-center text-amber-200" aria-live="polite">{read.tried ? `${read.last} Coups devinés : ${read.hit} sur ${read.tried}.` : "Il t’observe. Joue quelques manches."}</p>}
      </div>
      <Table them={sage ? "Le Vieux Père" : "Le Petit"} target={2} score={score} locked={locked} result={result} over={over} onPlay={play} onAgain={reset} />
    </main>
  );
}

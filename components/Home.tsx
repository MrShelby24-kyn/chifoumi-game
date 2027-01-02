"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, MotionConfig } from "motion/react";
import Hand3D from "@/components/Hand3D";
import { MOVES, type Move } from "@/lib/game";
import Ribbon from "@/components/Ribbon";

// Même composition en triangle que le logo.
const HANDS = [
  { skin: "#8d5a41", sleeve: "#ff8a1f", mirror: false, box: "left-1/2 -translate-x-1/2 -top-[4%]", turn: "rotate-90", from: { y: -260 } },
  { skin: "#c98d68", sleeve: "#14a06a", mirror: false, box: "-left-[4%] bottom-[2%]", turn: "-rotate-[35deg]", from: { x: -260, y: 160 } },
  { skin: "#edbd9c", sleeve: "#7b4dff", mirror: true, box: "-right-[4%] bottom-[2%]", turn: "rotate-[35deg]", from: { x: 260, y: 160 } },
];

export default function Home({ onPlay }: { onPlay: () => void }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => s + 1), 2400);
    return () => clearInterval(id);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <main className="wax flex min-h-dvh flex-col overflow-hidden">
        <nav className="flex items-center justify-between gap-2 p-3 sm:p-4">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="" className="h-10 w-10 -rotate-6 sm:h-14 sm:w-14 rounded-2xl bg-amber-50 p-1 shadow-[4px_4px_0_#ff8a1f]" />
            <b className="brand text-2xl sm:text-3xl">Chifoumi</b>
          </div>
          <div className="flex gap-1 text-xs font-bold sm:gap-2 sm:text-sm"><Link href="/classement" className="rounded-full bg-white/10 px-4 py-2">Classement</Link><Link href="/compte" className="rounded-full bg-white/10 px-4 py-2">Profil</Link></div>
        </nav>

        <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-2 p-3 sm:gap-6 sm:p-4 lg:grid-cols-2">
          <section className="flex flex-col gap-[clamp(0.5rem,1.6vh,1rem)] text-center lg:text-left">
            <h1 className="text-[clamp(2.25rem,min(11vw,9vh),4.5rem)] font-extrabold leading-[0.95]">
              Règle ça<br />
              <span className="inline-block -rotate-2 rounded-2xl bg-orange-500 px-4 pb-2 text-[#1a1033]">à la main.</span>
            </h1>
            <p className="mx-auto max-w-md text-sm text-violet-100 sm:text-lg lg:mx-0">Affronte des joueurs du monde entier à pierre-feuille-ciseaux.<br />Lis ton adversaire et gagne.</p>
            <Link href="/classe" className="ticket bg-orange-500 text-[#1a1033]">
              <b>Match classé</b><span>Adversaire au hasard, tes points sont en jeu</span>
            </Link>
            <Link href="/online" className="ticket bg-amber-50 text-[#1a1033]">
              <b>Salon privé entre amis</b><span>Crée un code, ton môgô le rejoint</span>
            </Link>
            <Link href="/tournoi" className="ticket bg-violet-500 text-white">
              <b>Tournoi</b><span>Entre amis ou contre des inconnus, jusqu’à la finale</span>
            </Link>
            <button onClick={onPlay} className="ticket bg-emerald-500 text-[#05251a]">
              <b>S’échauffer contre l’IA</b><span>Sans compte, tout de suite</span>
            </button>
            <ul className="hidden flex-wrap gap-2 text-sm sm:flex">
              {["Pierre casse ciseaux", "Ciseaux coupent feuille", "Feuille couvre pierre"].map((r) => (
                <li key={r} className="rounded-full bg-white/10 px-3 py-1">{r}</li>
              ))}
            </ul>
          </section>

          <div aria-hidden className="relative order-first mx-auto aspect-square w-full max-w-[min(14rem,28vh)] lg:order-none lg:max-w-[min(36rem,72vh)]">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 30, ease: "linear" }}
              className="absolute inset-[16%] rounded-full border-4 border-dashed border-amber-300/40" />
            <motion.p key={step} initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              className="absolute inset-x-0 top-[52%] text-center text-base font-extrabold text-amber-300 lg:text-2xl">
              {MOVES[step % 3]} !
            </motion.p>
            {HANDS.map((h, i) => (
              <motion.div key={h.sleeve} className={`absolute w-[54%] ${h.box}`}>
                <motion.div initial={h.from} animate={{ x: 0, y: 0 }} transition={{ type: "spring", delay: i * 0.15, bounce: 0.4 }}>
                  <motion.div animate={{ y: [0, -14, 0] }} transition={{ repeat: Infinity, duration: 2.4, delay: i * 0.3 }}>
                    <div className={h.turn}>
                      <Hand3D mirror={h.mirror} skin={h.skin} sleeve={h.sleeve} move={((step + i) % 3) as Move} />
                    </div>
                  </motion.div>
                </motion.div>
              </motion.div>
            ))}
          </div>
        </div>
        <Ribbon />
      </main>
    </MotionConfig>
  );
}

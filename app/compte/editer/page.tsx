"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Shell from "@/components/Shell";
import HandUp from "@/components/HandUp";
import { db } from "@/lib/db";
import { SKINS, SLEEVES, useArm, type Arm } from "@/lib/arm";
import { MOVES, type Move } from "@/lib/game";

export default function Editor() {
  const router = useRouter();
  const saved = useArm();
  const [draft, setDraft] = useState<Arm | null>(null);
  const [who, setWho] = useState<{ pseudo: string; country: string } | null>(null);
  const [msg, setMsg] = useState("");
  const arm = draft ?? saved;

  useEffect(() => {
    db?.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/compte");
      const { data: p } = await db!.from("profiles").select("pseudo,country").eq("id", data.user.id).single();
      if (p) setWho(p);
    });
  }, [router]);

  async function save() {
    const { error: profileError } = await db!.rpc("set_profile", { p: who!.pseudo.trim(), c: who!.country });
    if (profileError) return setMsg("Pseudo déjà pris ou invalide.");
    const { error } = await db!.auth.updateUser({ data: { arm } });
    if (error) return setMsg("Enregistrement impossible, réessayez.");
    router.push("/compte");
  }

  return (
    <Shell>
      <h1 className="brand mb-4 text-4xl">Mon éditeur</h1>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border-4 border-double border-amber-300/70 bg-black/30 p-4"><HandUp arm={arm} /></div>
        <div className="space-y-4 rounded-3xl bg-black/30 p-4 text-left">
          <div>
            <b>Geste affiché</b>
            <div className="mt-2 flex gap-2">
              {MOVES.map((name, i) => (
                <button key={name} aria-pressed={arm.move === i} onClick={() => setDraft({ ...arm, move: i as Move })}
                  className={`flex-1 rounded-2xl py-3 font-bold ${arm.move === i ? "bg-amber-300 text-emerald-950" : "bg-white/10"}`}>{name}</button>
              ))}
            </div>
          </div>
          {([["skin", "Peau", SKINS], ["sleeve", "Manche", SLEEVES]] as const).map(([key, label, colors]) => (
            <div key={key}>
              <b>{label}</b>
              <div className="mt-2 flex flex-wrap gap-2">
                {colors.map((color, i) => (
                  <button key={color} aria-label={`${label} ${i + 1}`} aria-pressed={arm[key] === color} onClick={() => setDraft({ ...arm, [key]: color })}
                    className={`size-10 rounded-full border-2 ${arm[key] === color ? "border-amber-300 ring-2 ring-amber-300" : "border-white/30"}`} style={{ background: color }} />
                ))}
              </div>
            </div>
          ))}
          {who && (
            <div className="flex gap-2">
              <input value={who.pseudo} maxLength={16} aria-label="Pseudo" onChange={(e) => setWho({ ...who, pseudo: e.target.value })} className="min-w-0 flex-1 rounded-xl bg-white/10 p-3" />
              <input value={who.country} maxLength={2} aria-label="Pays (2 lettres)" onChange={(e) => setWho({ ...who, country: e.target.value.toUpperCase() })} className="w-16 rounded-xl bg-white/10 p-3 text-center" />
            </div>
          )}
          <button disabled={!who} onClick={save} className="w-full rounded-2xl bg-orange-500 py-4 font-bold text-[#1a1033] disabled:opacity-50">Enregistrer</button>
          <p role="status">{msg}</p>
        </div>
      </div>
    </Shell>
  );
}

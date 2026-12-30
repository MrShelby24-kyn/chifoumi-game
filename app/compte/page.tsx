"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import Shell from "@/components/Shell";
import HandUp from "@/components/HandUp";
import { db, type Profile } from "@/lib/db";
import { MOVES } from "@/lib/game";
import { useArm } from "@/lib/arm";

type Mode = "login" | "signup" | "forgot" | "reset";
const TITLE: Record<Mode, string> = { login: "Se connecter", signup: "Créer un compte", forgot: "Mot de passe oublié", reset: "Nouveau mot de passe" };
const field = "rounded-2xl bg-white/10 p-4";

export default function Account() {
  const [mode, setMode] = useState<Mode>("login");
  const [p, setP] = useState<Profile | null>(null);
  const [rank, setRank] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const arm = useArm();
  const [user, setUser] = useState<User | null>(null);
  const [problem, setProblem] = useState("");

  async function load(user?: User) {
    setUser(user ?? null);
    setProblem("");
    if (!user) return setP(null);
    let { data, error: failed } = await db!.from("profiles").select("*").eq("id", user.id).single();
    if (failed) {
      setProblem(failed.message);
      return setP(null);
    }
    const wanted = user.user_metadata?.pseudo;
    if (data?.pseudo.startsWith("Joueur-") && wanted) {
      const { error } = await db!.rpc("set_profile", { p: wanted, c: data.country });
      if (!error) data = { ...data, pseudo: wanted };
    }
    setP(data);
    if (data) {
      const { count } = await db!.from("profiles").select("id", { count: "exact", head: true }).gt("rating", data.rating).or("wins.gt.0,losses.gt.0");
      setRank((count ?? 0) + 1);
    }
  }
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setMode("reset");
      setTimeout(() => load(session?.user), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")), password = String(f.get("password"));
    const back = location.origin + "/compte";
    setBusy(true);
    setMsg("");
    if (mode === "login") {
      const { error } = await db!.auth.signInWithPassword({ email, password });
      setMsg(!error ? "✅ Connexion réussie." : error.message === "Email not confirmed" ? "Confirmez d’abord votre e-mail." : "Connexion impossible. Vérifiez e-mail et mot de passe.");
    } else if (mode === "signup") {
      const { data, error } = await db!.auth.signUp({ email, password, options: { emailRedirectTo: back, data: { pseudo: String(f.get("pseudo")).trim() } } });
      if (error) setMsg("Inscription impossible : " + error.message);
      else if (data.session) setMsg("✅ Compte créé ! Vous êtes connecté.");
      else if (data.user?.identities?.length === 0) { setMsg("Cet e-mail a déjà un compte. Connectez-vous."); setMode("login"); }
      else { setMsg("✅ Compte créé ! Ouvrez le lien reçu par e-mail pour le confirmer, puis connectez-vous."); setMode("login"); }
    } else if (mode === "forgot") {
      const { error } = await db!.auth.resetPasswordForEmail(email, { redirectTo: back });
      setMsg(error ? "Envoi impossible : " + error.message : "Si un compte existe, un lien vient d’être envoyé.");
    } else {
      const { error } = await db!.auth.updateUser({ password });
      if (error) setMsg("Changement impossible : " + error.message);
      else { setMsg("Mot de passe modifié."); setMode("login"); }
    }
    setBusy(false);
  }
  const total = p ? p.wins + p.losses : 0;
  const hands = p ? p.hands.reduce((a, b) => a + b, 0) : 0;

  return (
    <Shell>
      {msg && <p role="status" className="mx-auto mb-4 max-w-sm rounded-2xl bg-amber-300 p-3 font-bold text-emerald-950">{msg}</p>}
      {user && !p && mode !== "reset" ? (
        <div className="mx-auto max-w-md rounded-3xl bg-black/30 p-5">
          <h1 className="brand text-3xl">Vous êtes connecté</h1>
          <p className="my-2">{user.email}</p>
          {problem ? <p className="text-rose-300">Le profil ne se charge pas : {problem}. Exécutez le fichier supabase/schema2.sql dans Supabase, puis rechargez la page.</p> : <p>Chargement du profil…</p>}
          <button onClick={() => db!.auth.signOut()} className="mt-4 underline">Se déconnecter</button>
        </div>
      ) : !p || mode === "reset" ? (
        <div className="mx-auto max-w-sm rounded-3xl border border-amber-200/30 bg-black/30 p-5">
          <h1 className="brand mb-4 text-4xl">{TITLE[mode]}</h1>
          <form key={mode} onSubmit={submit} className="flex flex-col gap-3">
            {mode === "signup" && <input name="pseudo" required minLength={3} maxLength={16} placeholder="Pseudo" aria-label="Pseudo" className={field} />}
            {mode !== "reset" && <input name="email" type="email" required placeholder="E-mail" aria-label="E-mail" autoComplete="email" className={field} />}
            {mode !== "forgot" && <input name="password" type="password" required minLength={mode === "login" ? undefined : 8} placeholder={mode === "login" ? "Mot de passe" : "Mot de passe (8 caractères au moins)"} aria-label="Mot de passe" autoComplete={mode === "login" ? "current-password" : "new-password"} className={field} />}
            <button disabled={busy} className="ticket bg-orange-500 text-center font-bold text-[#1a1033] disabled:opacity-50">{busy ? "Un instant…" : TITLE[mode]}</button>
          </form>
          <div className="mt-4 flex flex-col gap-2 text-sm underline">
            {mode !== "login" && <button onClick={() => setMode("login")}>J’ai déjà un compte</button>}
            {mode === "login" && <><button onClick={() => setMode("signup")}>Créer un compte</button><button onClick={() => setMode("forgot")}>Mot de passe oublié ?</button></>}
          </div>
        </div>
      ) : (
        <>
          <div className="wax relative grid gap-4 overflow-hidden rounded-3xl border-4 border-double border-amber-300/70 p-6 text-left shadow-2xl sm:grid-cols-[2fr_3fr]">
            <div className="flex flex-col justify-between">
              <h1 className="brand text-5xl break-all">{p.pseudo}</h1>
              <HandUp arm={arm} />
            </div>
            <div className="relative flex flex-col gap-4">
              <p className="brand text-right text-xl text-amber-300">Chifoumi · {p.country}</p>
              <dl className="grid grid-cols-3 gap-2">
                {[["Points", p.rating], ["Rang", total ? rank : "—"], ["Meilleure série", p.best_streak]].map(([k, v]) => (
                  <div key={k}><dt className="text-xs font-bold">{k}</dt><dd className="brand text-4xl text-amber-300">{v}</dd></div>
                ))}
              </dl>
              <div className="grid grid-cols-2 gap-2">
                {[["Match classé", `${p.wins} V · ${p.losses} D`], ["Réussite", total ? Math.round((p.wins * 100) / total) + " %" : "—"], ["Série en cours", p.streak], ["Manches nulles", p.draws]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-white/10 p-3"><p className="text-xs">{k}</p><p className="brand text-2xl">{v}</p></div>
                ))}
              </div>
              <div className="space-y-1 text-sm">
                <b>Gestes joués</b>
                {!hands && <p>Aucune manche pour le moment.</p>}
                {!!hands && MOVES.map((name, i) => {
                  const pct = Math.round((p.hands[i] * 100) / hands);
                  return (
                    <div key={name} className="flex items-center gap-2">
                      <span className="w-16">{name}</span>
                      <div className="h-3 flex-1 rounded-full bg-white/10"><div className="h-3 rounded-full bg-orange-500" style={{ width: pct + "%" }} /></div>
                      <span className="w-10 text-right">{pct} %</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <Link href="/classe" className="ticket mx-auto my-4 inline-block bg-orange-500 text-[#1a1033]"><b>Jouer un match classé</b></Link>
          <Link href="/compte/editer" className="mx-auto block w-fit rounded-full bg-amber-300 px-6 py-3 font-bold text-emerald-950">✏️ Modifier mon profil</Link>
          <button onClick={() => db!.auth.signOut()} className="mt-4 underline">Se déconnecter</button>
        </>
      )}
    </Shell>
  );
}

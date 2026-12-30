import { useEffect, useState } from "react";
import { db } from "@/lib/db";

export const SKINS = ["#5c3a2a", "#8d5a41", "#a9745a", "#c98d68", "#edbd9c", "#f8d8c2"];
export const SLEEVES = ["#e8492f", "#ff8a1f", "#f5b23b", "#14a06a", "#4556d8", "#7b4dff", "#e4589a", "#222233"];
export type Arm = { skin: string; sleeve: string; move: 0 | 1 | 2 };
export const DEFAULT_ARM: Arm = { skin: "#8d5a41", sleeve: "#ff8a1f", move: 2 };

/** Le bras choisi par le joueur connecté (enregistré dans son compte). */
export function useArm() {
  const [arm, setArm] = useState<Arm>(DEFAULT_ARM);
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((_, s) => {
      const next = { ...DEFAULT_ARM, ...s?.user.user_metadata?.arm };
      setArm({ ...next, move: [0, 1, 2].includes(next.move) ? next.move : DEFAULT_ARM.move });
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return arm;
}

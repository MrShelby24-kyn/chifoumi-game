"use client";
import { useEffect, useRef } from "react";
import { createHand } from "@/lib/hand3d";
import type { Move } from "@/lib/game";

export default function Hand3D({ move, mirror, skin, sleeve, onReady, long }: { move: Move | 3; mirror: boolean; skin?: string; sleeve?: string; onReady?: (icons: string[]) => void; long?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const hand = useRef<ReturnType<typeof createHand>>(null);
  useEffect(() => {
    const h = createHand(el.current, mirror, skin, sleeve, long);
    hand.current = h;
    onReady?.([h.snap(0), h.snap(1), h.snap(2)]);
    return h.dispose;
  }, [mirror, skin, sleeve]); // eslint-disable-line
  useEffect(() => { hand.current?.pose(move); }, [move, mirror, skin, sleeve]);
  return <div ref={el} className={mirror ? "hand -scale-x-100" : "hand"} />;
}

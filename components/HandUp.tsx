"use client";
import Hand3D from "@/components/Hand3D";
import type { Arm } from "@/lib/arm";

/** Main levée, manche entière : la boîte 3/4 contient exactement l’image tournée. */
export default function HandUp({ arm }: { arm: Arm }) {
  return (
    <div className="relative mx-auto aspect-[3/4] w-full max-w-xs">
      <div className="absolute left-1/2 top-1/2 w-[133.333%] -translate-x-1/2 -translate-y-1/2 -rotate-90">
        <Hand3D long mirror={false} move={arm.move} skin={arm.skin} sleeve={arm.sleeve} />
      </div>
    </div>
  );
}

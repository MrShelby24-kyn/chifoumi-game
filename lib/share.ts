import { judge, MOVES, type Move } from "./game";

type Card = { me: string; them: string; score: [number, number]; stake: string; icons: string[]; rounds: { mine: Move; theirs: Move }[] };

/** Dessine la carte du résultat (manche par manche) puis la partage ou la télécharge. */
export async function shareCard({ me, them, score, stake, icons, rounds }: Card) {
  const images = await Promise.all(icons.map((src) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = i.onerror = () => ok(i); i.src = src; })));
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1350;
  const x = c.getContext("2d")!;
  x.fillStyle = "#1a1033"; x.fillRect(0, 0, 1080, 1350);
  x.lineWidth = 14; x.strokeStyle = "#ff8a1f22";
  for (let r = 80; r < 1800; r += 70) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  const text = (t: string, px: number, y: number, size: number, color: string, width = 980) => {
    x.fillStyle = color; x.textAlign = "center"; x.font = `${size}px "Lilita One", sans-serif`; x.fillText(t, px, y, width);
  };
  const won = score[0] > score[1];
  text("Chifoumi", 540, 120, 90, "#fff8e7");
  text(won ? "Victoire !" : "Défaite…", 540, 250, 110, "#ffc857");
  text(`${score[0]} – ${score[1]}`, 540, 420, 170, "#fff8e7");
  text(me, 270, 500, 52, "#ffc857", 420); text("vs", 540, 500, 40, "#d9ccfa"); text(them, 810, 500, 52, "#d9ccfa", 420);

  const shown = rounds.slice(-6);
  const first = rounds.length - shown.length;
  shown.forEach((r, i) => {
    const y = 535 + i * 100, o = judge(r.mine, r.theirs);
    x.fillStyle = o === "win" ? "#14a06a55" : o === "lose" ? "#e8492f55" : "#ffffff1f";
    x.beginPath(); x.roundRect(80, y, 920, 88, 24); x.fill();
    text(`Manche ${first + i + 1}`, 540, y + 58, 36, "#fff8e7");
    text(MOVES[r.mine], 340, y + 60, 40, "#fff8e7", 170); text(MOVES[r.theirs], 740, y + 60, 40, "#fff8e7", 170);
    if (images[r.mine]) x.drawImage(images[r.mine], 110, y + 2, 112, 84);
    if (images[r.theirs]) { x.save(); x.translate(970, y + 2); x.scale(-1, 1); x.drawImage(images[r.theirs], 0, 0, 112, 84); x.restore(); }
  });
  if (stake) text("La mise : " + stake, 540, 1210, 52, "#ff8a1f");
  text(`Viens me défier sur ${location.host}`, 540, 1275, 38, "#fff8e7");
  text(new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), 540, 1320, 30, "#d9ccfa");

  const blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/png"));
  const file = new File([blob], "chifoumi.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

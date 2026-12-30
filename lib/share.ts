/** Dessine la carte du résultat puis la partage (ou la télécharge). */
export async function shareCard(them: string, score: [number, number], stake: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 1080;
  const x = c.getContext("2d")!;
  x.fillStyle = "#1a1033"; x.fillRect(0, 0, 1080, 1080);
  x.lineWidth = 14; x.strokeStyle = "#ff8a1f33";
  for (let r = 80; r < 1500; r += 70) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  const text = (t: string, y: number, size: number, color: string) => {
    x.fillStyle = color; x.textAlign = "center"; x.font = `${size}px "Lilita One", sans-serif`; x.fillText(t, 540, y, 980);
  };
  const won = score[0] > score[1];
  text("Chifoumi", 190, 120, "#fff8e7");
  text(won ? "Victoire !" : "Défaite…", 430, 160, "#ffc857");
  text(`${score[0]} – ${score[1]}`, 660, 220, "#fff8e7");
  text("contre " + them, 770, 56, "#d9ccfa");
  if (stake) text("La mise : " + stake, 920, 60, "#ff8a1f");
  const blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/png"));
  const file = new File([blob], "chifoumi.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

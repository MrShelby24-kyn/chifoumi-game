let ac: AudioContext | null = null;
export const muted = () => { try { return localStorage.getItem("chifoumi-son") === "off"; } catch { return false; } };
export const setMuted = (off: boolean) => { try { localStorage.setItem("chifoumi-son", off ? "off" : "on"); } catch {} };

/** Les téléphones n’autorisent le son qu’après un geste : on l’active au premier toucher. */
export function unlock() {
  try { ac ??= new AudioContext(); void ac.resume(); } catch {}
}

function note(freq: number, at: number, length: number, volume = 0.12, type: OscillatorType = "triangle") {
  if (!ac || muted()) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + length);
}

export const sounds = {
  pick: () => note(660, 0, 0.08),
  shake: () => [0, 0.5, 1].forEach((t) => note(140, t, 0.18, 0.3, "sine")),
  win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.25)),
  lose: () => [330, 262, 196].forEach((f, i) => note(f, i * 0.16, 0.3, 0.1, "sawtooth")),
  draw: () => [392, 392].forEach((f, i) => note(f, i * 0.15, 0.15)),
  tick: () => note(900, 0, 0.05, 0.08, "square"),
};

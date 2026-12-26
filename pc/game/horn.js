// Гудки: обычный держится, пока жмёшь клавишу, мелодия играет один раз. Всё синтезом, без записей: народное и классика, которой больше ста лет.
// createHorn(() => ({ ctx, out })) → { down(kind, pitch), up(), play(kind), busy }
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// "C4 A4:2 Bb4" → [[60, 1], [69, 2], [70, 1]]; несколько нот через плюс звучат вместе, "-" пауза
const notes = (s) => s.split(" ").map((w) => { const [p, d] = w.split(":"); return [p === "-" ? null : p.split("+").map((q) => N[q[0]] + (q[1] === "b" ? -1 : q[1] === "#" ? 1 : 0) + 12 * (Number(q.at(-1)) + 1)), Number(d || 1)]; });
export const HORNS = {
  fura: { n: "Фура", p: 1200, d: "Два низких тона. Уступают даже автобусы.", bpm: 60, s: "D3+F#3:1.1", low: 1 },
  train: { n: "Тепловоз", p: 2500, d: "Целый аккорд. Люди оглядываются в поисках рельсов.", bpm: 60, s: "Eb3+F#3+A3+C4:0.5 -:0.12 Eb3+F#3+A3+C4:1.3", low: 1 },
  ship: { n: "Пароход", p: 2200, d: "Будто по Москве-реке идёт лайнер.", bpm: 60, s: "F2+C3:1.9", low: 1 },
  fan: { n: "Фанатский", p: 900, d: "Тот самый ритм после победы.", bpm: 210, s: "A4 A4 A4:0.5 A4:0.5 A4 A4:0.5 A4:0.5 A4:0.5 A4:0.5 -:0.5 A4:0.5 A4:1.2" },
  shave: { n: "Парикмахер", p: 1000, d: "Семь нот, которые знают все.", bpm: 210, s: "C5 G4:0.5 G4:0.5 A4 G4 - B4 C5:1.3" },
  cuc: { n: "Кукарача", p: 1800, d: "Классика южных трасс.", bpm: 230, s: "C4:0.5 C4:0.5 C4:0.5 F4:1.5 A4:1 C4:0.5 C4:0.5 C4:0.5 F4:1.5 A4:1.5 F4 F4:0.5 E4:0.5 E4:0.5 D4:0.5 D4:0.5 C4:1.5" },
  elka: { n: "Ёлочка", p: 1500, d: "В лесу родилась. Хит этого месяца.", bpm: 250, s: "C4 A4 A4 G4 A4 F4 C4 C4 C4 A4 A4 Bb4 G4 C5:2.4" },
  jingle: { n: "Бубенцы", p: 1500, d: "Звенит на весь бульвар.", bpm: 250, s: "E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:0.5 E5:3" },
  birch: { n: "Берёза", p: 1500, d: "Во поле стояла, теперь едет.", bpm: 230, s: "A4 A4 A4 A4 G4:2 F4 F4 E4:2 D4:2.2" },
  chizh: { n: "Чижик", p: 900, d: "Где ты был? На Фонтанке, но это не точно.", bpm: 240, s: "E4 C4 E4 C4 F4 E4 D4:2 G4 G4 G4:0.5 A4:0.5 B4 C5 C5:1.6" },
  joy: { n: "Ода к радости", p: 1700, d: "Бетховен одобрил бы такой выезд со двора.", bpm: 230, s: "E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2.2" },
  elise: { n: "К Элизе", p: 1700, d: "Как в музыкалке, только громче.", bpm: 300, s: "E5 D#5 E5 D#5 E5 B4 D5 C5 A4:3" },
  bride: { n: "Свадебный", p: 1500, d: "Кто-то точно выходит замуж.", bpm: 170, s: "C4 F4:0.75 F4:0.25 F4:2 C4 G4:0.75 E4:0.25 F4:2.2" },
};
export function createHorn(get) {
  let held = null, until = 0; const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  // дудка: две пилы чуть вразнобой и квадрат октавой выше, сверху раструб
  function pipe(ctx, out, f, t, len, v, low) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(), pk = ctx.createBiquadFilter(), O = []; lp.type = "lowpass"; lp.frequency.value = low ? 1500 : 3300; pk.type = "peaking"; pk.frequency.value = low ? 520 : 1250; pk.Q.value = 0.9; pk.gain.value = 7;
    for (const [type, k, d, w] of [["sawtooth", 1, -5, 0.5], ["sawtooth", 1, 6, 0.5], ["square", 2, 0, 0.16]]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = type; o.frequency.value = f * k; o.detune.setValueAtTime(d - 60, t); o.detune.linearRampToValueAtTime(d, t + 0.035); q.gain.value = w; o.connect(q).connect(lp); o.start(t); O.push(o); }
    lp.connect(pk).connect(g).connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (low ? 0.05 : 0.012)); if (len) { g.gain.setValueAtTime(v, t + Math.max(0.03, len - 0.03)); g.gain.linearRampToValueAtTime(0, t + len + 0.02); for (const o of O) o.stop(t + len + 0.05); } return { g, O };
  }
  function play(kind) {
    const A = get(), h = HORNS[kind]; if (!A?.ctx || !h) return 0; const { ctx, out } = A, b = 60 / h.bpm; let t = Math.max(ctx.currentTime + 0.01, until); if (until > ctx.currentTime + 0.05) return 0; const t0 = t;
    for (const [L, d] of notes(h.s)) { const len = d * b; if (L) for (const m of L) pipe(ctx, out, hz(m), t, len * (h.low ? 1 : 0.86), 0.2 / Math.sqrt(L.length), h.low); t += len; } until = t; return t - t0;
  }
  return {
    // pitch: у старых и маленьких тачек голос выше
    down(kind, pitch = 1) { if (HORNS[kind]) return play(kind); const A = get(); if (!A?.ctx || held) return 0; const t = A.ctx.currentTime; held = [hz(64.8) * pitch, hz(68.6) * pitch].map((f) => pipe(A.ctx, A.out, f, t, 0, 0.13)); return 1; },
    up() { if (!held) return; const A = get(), t = A.ctx.currentTime; for (const p of held) { p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0, t, 0.02); for (const o of p.O) o.stop(t + 0.15); } held = null; },
    play, get busy() { const A = get(); return !!held || !!(A?.ctx && until > A.ctx.currentTime); },
  };
}

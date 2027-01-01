// Стайлинг на улице: гудок, кто уступает дорогу, кто снимает тачку на телефон, чья сигнализация воет, какого цвета фары и дым.
// Что стоит на тачке, решает carlook.js, магазин в styling.js.
//
// createFlex(THREE, X, Q) → { dress(c, ride), cool(id), tune(c, T), horn(on), step(dt), lamp(light, night), aside(c, dt), flame(c, n, r), loud(), bass(), tinted() }
// Q: { traffic, spec(c), alarm(c, hi), snow(), fire(x, y, z, vx, vy, vz, life, r), speed() }
import { withLook, lookOf, swag, LAMPS, PUFFS } from "./carlook.js";
import { createHorn } from "./horn.js";
const hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a);

export function createFlex(THREE, X, Q) {
  const { P, C, api } = X, horn = (X.horn = createHorn(() => api.snd?.bus)), white = new THREE.Color("#fff1d8"), tmp = new THREE.Color();
  let honkT = 0, askT = 0, eyeT = 0, canT = 0, told = false, held = false, gas0 = 0, pops = 0, popT = 0; const fans = [], yells = [];

  // ───────── что стоит на тачке ─────────
  function dress(c, r) {
    const L = (c.look = lookOf(C, r)); c.swag = swag(r, L); c.puff = L?.puff ? tmp.set(PUFFS[L.puff].c).toArray() : null; c.lamp = L?.lamp ? new THREE.Color(LAMPS[L.lamp].c) : null; return L;
  }
  // понты тачки, на которой ездишь сейчас: по ним платят за сторис, такси и блог
  const cool = (id = C.ride) => { const r = C.garage?.includes(id) && X.RIDES.find((q) => q.id === id); return r ? swag(r, lookOf(C, r)) : 0; };
  const mine = () => (P.car?.own && !P.car.rent && P.car.look ? P.car : null);
  // зубастая резина держит снег, спортивная и низкая подвеска меньше валится в поворотах, лифтованная больше
  function tune(c, T) { const L = c?.look; if (!L) return T; T = withLook(T, L); const mud = L.rims === "mud", snow = Q.snow(); return { ...T, grip: T.grip * (mud ? 1 + 0.16 * snow - 0.03 * (1 - snow) : 1), stiff: { sport: 1.6, stance: 2, lift: 0.85, lift2: 0.75 }[L.drop] || 1 }; }
  // фары: свой цвет, с люстрой на крыше бьют вдвое дальше
  function lamp(L, n) { const c = P.car, led = c?.look?.top === "led"; L.color.copy(c?.lamp || white); L.distance = led ? 115 : 60; L.angle = led ? 0.68 : 0.55; L.intensity = n * (led ? 135 : 60); }
  // огонь из выхлопа: свои трубы знают, где они (carkit.js), у заводских берём углы бампера. У вертикальных бьёт вверх
  function flame(c, n, r) {
    const S = Q.spec(c), v = P.cv || 0, s = Math.sin(P.dir), k = Math.cos(P.dir), L = c.g?.userData.pipes || [[-S.Wd * 0.27, S.gc + 0.2, S.L / 2], [S.Wd * 0.27, S.gc + 0.2, S.L / 2]], up = c.look?.pipe === "stack", m = Math.max(1, Math.round((n * 2) / L.length));
    for (const [x, y, z] of L) for (let i = 0; i < m; i++) { const b = z + 0.04 - v * Q.speed() * 0.5 + (up ? 0 : Math.random() * 0.14), u = (up ? 0 : 4 + Math.random() * 4) - v; Q.fire(P.x + s * b + k * x, y + 0.02, P.z + k * b - s * x, s * u, up ? 5 + Math.random() * 3 : 0.1, k * u, 0.08 + Math.random() * 0.07, r); }
  }
  // чем громче труба, тем ниже голос
  const LOUD = { twin: [1.12, 1], quad: [1.25, 0.98], center: [1.3, 0.97], titan: [1.45, 0.95], can: [1.75, 1.07], stack: [1.6, 0.8] }, pipe = () => LOUD[mine()?.look.pipe];

  // ───────── дорогу! ─────────
  // машины впереди принимают вправо и пропускают
  function ask(range, chance) {
    const fx = -Math.sin(P.dir), fz = -Math.cos(P.dir); let n = 0;
    for (const o of Q.traffic) { if (!o.e || o.give > 0.5 || o.fled || o.zap) continue; const dx = o.x - P.x, dz = o.z - P.z, f = dx * fx + dz * fz; if (f < 2 || f > range || Math.abs(dx * fz - dz * fx) > 5.5 || -Math.sin(o.dir) * fx - Math.cos(o.dir) * fz < 0.5 || Math.random() > chance) continue; o.give = rnd(3, 5); n++; } return n;
  }
  // на сколько машина отъехала к бордюру; зовёт её же водитель каждый кадр
  function aside(c, dt) { if (c.give > 0) c.give -= dt; const w = c.give > 0 ? 1 : 0; c.gv = (c.gv || 0) + (w - (c.gv || 0)) * Math.min(1, dt * 1.8); return c.gv < 0.01 ? 0 : c.gv; }
  // люди на дороге перед носом отскакивают
  function scare() {
    const fx = -Math.sin(P.dir), fz = -Math.cos(P.dir); for (const p of X.crowd?.people || []) { if (p.dead || p.doll || p.kind !== "amb" || p.mode === "flee" || (p.y || 0) > 0.5) continue; const dx = p.x - P.x, dz = p.z - P.z, f = dx * fx + dz * fz, s = dx * fz - dz * fx; if (f < 0.5 || f > 11 || Math.abs(s) > 2.4) continue; off(p); p.mode = "flee"; p.t = rnd(0.7, 1.3); p.rush = 4.2; p.dir = Math.atan2(-fz * (s < 0 ? -1 : 1), fx * (s < 0 ? -1 : 1)) + rnd(-0.3, 0.3); }
  }
  const off = (p) => { p.lead = null; p.halt = 0; if (p.pal) { p.pal.pal = null; p.pal.lead = null; p.pal = null; } }; // шёл с кем-то в паре: дальше сам по себе
  function sound(on) {
    const c = P.car; if (!on) { held = false; horn.up(); return; } if (!c || held) return; held = true; const S = Q.spec(c), k = c.look?.horn; C.stats.honk = (C.stats.honk || 0) + 1;
    horn.down(k, c.bike ? 1.34 : S.price < 3000 ? 1.13 : S.price > 60000 ? 0.92 : 1); honkT = 0;
  }

  // ───────── кадр ─────────
  function step(dt) {
    const c = P.car; if (!c && held) sound(false);
    if ((held || horn.busy) && c && (honkT -= dt) <= 0) { honkT = 0.45; ask(c.look?.top === "bucket" ? 46 : 24, c.look?.top === "bucket" ? 1 : 0.6); scare(); }
    const m = mine(), v = Math.abs(P.cv || 0);
    // синее ведёрко на крыше: пропускают и без гудка
    if (m?.look.top === "bucket" && v > 3 && (askT -= dt) <= 0) { askT = 0.7; ask(32, 0.55); }
    // бросил газ на ходу: в трубах хлопает недогоревший бензин
    const g = P.gas || 0; if (m?.look.pipe && gas0 > 0.75 && g < 0.2 && v > 7) { pops = Math.round(rnd(2, m.look.pipe === "titan" || m.look.pipe === "can" ? 6 : 4)); popT = 0.08; } gas0 = g > gas0 ? g : Math.max(g, gas0 - dt * 4);
    if (pops > 0 && m && (popT -= dt) <= 0) { pops--; popT = rnd(0.06, 0.2); flame(m, 2, rnd(0.12, 0.24)); api.snd?.play("pop" + Math.floor(Math.random() * 3), { v: rnd(0.25, 0.5) * Math.min(1.3, pipe()[0]), rate: rnd(0.85, 1.25), echo: 0.3 }); }
    // банка: на газу во дворах срабатывают сигнализации
    for (let i = yells.length - 1; i >= 0; i--) { const y = yells[i]; if ((y.t -= dt) <= 0) { yells.splice(i, 1); continue; } if ((y.b -= dt) <= 0) { y.b = 0.56; y.k = !y.k; Q.alarm(y, y.k); } }
    if (m?.look.pipe === "can" && g > 0.8 && v > 4 && (canT -= dt) <= 0) { canT = rnd(1.2, 2.6); if (yells.length < 3 && Math.random() < 0.5) yells.push({ x: P.x + rnd(-14, 14), z: P.z + rnd(-14, 14), t: rnd(4, 8), b: 0, k: false }); }
    // на красивую тачку смотрят и снимают
    for (let i = fans.length - 1; i >= 0; i--) { const p = fans[i]; if (p.dead || p.doll || p.mode !== "film" || !c) { fans.splice(i, 1); if (!c && p.mode === "film") p.t = Math.min(p.t, 1); continue; } const dx = P.x - p.x, dz = P.z - p.z; if (hyp(dx, dz) > 24) { p.t = Math.min(p.t, 0.6); fans.splice(i, 1); continue; } const w = Math.atan2(-dx, -dz), q = Math.atan2(Math.sin(w - p.dir), Math.cos(w - p.dir)); p.dir += q * Math.min(1, dt * 5); }
    if (m && m.swag >= 40 && v < 11 && (eyeT -= dt) <= 0) {
      eyeT = 0.8; const k = (m.swag - 30) / 70; for (const p of X.crowd?.people || []) {
        if (fans.length >= 3 + k * 6) break; if (p.kind !== "amb" || p.mode !== "walk" || p.cross === 1 || p.dead || p.doll || p.lead || (p.y || 0) > 0.5) continue; const dx = P.x - p.x, dz = P.z - p.z, d = hyp(dx, dz); if (d < 2.5 || d > 17 || Math.random() > k * 0.4) continue;
        off(p); p.mode = "film"; p.t = rnd(4, 9); fans.push(p); C.stats.filmed = (C.stats.filmed || 0) + 1; if (!told && fans.length > 2) { told = true; api.toast("Тачку снимают на телефон", 1500); }
      }
    }
  }
  return { dress, tune, lamp, flame, cool, loud: () => pipe()?.[0] || 1, bass: () => pipe()?.[1] || 1, horn: sound, step, aside, ask, get fans() { return fans; }, get yells() { return yells; }, tinted: () => ["dark", "mirror", "gold"].includes(mine()?.look.tint) };
}

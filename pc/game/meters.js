// Паркоматы у метро, дома и участков: вызвать свою тачку или взять чужую в аренду.
import { batcher, canvasTex } from "./props.js";

const RENT = [["solaris", 250], ["bmw", 700], ["gelik", 1500]]; // что дают напрокат и почём
const MIN = 10; // минут аренды
const KIND = { home: [-2.5, 2.7], metro: [-3.5, 4.4], station: [5.72, -3.3], valet: [-2.6, 2.6], taxi: [2.9, -2.4] };

export function createMeters(X) {
  const { THREE, G, P, C, api, fmt, markers } = X;
  // лицо автомата: экран, клавиши, приёмник карты. Светится только экран
  const face = (lit) => canvasTex(THREE, 512, 1280, (c, w, h) => {
    const R = (x, y, a, b, f, r = 0) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, a, b, r); c.fill(); };
    const T = (s, x, y, px, f, al = "left") => { c.fillStyle = f; c.font = `${px}px "Russo One", sans-serif`; c.textAlign = al; c.textBaseline = "middle"; c.fillText(s, x, y); };
    if (lit) R(0, 0, w, h, "#000"); else {
      R(0, 0, w, h, "#d9991c"); for (let i = 0; i < 6; i++) R(150 + i * 38, 26, 14, 58, "#2a2418", 6); R(22, 118, w - 44, 690, "#1b1e23", 18); R(22, 118, w - 44, 10, "#30353c");
      R(74, 160, 364, 262, "#0a0c10", 10); R(84, 446, 344, 116, "#2e333b", 12); for (let i = 0; i < 4; i++) for (let k = 0; k < 11; k++) R(96 + k * 29.5, 458 + i * 25, 22, 17, i === 3 && k > 7 ? "#c6ff2e" : "#dfe3e8", 4);
      R(70, 610, 148, 120, "#2f3640", 12); R(92, 640, 104, 56, "#0d1015", 6); for (let i = 0; i < 3; i++) { c.fillStyle = ["#e0483c", "#e8c33a", "#5bc46a"][i]; c.beginPath(); c.arc(112 + i * 32, 716, 6, 0, 7); c.fill(); }
      R(276, 596, 160, 172, "#aab0b8", 10); R(296, 640, 120, 14, "#15181c", 6); R(300, 654, 112, 62, "#e9ebee"); c.strokeStyle = "#dfe3e8"; c.lineWidth = 6; for (let i = 1; i < 4; i++) { c.beginPath(); c.arc(356, 588, i * 12, Math.PI * 1.25, Math.PI * 1.75); c.stroke(); }
      R(370, 850, 44, 128, "#8c929a", 8); R(386, 866, 12, 66, "#15181c", 5);
      c.save(); c.translate(190, 1070); c.rotate(-0.05); R(-168, -72, 372, 144, "#f4f1ea", 14); R(-168, 34, 372, 38, "#2f8f4e"); T("БИБИКА", 18, -20, 74, "#d8402c", "center"); T("прокат", 18, 54, 32, "#f4f1ea", "center"); c.restore();
      c.fillStyle = "rgba(60,40,10,0.16)"; for (let i = 0; i < 46; i++) c.fillRect((i * 97) % w, 820 + ((i * 61) % 450), 3 + (i % 5) * 7, 2 + (i % 3) * 5);
    }
    // экран
    R(80, 166, 352, 250, "#10243a", 6); R(80, 166, 352, 44, "#1fc7d8"); T("ПАРКОВКА", 96, 189, 28, "#062028"); T("24 ч", 418, 189, 26, "#062028", "right");
    const tiles = [["#6b4ce0", "Вызвать"], ["#18b7a4", "Аренда"], ["#f0b429", "Оплата"], ["#e0387f", "Штрафы"]]; tiles.forEach(([f, s], i) => { const x = 92 + (i % 2) * 168, y = 222 + Math.floor(i / 2) * 94; R(x, y, 158, 84, f, 8); T(s, x + 12, y + 60, 27, "#fff"); R(x + 12, y + 14, 34, 22, "rgba(255,255,255,0.75)", 4); });
  });
  const Y = 0.92, W = 0.58, H = 1.42, D = 0.46;
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 }), fm = new THREE.MeshStandardMaterial({ map: face(false), emissiveMap: face(true), emissive: "#ffffff", emissiveIntensity: 1.1, roughness: 0.45 });
  const pm = new THREE.MeshStandardMaterial({ map: canvasTex(THREE, 128, 160, (c, w, h) => { c.fillStyle = "#2a55b8"; c.fillRect(0, 0, w, h); c.strokeStyle = "#f4f6fa"; c.lineWidth = 7; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = "#f4f6fa"; c.font = '108px "Russo One", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("P", w / 2, h / 2 + 6); }), roughness: 0.5 });
  const proto = new THREE.Group(); { const B = batcher(THREE), y = "#d9991c", dk = "#343a42", st = "#8f959c";
    B.box(paint, 0.8, 0.1, 0.66, 0, 0.05, 0, 0, 0, 0, st); B.box(paint, W, H, D, 0, Y - 0.11, 0, 0, 0, 0, y); B.box(paint, W + 0.02, 0.05, D + 0.02, 0, 0.13, 0, 0, 0, 0, "#5e4412");
    B.shape(paint, [[-D / 2 - 0.05, 0], [D / 2 + 0.07, 0], [D / 2 + 0.07, 0.09], [-D / 2 - 0.05, 0.27]], W / 2 + 0.05, Y + H / 2 - 0.11, 0, 0, -Math.PI / 2, 0, W + 0.1, dk);
    for (const s of [-1, 1]) for (const v of [0.35, 1.15]) B.box(paint, 0.02, 0.1, 0.03, s * (W / 2 + 0.008), v, -D / 2 + 0.06, 0, 0, 0, dk);
    B.put(fm, new THREE.PlaneGeometry(W - 0.03, H - 0.03), 0, Y - 0.11, D / 2 + 0.006); for (const s of [-1, 1]) B.put(pm, new THREE.PlaneGeometry(0.22, 0.28), s * (W / 2 + 0.006), 1.3, 0.05, 0, s * Math.PI / 2, 0); B.flush(proto); }

  // где стоят: у каждой точки пробуем два-три места вдоль стены, пока не найдётся свободное
  const L = markers.filter((m) => KIND[m.kind]).map((m) => ({ m, p: null }));
  const N = 5, pool = Array.from({ length: N }, () => { const q = proto.clone(); q.visible = false; X.scene.add(q); return { q, s: null }; });
  function spot(s) {
    const m = s.m, tryD = [...KIND[m.kind], KIND[m.kind][0] * 1.7, KIND[m.kind][1] * 1.7], wall = m.kind !== "metro" && m.fx != null, out = m.kind === "station" ? 3.3 : wall ? 0.42 : 0.1, bx = wall ? m.fx : m.x, bz = wall ? m.fz : m.z;
    for (const d of tryD) { const x = bx + m.nz * d + m.nx * out, z = bz - m.nx * d + m.nz * out, [cx, cz] = X.collide(x, z, wall ? 0.32 : 0.5, { x: x + m.nx * 1.2, z: z + m.nz * 1.2 }); if (Math.hypot(cx - x, cz - z) < 0.12) { place(s, x, z, Math.atan2(m.nx, m.nz)); return; } }
    s.p = false;
  }
  function place(s, x, z, ry) { s.p = { x, z, ry }; const c = Math.cos(ry), n = Math.sin(ry), q = (a, b) => [x + a * c + b * n, z - a * n + b * c], R = [q(-0.33, -0.27), q(0.33, -0.27), q(0.33, 0.27), q(-0.33, 0.27)], o = { h: 1.7, hub: true, basin: 1 }; for (let i = 0; i < 4; i++) G.addSeg(...R[i], ...R[(i + 1) % 4], o); }
  const add = (x, z, ry) => { const s = { m: { x, z }, p: null }; place(s, x, z, ry); L.push(s); };

  let t = 0;
  function update(dt, near) {
    if ((t -= dt) <= 0) {
      t = 0.6; const A = L.filter((s) => s.p !== false).map((s) => [Math.hypot(s.m.x - P.x, s.m.z - P.z), s]).filter((a) => a[0] < 90).sort((a, b) => a[0] - b[0]).slice(0, N);
      for (const [, s] of A) if (!s.p && G.loaded(s.m.x, s.m.z)) spot(s);
      const want = A.map((a) => a[1]).filter((s) => s.p); for (const o of pool) if (o.s && !want.includes(o.s)) { o.s = null; o.q.visible = false; }
      for (const s of want) if (!pool.some((o) => o.s === s)) { const o = pool.find((k) => !k.s); if (o) { o.s = s; o.q.position.set(s.p.x, 0, s.p.z); o.q.rotation.y = s.p.ry; o.q.visible = true; } }
    }
    if (P.car) return;
    for (const o of pool) if (o.s) { const p = o.s.p, d = Math.hypot(P.x - p.x - Math.sin(p.ry) * 0.7, P.z - p.z - Math.cos(p.ry) * 0.7); X.dot(p.x, 1.62, p.z, d, 22); if (d < 1.35) near(d, { title: "Паркомат", label: "Вызвать или арендовать", fn: open }); }
  }
  function open() {
    const mine = C.garage.map((id) => X.RIDES.find((r) => r.id === id)).filter(Boolean), stop = X.shift() && X.shiftKind() !== "post";
    X.dialog({ title: "Паркомат", text: stop ? "Ты на смене. Закончи её, потом бери тачку." : `Свою подгонят сюда. Чужую дают на ${MIN} минут.`, options: [
      ...mine.map((r, i) => ({ label: `Вызвать «${r.name}»`, sub: r.id === C.ride ? "ездишь на ней" : "стоит в гараже", main: i === 0, disabled: stop, fn: () => { C.ride = r.id; X.callCar(); } })),
      ...RENT.map(([id, v]) => { const r = X.RIDES.find((q) => q.id === id); return { label: `Арендовать «${r.name}» за ${fmt(v)}`, sub: `скорость ${r.speed}, ${MIN} минут`, disabled: stop || X.money() < v, fn: () => X.rentCar(r, v, MIN * 60) }; }),
      { label: "Самокат за 30", sub: "пока не слезешь", disabled: stop || C.cash < 30, fn: () => X.extras.rideBike("scooter") },
      { label: "Уйти" }] });
  }
  return { update, add, open, get list() { return L; }, pool };
}

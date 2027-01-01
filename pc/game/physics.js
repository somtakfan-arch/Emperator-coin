// Механика ударов. Машина — твёрдое тело на четырёх пружинах: масса, инерция, трение шин, занос, перевороты, стены, столбы, другие машины.
// Город плоский, поэтому земля — это y = GY, а стены — отрезки из geo.js. Модуль не знает ни про three.js, ни про игру, поэтому целиком
// проверяется отдельно: node pc/tools/physcheck.mjs

import { surf } from "./ramps.js";

const DT = 1 / 120, G9 = 11.5, GY = 0; // тяжесть чуть больше настоящей: прыжки короче, машина не парит
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), abs = Math.abs, hyp = Math.hypot;

// W — что вокруг, всё по желанию:
//   segs(x, z, r) → отрезки стен [x0, z0, x1, z1, { h, mh }]          round(x, z, r) → столбы и деревья { x, z, r, h, hard }
//   near(b, r) → машины без тела рядом { x, z, dir }                   wake(c) → сделать такой машине тело
//   ramps(x, z) → трамплины рядом, roof(x, z) → { h, b } крыша дома под точкой
//   wet(x, z) → вода                                                   snap(o, b, v) → снесло столб: true, если он не держит
export function createPhysics(W = {}) {
  const bodies = [];

  // ───────── тело ─────────
  // o: L, W, h, gc просвет, wr колесо, ax [перед, зад] оси от середины; x, z, dir, v скорость вперёд, rwd ведёт задом, acc разгон
  function car(o) {
    const m = o.mass || o.L * o.W * o.h * 120, hy = (o.h - o.gc) / 2, ch = o.gc + (o.h - o.gc) * 0.27, hx = o.W / 2 - 0.03, hz = o.L / 2 - 0.04, k1 = (m / 12) * 1.12;
    const b = {
      m, im: 1 / m, iix: 1 / (k1 * (4 * hy * hy + 4 * hz * hz)), iiy: 1 / (k1 * (4 * hx * hx + 4 * hz * hz)), iiz: 1 / (k1 * (4 * hx * hx + 4 * hy * hy) * 1.25),
      x: o.x || 0, y: GY + ch, z: o.z || 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, R: new Float64Array(9), J: new Float64Array(6),
      hx, hy, hz, ch, oy: o.gc + hy - ch, roof: o.h - ch, top0: o.L, wb: o.ax[1] - o.ax[0], wr: o.wr, acc: o.acc || 9, top: o.top || 15, rwd: !!o.rwd, grip: 1, aero: 0, tc: 0, drift: 0, held: 0, wh: 0,
      gas: 0, steer: 0, hand: false, st: 0, vf: 0, vr: 0, dir: o.dir || 0, on: 0, slip: 0, loose: 0, firm: false, up: 1, still: 0, asleep: false, car: true, who: o.who || null, wheels: [], hits: new Map(), scrape: null, walls: [], ks: 0, near0: null,
      F: { cx: 0, cy: 0, cz: 0, fx: 0, fz: -1, rx: 1, rz: 0, ex: hx, ey: hy, ez: hz }, Cr: null,
    };
    const sag = o.sag || 0.07, A0 = o.wr + 0.34; b.ks = (m * G9) / 4 / sag; b.cs = 2 * 0.42 * Math.sqrt((b.ks * m) / 4); b.sag = sag; b.ray = A0;
    for (const i of [0, 1]) for (const s of [-1, 1]) b.wheels.push({ lx: s * (hx - 0.1), ly: A0 - ch, lz: o.ax[i], rear: i === 1, N: 0, on: false, y: o.wr, slip: 0, spin: 0, rate: 0, cx: 0, cz: 0, mark: 0 });
    // точки кузова, которыми он ложится на землю: низ, пояс, крыша
    const y0 = -ch + o.gc, y1 = b.oy + hy * 0.1, y2 = b.roof, rx = hx * 0.66; b.Cr = [];
    for (const s of [-1, 1]) for (const f of [-1, 1]) { b.Cr.push([s * hx, y0, f * hz], [s * hx, y1, f * hz * 0.96]); b.Cr.push([s * rx, y2, f < 0 ? -hz * 0.3 : hz * 0.42]); }
    turnTo(b, b.dir); const v = o.v || 0; b.vx = -Math.sin(b.dir) * v; b.vz = -Math.cos(b.dir) * v; frame(b); foot(b); bodies.push(b); return b;
  }
  // коробка без колёс: мотоцикл на боку, урна, лавка, столб
  function box(o) {
    const { hx, hy, hz } = o, m = o.mass, k1 = m / 12, b = {
      m, im: 1 / m, iix: 1 / (k1 * (4 * hy * hy + 4 * hz * hz)), iiy: 1 / (k1 * (4 * hx * hx + 4 * hz * hz)), iiz: 1 / (k1 * (4 * hx * hx + 4 * hy * hy)),
      x: o.x || 0, y: o.y ?? GY + hy, z: o.z || 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, wx: o.wx || 0, wy: o.wy || 0, wz: o.wz || 0, R: new Float64Array(9), J: new Float64Array(6),
      hx, hy, hz, ch: hy, oy: 0, roof: hy, wheels: null, gas: 0, steer: 0, hand: false, dir: o.dir || 0, on: 0, up: 1, still: 0, asleep: false, car: false, who: o.who || null, hits: new Map(), scrape: null, walls: [], grip: 1, mu: o.mu ?? 0.55, e: o.e ?? 0.25, vf: 0, vr: 0,
      F: { cx: 0, cy: 0, cz: 0, fx: 0, fz: -1, rx: 1, rz: 0, ex: hx, ey: hy, ez: hz }, Cr: [], light: true,
    };
    for (const s of [-1, 1]) for (const u of [-1, 1]) for (const f of [-1, 1]) b.Cr.push([s * hx, u * hy, f * hz]);
    turnTo(b, b.dir); frame(b); foot(b); bodies.push(b); return b;
  }
  function turnTo(b, dir) { b.qx = 0; b.qy = Math.sin(dir / 2); b.qz = 0; b.qw = Math.cos(dir / 2); }
  function remove(b) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); b.gone = true; }
  function wakeUp(b) { b.asleep = false; b.still = 0; }

  // ───────── матрица, инерция, след на земле ─────────
  function frame(b) {
    const x = b.qx, y = b.qy, z = b.qz, w = b.qw, R = b.R, J = b.J, p = b.iix, q = b.iiy, s = b.iiz;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + z * w); R[2] = 2 * (x * z - y * w); R[3] = 2 * (x * y - z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z + x * w); R[6] = 2 * (x * z + y * w); R[7] = 2 * (y * z - x * w); R[8] = 1 - 2 * (x * x + y * y);
    J[0] = p * R[0] * R[0] + q * R[3] * R[3] + s * R[6] * R[6]; J[1] = p * R[0] * R[1] + q * R[3] * R[4] + s * R[6] * R[7]; J[2] = p * R[0] * R[2] + q * R[3] * R[5] + s * R[6] * R[8];
    J[3] = p * R[1] * R[1] + q * R[4] * R[4] + s * R[7] * R[7]; J[4] = p * R[1] * R[2] + q * R[4] * R[5] + s * R[7] * R[8]; J[5] = p * R[2] * R[2] + q * R[5] * R[5] + s * R[8] * R[8];
    b.up = R[4];
  }
  // прямоугольник на земле вдоль машины и высота: для лежащей на боку он другой
  function foot(b) {
    const R = b.R, F = b.F; let fx = -R[6], fz = -R[8], l = hyp(fx, fz); if (l < 0.4) { fx = R[3]; fz = R[5]; l = hyp(fx, fz) || 1; } else b.dir = Math.atan2(-fx, -fz); fx /= l; fz /= l; const rx = -fz, rz = fx;
    F.fx = fx; F.fz = fz; F.rx = rx; F.rz = rz; F.ex = abs(R[0] * rx + R[2] * rz) * b.hx + abs(R[3] * rx + R[5] * rz) * b.hy + abs(R[6] * rx + R[8] * rz) * b.hz; F.ez = abs(R[0] * fx + R[2] * fz) * b.hx + abs(R[3] * fx + R[5] * fz) * b.hy + abs(R[6] * fx + R[8] * fz) * b.hz;
    F.ey = abs(R[1]) * b.hx + abs(R[4]) * b.hy + abs(R[7]) * b.hz; F.cx = b.x + R[3] * b.oy; F.cy = b.y + R[4] * b.oy; F.cz = b.z + R[5] * b.oy;
  }
  function push(b, jx, jy, jz, rx, ry, rz) {
    b.vx += jx * b.im; b.vy += jy * b.im; b.vz += jz * b.im; const J = b.J, tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx;
    b.wx += J[0] * tx + J[1] * ty + J[2] * tz; b.wy += J[1] * tx + J[3] * ty + J[4] * tz; b.wz += J[2] * tx + J[4] * ty + J[5] * tz;
  }
  // обратная «масса» точки вдоль направления
  function inv(b, nx, ny, nz, rx, ry, rz) { const J = b.J, tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx; return b.im + tx * (J[0] * tx + J[1] * ty + J[2] * tz) + ty * (J[1] * tx + J[3] * ty + J[4] * tz) + tz * (J[2] * tx + J[4] * ty + J[5] * tz); }

  // ───────── что под точкой: дорога, трамплин, крыша, дно ─────────
  // y — докуда достаём: настил выше этого над нами, а не под нами
  const SF = { h: 0, nx: 0, ny: 1, nz: 0, s: 0 }, S1 = { ...SF };
  function lay(b, x, z, y) {
    SF.h = b.sunk || b.overW ? (W.wet?.(x, z) ? -3 : GY) : GY; SF.nx = SF.nz = 0; SF.ny = 1;
    if (b.roofs) { const q = W.roof(x, z); if (q && q.h <= y && q.h > SF.h) SF.h = q.h; }
    if (b.rs) for (const r of b.rs) if (surf(r, x, z, S1) && S1.h <= y && S1.h > SF.h) Object.assign(SF, S1);
    return SF;
  }
  const AIR = 9.81;
  // полёт: настоящая тяжесть, воздух тормозит и ставит носом по ходу. Газ и тормоз качают нос, как маховик из колёс, руль чуть кренит. Газ, зажатый ещё с разгона, нос не трогает: его надо отпустить и нажать снова
  function fly(b, h) {
    b.vy += (G9 - AIR) * h; const sp = hyp(b.vx, b.vy, b.vz), R = b.R, k = Math.exp(-0.0004 * sp * h); b.vx *= k; b.vy *= k; b.vz *= k; if (sp < 2) return;
    const fx = -R[6], fy = -R[7], fz = -R[8], q = Math.min(1.4, (sp / 32) ** 2) * 0.55 * h, x = b.vx / sp, y = b.vy / sp, z = b.vz / sp; b.wx += (fy * z - fz * y) * q; b.wy += (fz * x - fx * z) * q; b.wz += (fx * y - fy * x) * q;
    const d = Math.exp(-0.22 * h); b.wx *= d; b.wy *= d; b.wz *= d; if (!b.car || b.dead) return;
    if (b.air && !(b.gas > 0.1)) b.air.free = true; const p = (b.gas > 0 ? (b.air?.free ? b.gas * 0.9 : 0) : b.gas * 1.25) * h, l = -b.steer * 1.1 * h; if (abs(b.wx * R[0] + b.wy * R[1] + b.wz * R[2]) < 2.6) { b.wx += R[0] * p; b.wy += R[1] * p; b.wz += R[2] * p; } if (abs(b.wx * R[6] + b.wy * R[7] + b.wz * R[8]) < 2.6) { b.wx += R[6] * l; b.wy += R[7] * l; b.wz += R[8] * l; }
  }

  // ───────── колёса: пружина, мотор, тормоз, занос ─────────
  const MU = 1.72;
  function roll(b, h) {
    SF.h = GY; SF.nx = SF.nz = 0; SF.ny = 1;
    const R = b.R, ux = R[3], uy = R[4], uz = R[5]; let sum = 0, on = 0; const down = b.aero && b.on > 1 ? b.aero * Math.min(1, (b.vf * b.vf) / 1600) : 0; if (down) b.vy -= G9 * down * h; // прижим: на скорости воздух давит машину к дороге
    for (const w of b.wheels) {
      const ax = R[0] * w.lx + R[3] * w.ly + R[6] * w.lz, ay = R[1] * w.lx + R[4] * w.ly + R[7] * w.lz, az = R[2] * w.lx + R[5] * w.ly + R[8] * w.lz, free = b.ray + b.sag; w.N = 0; w.on = false; if (b.gnd) lay(b, b.x + ax, b.z + az, b.y + ay); const { nx, ny, nz } = SF, un = ux * nx + uy * ny + uz * nz; let d = un > 0.2 ? ((b.y + ay - SF.h) * ny) / un : 1e9;
      if (d < free) {
        d = Math.max(d, b.wr * 0.5); const rx = ax - ux * d, ry = ay - uy * d, rz = az - uz * d, x = free - d, vy = b.gnd ? (b.vx + b.wy * rz - b.wz * ry) * nx + (b.vy + b.wz * rx - b.wx * rz) * ny + (b.vz + b.wx * ry - b.wy * rx) * nz : b.vy + b.wz * rx - b.wx * rz; let N = b.ks * x - b.cs * vy; if (x > 0.17) N += b.ks * 5 * (x - 0.17);
        if (N > 0) { N = Math.min(N, b.m * G9 * (b.gnd ? 3.4 : 2.2)); w.N = N; w.on = true; w.nx = nx; w.ny = ny; w.nz = nz; w.rx = rx; w.ry = ry; w.rz = rz; w.cx = b.x + rx; w.cz = b.z + rz; sum += N; on++; push(b, nx * N * h, ny * N * h, nz * N * h, rx, ry, rz); }
      } else d = free;
      w.y = b.wr + b.ray - d; // насколько колесо ушло в арку
    }
    for (const w of b.wheels) w.hi = b.gnd && (b.overW || !!b.ramp || b.y - b.ch > 0.6);
    b.on = on; const F = b.F; b.vf = b.vx * F.fx + b.vz * F.fz; b.vr = b.vx * F.rx + b.vz * F.rz; const vf = b.vf, sp = hyp(b.vx, b.vz), gr = b.grip * (1 - b.loose * (b.firm ? 0.42 : 0.7)), mg = MU * gr * G9 * (1 + down); if (b.loose) b.loose = Math.max(0, b.loose - h * (b.firm ? 1.15 : 0.7));
    // куда сносит заднюю ось: ноль, пока колёса держат, и растёт в заносе. В обычном повороте кузов и так стоит под углом к пути, это не занос
    const rs = vf > 0 && sp > 3 ? Math.atan2(b.vr + b.wy * b.wheels[2].lz, vf) : 0, tk = Math.min(1, abs(b.steer));
    // руль: на скорости колёса повернуть до упора нельзя, шины всё равно не удержат. Занос руль ловит сам
    const lim = Math.min(0.56, Math.atan((b.wb * mg) / Math.max(1, vf * vf)) + 0.035 / (1 + Math.max(0, abs(vf) - 6) * 0.12)); let want = -b.steer * lim; if (vf > 4 && (b.firm || b.loose < 0.15)) want -= clamp(rs, -0.55, 0.55) * 0.85;
    b.st += clamp(want - b.st, -h * 3.4, h * 3.4); if (!on) { for (const w of b.wheels) w.rate *= 0.995; b.slip = 0; return; }
    // ручник срывает зад. Дальше занос держат газ и руль в ту же сторону: отпустил любое — тачка выравнивается
    if (b.hand && sp > 4.5 && tk > 0.1) { b.drift = Math.min(1, b.drift + h * 6); b.held += h; } else { b.held = 0; if (b.drift) b.drift = Math.max(0, b.drift - h * (b.gas > 0.3 && tk > 0.25 && b.steer * rs < 0 && abs(rs) > 0.1 && sp > 6.5 ? 0.35 : 4)); }
    // мотор и тормоза: ускорение вдоль машины
    const g = b.gas; let a = 0, brake = 0; if (g > 0.02) { if (vf < -0.4) brake = 18; else { a = clamp((b.top * g - vf) * 1.25, -6, b.acc * Math.min(1, 30 / Math.max(1, vf))); if (a > 0) a = Math.max(a, Math.min(1.2, (b.top * g - vf) * 4)); } } else if (g < -0.02) { if (vf > 0.6) brake = 19 * -g * (b.brk || 1); else a = -clamp((vf + 6.5) * 1.6, 0, 6.5) * -g; } else brake = Math.min(3 + abs(vf) * 0.22, abs(vf) / h);
    if (b.dead) { a = 0; brake = Math.max(brake, 2.5); } const M = b.m, cs = Math.cos(b.st), sn = Math.sin(b.st); let slipMax = 0, sx = 0, sz = 0;
    // сколько сцепления отдать газу или тормозу: чем круче руль, тем больше остаётся повороту
    const part = 0.96 - tk * (brake ? 0.16 + 0.22 * b.tc : 0.16 + 0.46 * b.tc * (1 - b.drift * 0.6));
    for (const w of b.wheels) {
      if (!w.on) { w.slip = 0; w.rate *= 0.99; continue; } const share = w.N / sum, c = w.rear ? 1 : cs, s = w.rear ? 0 : sn, fx = F.fx * c - F.rx * s, fz = F.fz * c - F.rz * s, rx = -fz, rz = fx; // куда смотрит колесо
      const wx = b.vx + b.wy * w.rz - b.wz * w.ry, wz = b.vz + b.wx * w.ry - b.wy * w.rx, vl = wx * fx + wz * fz, vs = wx * rx + wz * rz, lock = b.hand && w.rear, cap = MU * gr * w.N * h; let jl, js = -vs * M * share, sl = 0;
      if (lock) { const v = hyp(vl, vs) || 1; jl = (-vl / v) * cap * 0.55; js = (-vs / v) * cap * 0.45; if (abs(vl) * M * share < abs(jl)) jl = -vl * M * share; if (abs(vs) * M * share < abs(js)) js = -vs * M * share; sl = Math.min(1, v / 5); w.rate = 0; } else {
        const drive = b.rwd ? (w.rear ? 1 : 0) : 1, k = b.rwd ? (drive ? share / Math.max(0.05, rearShare(b, sum)) : 0) : share; jl = a * M * k * h * (drive || 0); if (brake) jl += -Math.sign(vl) * Math.min(brake * h, abs(vl)) * M * share;
        const most = cap * part, over = abs(jl) / Math.max(1, most); if (over > 1) { jl /= over; if (brake) sl = Math.min(1, (over - 1) * 2 + 0.25) * Math.min(1, abs(vl) / 4); else sl = Math.min(1, (over - 1) * 1.5) * (1 - 0.75 * tk * b.tc); }
        const side = Math.sqrt(Math.max(0, cap * cap - jl * jl)) * (w.rear ? 1 - 0.28 * b.drift : 1); if (abs(js) > side) { sl = Math.max(sl, Math.min(1, (abs(vs) - 0.25) / 2.2)); js = Math.sign(js) * side * (abs(vs) > 2.5 ? 0.9 : 1); }
        const spin = !brake && over > 1 ? 1 + (over - 1) * 1.4 * (1 - 0.8 * tk * b.tc) : 1; w.rate = (brake && over > 1.6 ? 0 : (vl / b.wr) * spin) + (spin > 1 && abs(vl) < 3 ? (Math.sign(a) * 9) / b.wr : 0);
      }
      w.spin = (w.spin + w.rate * h) % 6.2831853; w.slip = sl; if (sl > slipMax) slipMax = sl; w.dx = fx; w.dz = fz;
      w.jx = fx * jl; w.jz = fz * jl; w.kx = rx * js; w.kz = rz * js; sx += w.jx + w.kx; sz += w.jz + w.kz;
    }
    for (const w of b.wheels) if (w.on) { push(b, w.jx, -(w.jx * w.nx + w.jz * w.nz) / w.ny, w.jz, w.rx, w.ry * 0.85, w.rz); push(b, w.kx, -(w.kx * w.nx + w.kz * w.nz) / w.ny, w.kz, w.rx, w.ry * 0.42, w.rz); } // на склоне тяга идёт вдоль склона
    b.slip = slipMax;
    // занос под контролем: в заносе держим угол, который просит руль, без ручника возвращаем зад на место. Волчком не закрутит
    if (sp > 3 && on > 2 && vf > 0.5) {
      const dr = b.drift, aim = -b.steer * dr * (b.hand ? Math.min(2.9, 0.62 + Math.max(0, b.held - 0.3) * 4.5) : 0.52), off = rs - aim, over = abs(off) - (dr > 0.05 ? 0.03 : 0.10);
      if (over > 0) { const path = (sz * b.vx - sx * b.vz) / (M * h * sp * sp), w = clamp(-off * (b.hand ? 4.2 : 5) - path, -2.7, 2.7), k = Math.min(1, over * 5) * (b.firm ? 1 - b.loose * 0.6 : Math.max(0, 1 - b.loose * 4)); b.wy += (w - b.wy) * Math.min(1, h * 9 * k * (0.4 + 0.6 * Math.min(1.2, gr))); }
    } else if (vf < -3 && on > 2) b.wy *= 1 - h * 1.2;
  }
  function rearShare(b, sum) { let r = 0; for (const w of b.wheels) if (w.rear) r += w.N; return r / sum; }

  // ───────── касания ─────────
  const C = []; let nC = 0;
  function touch(a, b, px, py, pz, nx, ny, nz, depth, mu, e, who, kind) {
    const c = C[nC] || (C[nC] = {}); nC++; c.a = a; c.b = b; c.nx = nx; c.ny = ny; c.nz = nz; c.px = px; c.py = py; c.pz = pz; c.ax = px - a.x; c.ay = py - a.y; c.az = pz - a.z; let k = inv(a, nx, ny, nz, c.ax, c.ay, c.az); if (b) { c.bx = px - b.x; c.by = py - b.y; c.bz = pz - b.z; k += inv(b, nx, ny, nz, c.bx, c.by, c.bz); }
    c.k = 1 / k; let x = nz, y = 0, z = -nx; if (abs(ny) > 0.7) { x = ny; y = -nx; z = 0; } const l = 1 / (hyp(x, y, z) || 1); x *= l; y *= l; z *= l; c.sx = x; c.sy = y; c.sz = z; c.tx = ny * z - nz * y; c.ty = nz * x - nx * z; c.tz = nx * y - ny * x;
    c.ks = 1 / (inv(a, x, y, z, c.ax, c.ay, c.az) + (b ? inv(b, x, y, z, c.bx, c.by, c.bz) : 0)); c.kt = 1 / (inv(a, c.tx, c.ty, c.tz, c.ax, c.ay, c.az) + (b ? inv(b, c.tx, c.ty, c.tz, c.bx, c.by, c.bz) : 0));
    c.depth = depth; c.mu = mu; c.jn = c.js = c.jt = 0; c.who = who; c.kind = kind; const vn = rel(c); c.v0 = -vn; c.out = vn < -1.2 ? -vn * e : 0; return c;
  }
  let rvx = 0, rvy = 0, rvz = 0;
  function rel(c) {
    const a = c.a, b = c.b; rvx = a.vx + a.wy * c.az - a.wz * c.ay; rvy = a.vy + a.wz * c.ax - a.wx * c.az; rvz = a.vz + a.wx * c.ay - a.wy * c.ax; if (b) { rvx -= b.vx + b.wy * c.bz - b.wz * c.by; rvy -= b.vy + b.wz * c.bx - b.wx * c.bz; rvz -= b.vz + b.wx * c.by - b.wy * c.bx; } return rvx * c.nx + rvy * c.ny + rvz * c.nz;
  }
  function solve() {
    for (let it = 0; it < 7; it++) for (let i = 0; i < nC; i++) {
      const c = C[i], a = c.a, b = c.b, vn = rel(c); let j = Math.max(0, c.jn + (c.out - vn) * c.k), d = j - c.jn; c.jn = j; if (d) { push(a, c.nx * d, c.ny * d, c.nz * d, c.ax, c.ay, c.az); if (b) push(b, -c.nx * d, -c.ny * d, -c.nz * d, c.bx, c.by, c.bz); }
      if (!c.mu) continue; rel(c); let u = c.js - (rvx * c.sx + rvy * c.sy + rvz * c.sz) * c.ks, w = c.jt - (rvx * c.tx + rvy * c.ty + rvz * c.tz) * c.kt; const l = hyp(u, w), most = c.mu * c.jn; if (l > most) { u *= most / l; w *= most / l; }
      const du = u - c.js, dw = w - c.jt, x = c.sx * du + c.tx * dw, y = c.sy * du + c.ty * dw, z = c.sz * du + c.tz * dw; c.js = u; c.jt = w; push(a, x, y, z, c.ax, c.ay, c.az); if (b) push(b, -x, -y, -z, c.bx, c.by, c.bz);
    }
    for (let i = 0; i < nC; i++) {
      const c = C[i], over = c.depth - 0.008; if (over > 0) { const s = c.b ? c.b.im / (c.a.im + c.b.im) : 0, k = Math.min(over * 0.35, 0.09); c.a.x += c.nx * k * (1 - s); c.a.y += c.ny * k * (1 - s); c.a.z += c.nz * k * (1 - s); if (c.b) { c.b.x -= c.nx * k * s; c.b.y -= c.ny * k * s; c.b.z -= c.nz * k * s; } }
      if (c.jn > 0) { rel(c); const vt = hyp(rvx - c.nx * c.out, rvy - c.ny * c.out, rvz - c.nz * c.out); note(c.a, c, 1, vt); if (c.b) note(c.b, c, -1, vt); }
    }
  }
  // запоминаем удары за кадр: по одному на каждого, с кем столкнулись
  function note(b, c, s, vt) {
    const key = c.b ? (s > 0 ? c.b : c.a) : c.who || c.kind, dv = c.jn * b.im; let h = b.hits.get(key); if (!h) b.hits.set(key, (h = { who: key, kind: c.kind, dv: 0, v: 0, vt: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, w: 0 }));
    h.dv += dv; h.v = Math.max(h.v, c.v0); h.vt = Math.max(h.vt, vt); h.w += dv; h.x += c.px * dv; h.y += c.py * dv; h.z += c.pz * dv; h.nx += c.nx * s * dv; h.ny += c.ny * s * dv; h.nz += c.nz * s * dv;
  }

  // земля: лёг на бок, на крышу или пробил подвеску
  function ground(b) {
    const R = b.R; if (b.gnd) return slope(b); if (b.F.cy - b.F.ey - 0.25 > GY) return; const mu = b.car ? (b.up > 0.6 ? 0.3 : 0.5) : b.mu; for (const [lx, ly, lz] of b.Cr) { const y = b.y + R[1] * lx + R[4] * ly + R[7] * lz; if (y < GY) touch(b, null, b.x + R[0] * lx + R[3] * ly + R[6] * lz, y, b.z + R[2] * lx + R[5] * ly + R[8] * lz, 0, 1, 0, GY - y, mu, b.car ? 0.12 : b.e, null, "ground"); }
  }
  function slope(b) { const R = b.R, mu = b.car ? (b.up > 0.6 ? 0.3 : 0.5) : b.mu; for (const [lx, ly, lz] of b.Cr) { const x = b.x + R[0] * lx + R[3] * ly + R[6] * lz, y = b.y + R[1] * lx + R[4] * ly + R[7] * lz, z = b.z + R[2] * lx + R[5] * ly + R[8] * lz; lay(b, x, z, y + 0.75); if (y < SF.h) touch(b, null, x, y, z, SF.nx, SF.ny, SF.nz, (SF.h - y) * SF.ny, mu, b.car ? 0.1 : b.e, null, "ground"); } }
  const CU = [-1, 1, 1, -1], CV = [-1, -1, 1, 1];
  function walls(b) {
    const F = b.F, lo = F.cy - F.ey, hi = F.cy + F.ey, { ex, ez } = F;
    for (const s of b.walls) {
      const o = s[4]; if (o && ((o.ramp && (o.ramp === b.ramp || b.rampT > 0)) || (b.roofB && o === b.roofB)) ) continue; if (o && (o.off || (o.h ?? 3) + (o.rh || 0) < lo + 0.06 || (o.mh || 0) > hi)) continue;
      const au = (s[0] - F.cx) * F.rx + (s[1] - F.cz) * F.rz, av = (s[0] - F.cx) * F.fx + (s[1] - F.cz) * F.fz, bu = (s[2] - F.cx) * F.rx + (s[3] - F.cz) * F.rz, bv = (s[2] - F.cx) * F.fx + (s[3] - F.cz) * F.fz;
      if ((au < -ex && bu < -ex) || (au > ex && bu > ex) || (av < -ez && bv < -ez) || (av > ez && bv > ez)) continue; const du = bu - au, dv = bv - av, l = hyp(du, dv); if (l < 1e-4) continue; let nu = -dv / l, nv = du / l, s0 = -au * nu - av * nv; if (s0 < 0) { nu = -nu; nv = -nv; s0 = -s0; } if (s0 > ex * abs(nu) + ez * abs(nv)) continue;
      const top = o ? (o.h ?? 3) : 3, py = clamp(b.y - 0.06, lo + 0.04, Math.max(lo + 0.05, Math.min(top * 0.95, hi))); let n = 0;
      if (o?.give && W.snap) { const v = -(b.vx * (nu * F.rx + nv * F.fx) + b.vz * (nu * F.rz + nv * F.fz)); if (v > o.give && W.snap(o, b, v)) continue; }
      for (let q = 0; q < 4; q++) { const cu = CU[q] * ex, cv = CV[q] * ez, d = s0 + cu * nu + cv * nv; if (d >= 0 || d < -1.5) continue; const t = ((cu - au) * du + (cv - av) * dv) / (l * l); if (t < -0.02 || t > 1.02) continue; n++; touch(b, null, F.cx + F.rx * cu + F.fx * cv, py, F.cz + F.rz * cu + F.fz * cv, nu * F.rx + nv * F.fx, 0, nu * F.rz + nv * F.fz, -d, 0.32, 0.16, o, "wall"); }
      if (n) continue;
      for (let q = 0; q < 2; q++) { const u = q ? bu : au, v = q ? bv : av, gu = ex - abs(u), gv = ez - abs(v); if (gu <= 0 || gv <= 0) continue; const side = gu < gv, mu = side ? -Math.sign(u || 1) : 0, mv = side ? 0 : -Math.sign(v || 1); touch(b, null, q ? s[2] : s[0], py, q ? s[3] : s[1], mu * F.rx + mv * F.fx, 0, mu * F.rz + mv * F.fz, Math.min(gu, gv), 0.32, 0.16, o, "wall"); }
    }
  }
  // столбы и стволы
  function posts(b) {
    const F = b.F, lo = F.cy - F.ey, { ex, ez } = F;
    for (const p of b.posts) {
      if (p.off || p.h < lo + 0.05) continue; const u = (p.x - F.cx) * F.rx + (p.z - F.cz) * F.rz, v = (p.x - F.cx) * F.fx + (p.z - F.cz) * F.fz; if (abs(u) > ex + p.r || abs(v) > ez + p.r) continue; const qu = clamp(u, -ex, ex), qv = clamp(v, -ez, ez); let nu = qu - u, nv = qv - v, d = hyp(nu, nv), depth;
      if (d > 1e-5) { if (d > p.r) continue; nu /= d; nv /= d; depth = p.r - d; } else { const gu = ex - abs(u), gv = ez - abs(v), side = gu < gv; nu = side ? -Math.sign(u || 1) : 0; nv = side ? 0 : -Math.sign(v || 1); depth = Math.min(gu, gv) + p.r; }
      const nx = nu * F.rx + nv * F.fx, nz = nu * F.rz + nv * F.fz; if (p.give && W.snap) { const v0 = -((b.vx + b.wy * (p.z - b.z)) * nx + (b.vz - b.wy * (p.x - b.x)) * nz); if (v0 > p.give && W.snap(p, b, v0)) continue; }
      touch(b, null, p.x + nx * p.r, clamp(b.y - 0.08, lo + 0.04, Math.max(lo + 0.05, p.h * 0.95)), p.z + nz * p.r, nx, 0, nz, depth, 0.3, 0.12, p, "post");
    }
  }
  // вода и ямы: дальше края не пускает
  function shore(b) {
    if (!b.wetNear || b.overW || b.F.cy - b.F.ey > 0.5) return; const F = b.F; for (let q = 0; q < 6; q++) { const cu = q < 4 ? CU[q] * F.ex : 0, cv = q < 4 ? CV[q] * F.ez : (q === 4 ? 1 : -1) * F.ez, x = F.cx + F.rx * cu + F.fx * cv, z = F.cz + F.rz * cu + F.fz * cv; if (!W.wet(x, z)) continue; let nx = 0, nz = 0; for (let k = 0; k < 8; k++) { const a = k * 0.7853982, c = Math.cos(a), s = Math.sin(a); if (!W.wet(x + c * 1.6, z + s * 1.6)) { nx += c; nz += s; } } let l = hyp(nx, nz); if (l < 0.3) { nx = b.x - x; nz = b.z - z; l = hyp(nx, nz) || 1; } touch(b, null, x, b.y - 0.06, z, nx / l, 0, nz / l, 0.06, 0.2, 0.1, null, "water"); }
  }
  // прямоугольник о прямоугольник: ось наименьшего захода и углы, которые зашли
  const ov = { d: 0, x: 0, z: 0 };
  function overlap(A, B) {
    const dx = A.cx - B.cx, dz = A.cz - B.cz; let best = 1e9; for (let q = 0; q < 4; q++) {
      const E = q < 2 ? A : B, x = q & 1 ? E.fx : E.rx, z = q & 1 ? E.fz : E.rz, pa = A.ex * abs(A.rx * x + A.rz * z) + A.ez * abs(A.fx * x + A.fz * z), pb = B.ex * abs(B.rx * x + B.rz * z) + B.ez * abs(B.fx * x + B.fz * z), s = dx * x + dz * z, o = pa + pb - abs(s); if (o <= 0) return false; if (o < best - 1e-6) { best = o; const g = s < 0 ? -1 : 1; ov.x = x * g; ov.z = z * g; }
    } ov.d = best; return true;
  }
  const inside = (F, x, z, e) => { const dx = x - F.cx, dz = z - F.cz; return abs(dx * F.rx + dz * F.rz) < F.ex + e && abs(dx * F.fx + dz * F.fz) < F.ez + e; };
  function pair(a, b) {
    const A = a.F, B = b.F, lo = Math.max(A.cy - A.ey, B.cy - B.ey), hi = Math.min(A.cy + A.ey, B.cy + B.ey), yo = hi - lo; if (yo <= 0.03 || !overlap(A, B)) return; const nx = ov.x, nz = ov.z, dep = ov.d, light = a.light || b.light, mu = 0.3, e = light ? 0.3 : 0.14; let n = 0;
    if (yo < dep * 0.7 && yo < 0.4 && abs(A.cy - B.cy) > Math.min(A.ey, B.ey)) { // один сверху другого
      const up = A.cy > B.cy, T = up ? A : B, D = up ? B : A, y = up ? A.cy - A.ey : B.cy - B.ey, s = up ? 1 : -1; for (let q = 0; q < 4; q++) { const x = T.cx + T.rx * CU[q] * T.ex + T.fx * CV[q] * T.ez, z = T.cz + T.rz * CU[q] * T.ex + T.fz * CV[q] * T.ez; if (inside(D, x, z, 0.02)) { n++; touch(a, b, x, y + yo / 2, z, 0, s, 0, yo, 0.45, 0.08, null, "car"); } } if (!n) touch(a, b, (Math.max(A.cx - A.ex, B.cx - B.ex) + Math.min(A.cx + A.ex, B.cx + B.ex)) / 2, y + yo / 2, (A.cz + B.cz) / 2, 0, s, 0, yo, 0.45, 0.08, null, "car"); return;
    }
    // сильный удар чуть подбрасывает: бампер лезет под бампер
    const cl = -((a.vx - b.vx) * nx + (a.vz - b.vz) * nz), lift = light ? 0 : clamp((cl - 5) * 0.014, 0, 0.3), py = clamp((a.y + b.y) / 2 - 0.05, lo + 0.02, hi - 0.02), sa = B.ex * abs(B.rx * nx + B.rz * nz) + B.ez * abs(B.fx * nx + B.fz * nz), sb = A.ex * abs(A.rx * nx + A.rz * nz) + A.ez * abs(A.fx * nx + A.fz * nz), k = 1 / Math.sqrt(1 + lift * lift);
    for (let q = 0; q < 4; q++) { const x = A.cx + A.rx * CU[q] * A.ex + A.fx * CV[q] * A.ez, z = A.cz + A.rz * CU[q] * A.ex + A.fz * CV[q] * A.ez; if (inside(B, x, z, 0.015)) { const p = sa - ((x - B.cx) * nx + (z - B.cz) * nz); if (p > 0) { n++; touch(a, b, x, py, z, nx * k, lift * k, nz * k, p, mu, e, null, "car"); } } }
    for (let q = 0; q < 4; q++) { const x = B.cx + B.rx * CU[q] * B.ex + B.fx * CV[q] * B.ez, z = B.cz + B.rz * CU[q] * B.ex + B.fz * CV[q] * B.ez; if (inside(A, x, z, 0.015)) { const p = sb + ((x - A.cx) * nx + (z - A.cz) * nz); if (p > 0) { n++; touch(a, b, x, py, z, nx * k, lift * k, nz * k, p, mu, e, null, "car"); } } }
    if (!n) { const t = sa / (sa + sb || 1); touch(a, b, B.cx + (A.cx - B.cx) * t, py, B.cz + (A.cz - B.cz) * t, nx * k, lift * k, nz * k, dep, mu, e, null, "car"); }
  }

  // мотоцикл держит седок: нос ходит вверх и вниз, набок не валится
  function ride(b) { const R = b.R, rx = Math.cos(b.dir), rz = -Math.sin(b.dir), p = Math.asin(clamp(-R[7], -0.95, 0.95)), w = b.wx * rx + b.wz * rz; b.wx = rx * w; b.wz = rz * w; const s = Math.sin(p / 2), c = Math.cos(p / 2), S = Math.sin(b.dir / 2), K = Math.cos(b.dir / 2); b.qx = K * s; b.qy = S * c; b.qz = -S * s; b.qw = K * c; }
  // где машина сейчас: на трамплине, в воздухе, над водой, в воде
  function under(b, h) {
    const lo = b.F.cy - b.F.ey, g = lay(b, b.x, b.z, b.y + 0.3).h; b.ramp = null; if (b.rs) for (const r of b.rs) if (surf(r, b.x, b.z, S1) && S1.h < b.y + 0.3) b.ramp = r; if (b.ramp) b.rampT = 0.35; else if (b.rampT > 0) b.rampT -= h;
    b.roofB = null; if (b.roofs) { const q = W.roof(b.x, b.z); if (q && q.h < b.y + 0.3) b.roofB = q.b; }
    b.overW = !!W.wet?.(b.x, b.z) && !b.ramp; if (b.overW && lo < -0.25) { if (!b.sunk) { b.sunk = 1e-3; W.splash?.(b); } } if (b.sunk) { b.sunk += h; const k = Math.exp(-2.6 * h); b.vx *= k; b.vz *= k; b.vy *= k; b.vy += G9 * 0.72 * h; b.wx *= k; b.wy *= k; b.wz *= k; }
    const up = !b.on && lo - g > 0.12; if (up && !b.sunk) { if (!b.air) b.air = { t: 0, x: b.x, z: b.z, y0: lo, top: 0, flip: 0, spin: 0, roll: 0, v: hyp(b.vx, b.vz), from: b.lastR || null }; const a = b.air, R = b.R; a.t += h; a.top = Math.max(a.top, lo); a.vy = b.vy; a.flip += (b.wx * R[0] + b.wy * R[1] + b.wz * R[2]) * h; a.roll += (b.wx * R[6] + b.wy * R[7] + b.wz * R[8]) * h; a.spin += b.wy * h; fly(b, h); }
    else if (b.air) { const a = b.air; if (b.sunk || (b.airE = (b.airE || 0) + h) > 0.05) { b.air = null; b.airE = 0; a.d = hyp(b.x - a.x, b.z - a.z); if (a.t > 0.25) { b.land = a; a.wet = !!b.sunk; } } } if (up) b.airE = 0; if (b.ramp) b.lastR = b.ramp; else if (b.on > 2) b.lastR = null;
  }

  // ───────── шаг ─────────
  function sub(h) {
    nC = 0; for (const b of bodies) {
      if (b.asleep || b.fixed) continue; b.vy -= G9 * h; if (b.gnd) under(b, h); if (b.wheels) roll(b, h); else { b.vx *= 1 - h * 0.05; b.vz *= 1 - h * 0.05; b.wx *= 1 - h * 0.3; b.wy *= 1 - h * 0.3; b.wz *= 1 - h * 0.3; }
      // перевернулся: руль качает кузов, так можно встать на колёса
      if (b.wheels && b.on < 2 && b.up < 0.75 && b.steer) { const R = b.R, k = -b.steer * h * (b.up < -0.3 ? 19 : 12), w = -(b.wx * R[6] + b.wy * R[7] + b.wz * R[8]); if (abs(w) < 3.4 || w * b.steer < 0) { b.wx += R[6] * k; b.wy += R[7] * k; b.wz += R[8] * k; b.vy += h * 2.2 * abs(b.steer) * (b.F.cy - b.F.ey < GY + 0.1 ? 1 : 0); } }
    }
    for (let i = 0; i < bodies.length; i++) { const b = bodies[i]; if (b.asleep || b.fixed) continue; ground(b); if (b.walls.length) walls(b); if (b.posts?.length) posts(b); if (W.wet) shore(b); }
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i], b = bodies[j]; if ((a.asleep || a.fixed) && (b.asleep || b.fixed)) continue; if (a.pass === b || b.pass === a || (a.asleep && b.still > 0.1) || (b.asleep && a.still > 0.1)) continue; const r = a.F.ex + a.F.ez + b.F.ex + b.F.ez, dx = a.F.cx - b.F.cx, dz = a.F.cz - b.F.cz; if (dx * dx + dz * dz > r * r) continue; const was = nC; pair(a, b); if (nC > was) { if (a.asleep) wakeUp(a); if (b.asleep) wakeUp(b); }
    }
    if (nC) solve();
    for (const b of bodies) {
      if (b.asleep || b.fixed) continue; const wl = hyp(b.wx, b.wy, b.wz), most = b.car ? 9 : 22; if (wl > most) { const k = most / wl; b.wx *= k; b.wy *= k; b.wz *= k; } if (b.upright) { if (b.gnd) ride(b); else { b.wx = b.wz = 0; b.qx = b.qz = 0; } } b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
      const { qx, qy, qz, qw } = b, x = b.wx * h * 0.5, y = b.wy * h * 0.5, z = b.wz * h * 0.5; b.qx += x * qw + y * qz - z * qy; b.qy += y * qw + z * qx - x * qz; b.qz += z * qw + x * qy - y * qx; b.qw += -x * qx - y * qy - z * qz; const l = 1 / hyp(b.qx, b.qy, b.qz, b.qw); b.qx *= l; b.qy *= l; b.qz *= l; b.qw *= l; frame(b); foot(b);
    }
  }
  function step(dt) {
    dt = Math.min(dt, 0.06); if (!(dt > 0)) return; let fast = 1; for (const b of bodies) if (!b.asleep && b.rs && hyp(b.vx, b.vz) > 26) fast = 2; const n = Math.max(1, Math.ceil(dt / DT - 0.01)) * fast, h = dt / n; // на быстром заезде шаг мельче, иначе нос проскочил бы настил
    for (const b of bodies) {
      b.hits.clear(); if (b.asleep || b.fixed) continue; const r = Math.max(b.F.ex, b.F.ez) * 1.42 + hyp(b.vx, b.vz) * dt + 0.6; b.good = [b.x, b.y, b.z, b.qx, b.qy, b.qz, b.qw];
      b.walls = W.segs ? [...W.segs(b.x, b.z, r)] : []; b.posts = W.round ? W.round(b.x, b.z, r) : null; b.wetNear = false; if (W.wet) for (let k = 0; k < 8 && !b.wetNear; k++) { const a = k * 0.7853982; b.wetNear = W.wet(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r) || W.wet(b.x + Math.cos(a) * r * 0.6, b.z + Math.sin(a) * r * 0.6); }
      const lo = b.F.cy - b.F.ey; b.rs = W.ramps?.(b.x, b.z) || null; b.roofs = !!W.roof && lo > 2.2; b.gnd = !!(b.rs || b.roofs || b.sunk || b.air || b.overW || lo > 0.35); if (!b.gnd) { b.ramp = b.roofB = b.lastR = null; b.rampT = 0; }
    }
    for (let k = 0; k < n; k++) { if (W.near) for (let i = bodies.length - 1; i >= 0; i--) { const b = bodies[i]; if (b.asleep || b.fixed || (b.light && !b.heavy) || b.F.cy - b.F.ey > 2.1) continue; for (const c of W.near(b, b.F.ex + b.F.ez + 3.2) || []) { const f = c.F || flat(c); if (overlap(b.F, grow(f, 0.03 + hyp(b.vx, b.vz) * h))) W.wake?.(c, b); } } sub(h); }
    for (const b of bodies) {
      if (b.asleep || b.fixed) continue; if (!Number.isFinite(b.x + b.y + b.z + b.qw + b.vx + b.wy)) { [b.x, b.y, b.z, b.qx, b.qy, b.qz, b.qw] = b.good; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; frame(b); foot(b); }
      for (const q of b.hits.values()) { if (b.car && q.dv > (b.firm ? 2.5 : 1.2)) b.loose = Math.max(b.loose, Math.min(1, q.dv / (b.firm ? 11 : 6))); const k = 1 / (q.w || 1); q.x *= k; q.y *= k; q.z *= k; q.nx *= k; q.ny *= k; q.nz *= k; }
      const quiet = !b.sunk && hyp(b.vx, b.vy, b.vz) < 0.09 && hyp(b.wx, b.wy, b.wz) < 0.12 && !b.gas && !(b.steer && b.up < 0.75); b.still = quiet ? b.still + dt : 0; if (b.still > 0.8) { b.asleep = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.slip = 0; for (const w of b.wheels || []) { w.slip = 0; w.rate = 0; } }
    }
  }
  // машина, которая едет сама по полосе: её прямоугольник
  const FL = { cx: 0, cy: 0.7, cz: 0, fx: 0, fz: 0, rx: 0, rz: 0, ex: 0.9, ey: 0.6, ez: 2.2 }, GR = { ...FL };
  const flat = (c) => { FL.cx = c.x; FL.cz = c.z; FL.fx = -Math.sin(c.dir); FL.fz = -Math.cos(c.dir); FL.rx = -FL.fz; FL.rz = FL.fx; FL.ex = (c.W || 1.8) / 2; FL.ez = (c.L || 4.5) / 2; return FL; };
  const grow = (f, e) => { Object.assign(GR, f); GR.ex += e; GR.ez += e; return GR; };
  // поставить на колёса
  function right(b) { const g = b.gnd ? lay(b, b.x, b.z, b.y + 0.5).h : GY; turnTo(b, b.dir); b.y = g + b.ch + 0.25; b.air = null; b.wx = b.wy = b.wz = 0; b.vx *= 0.3; b.vy = 0; b.vz *= 0.3; wakeUp(b); frame(b); foot(b); }
  function put(b, x, z, dir) { b.air = b.land = b.ramp = b.roofB = null; b.sunk = 0; b.overW = false; b.x = x; b.z = z; b.y = GY + b.ch; b.dir = dir; turnTo(b, dir); b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.st = 0; wakeUp(b); frame(b); foot(b); }
  // толчок в точке мира: взрыв, выстрел
  function kick(b, jx, jy, jz, x = b.x, y = b.y, z = b.z) { wakeUp(b); push(b, jx, jy, jz, x - b.x, y - b.y, z - b.z); }
  // точка мира → в осях кузова (начало на земле посередине) и обратно
  function local(b, x, y, z, dir = false) { const R = b.R; if (!dir) { x -= b.x; y -= b.y; z -= b.z; } return [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z + (dir ? 0 : b.ch), R[6] * x + R[7] * y + R[8] * z]; }
  function world(b, x, y, z) { const R = b.R; y -= b.ch; return [b.x + R[0] * x + R[3] * y + R[6] * z, b.y + R[1] * x + R[4] * y + R[7] * z, b.z + R[2] * x + R[5] * y + R[8] * z]; }
  const velAt = (b, x, y, z) => { x -= b.x; y -= b.y; z -= b.z; return [b.vx + b.wy * z - b.wz * y, b.vy + b.wz * x - b.wx * z, b.vz + b.wx * y - b.wy * x]; };
  return { bodies, car, box, remove, step, right, put, kick, local, world, velAt, wakeUp, overlap: (a, b) => overlap(a, b), GY, G9 };
}

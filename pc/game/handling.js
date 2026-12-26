// Управляемость: как тачка слушается руля. Здесь цифры по кузовам, что добавляют детали и обвес, и плавный руль для клавиш.
// Сама механика колёс в physics.js: b.steer — руль, b.aero — прижим, b.grip — сцепление, b.tc — сколько газ уступает повороту
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), abs = Math.abs;

// 0 — корыто, 1 — гоночная. Высокие и тяжёлые валятся, низкие и широкие держат дугу
const BASE = { kopeyka: 0.34, diga: 0.38, niva: 0.42, solaris: 0.5, sedan: 0.52, mini: 0.72, camry: 0.54, bmw: 0.68, pickup: 0.38, tesla: 0.66, gelik: 0.42, kruzak: 0.4, merin: 0.6, porsche: 0.84, lambo: 0.86, urus: 0.66, ferrari: 0.9, rolls: 0.46, maybach: 0.5, bugatti: 0.8, police: 0.64, taxi: 0.5, moto: 0.8, scooter: 0.55 };
// обвес из «Стайлинга» тоже работает: крылья и юбки прижимают, низкая подвеска меньше валится, лифт наоборот
const WING = { lip: 0.03, duck: 0.05, sport: 0.07, gt: 0.16, bi: 0.14, rally: 0.09, visor: 0.02 }, KIT = { sport: 0.04, carbon: 0.05, wide: 0.05, race: 0.1 }, DROP = { sport: 0.05, stance: 0.03, lift: -0.05, lift2: -0.08 };

// T — детали из tuning.js, L — внешний вид из carlook.js
export function handle(id, T, L) {
  const b = BASE[id] ?? 0.52, h = Math.max(0.2, b + (T?.hnd || 0) + (L ? DROP[L.drop] || 0 : 0));
  return { h, aero: Math.max(0, b - 0.4) * 0.7 + (T?.aero || 0) + (L ? (WING[L.wing] || 0) + (KIT[L.kit] || 0) : 0), grip: 0.95 + 0.1 * Math.min(1.2, h) };
}
// для шкалы в салоне: 100 — лучшая тачка со всеми деталями
export const score = (id, T, L) => { const q = handle(id, T, L); return Math.min(100, Math.round((q.h * 0.6 + q.aero * 0.35) * 84)); };
// зимой все в городе на зимней резине: снег скользкий, но тачка слушается
export const winter = (g) => 0.26 + 0.74 * g;

// Клавиша бывает только нажата или нет, поэтому руль крутится не мгновенно: чем быстрее едешь, тем плавнее. Короткий тычок чуть
// поправляет курс, а если держать, тачка поворачивает на всё, что могут шины. Отпустил — руль сам быстро встаёт ровно.
// soft — ручка геймпада, она и так плавная; k — «Руль» из настроек: 0,65 резче, 1,5 мягче
export function wheel(b, want, dt, h, soft, k = 1) {
  const v = abs(b.vf), T = ((0.09 + 0.006 * v) * k) / (0.8 + 0.5 * h), w = b.wh, back = w * want <= 0 || abs(want) < abs(w), rate = soft ? 13 : ((back ? 2.8 : 1) * (b.hand ? 1.6 : 1)) / T;
  b.wh = w + clamp(want - w, -rate * dt, rate * dt); b.steer = Math.sign(b.wh) * abs(b.wh) ** (1 + (soft ? 0.2 : Math.min(0.75, v * 0.025)));
}

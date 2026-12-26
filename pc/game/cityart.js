// Картинка города: свет и время суток, текстуры земли, процедурные фасады, деревья, фонари.
// Фасады рисует шейдер: окна, кирпич, карнизы и витрины считаются по метрам стены,
// поэтому дом любого размера выглядит правильно и всё здание рисуется одним мешем на кусок.

import { treeKit } from "./forest.js";
import { REFLECT_GLSL, WALL_LAYERS } from "./textures.js";
import { HOUSE_GLSL } from "./stucco.js";

const LAYER_M = { plaster: 2.6, stucco: 1.6, peeling: 3, brick: 1.4, brickold: 3, panel: 2.71, ceramic: 1, lime: 3, granite: 1.2, plank: 2, bitumen: 2, rubble: 2.4, shutter: 1.6, concrete: 2.7 };
// FK — какие стили домов есть в этой копии шейдера: 1 обычные (0–9), 2 ручные (10–19), 4 особые (21–28), 8 дома из настоящих деталей (29).
// Глухая стена (20 и 27) есть в каждой
const FACADE_GLSL = /* glsl */ `
${REFLECT_GLSL}
uniform highp sampler2DArray aC; uniform highp sampler2DArray aN; uniform float uRdy; uniform vec3 uSun; uniform float uWet; uniform float uSnow;
${WALL_LAYERS.map((n, i) => `#define L_${n.toUpperCase()} ${i}`).join("\n")}
const float LS[${WALL_LAYERS.length}] = float[${WALL_LAYERS.length}](${WALL_LAYERS.map((n) => (1 / LAYER_M[n]).toFixed(5)).join(", ")});
// что за поверхность в этой точке: слой материала, его сила, выступ от стены в метрах
int gLay = 0; float gK = 1.0; float gRel = 0.0; float gDirt = 1.0;
vec2 gP = vec2(0.0), gPs = vec2(3.0);      // место внутри оконной ячейки и её размер
vec3 gSun = vec3(0.0, 1.0, 1.0);           // солнце в осях стены: вдоль, вверх, наружу
vec3 gVw = vec3(0.0, 0.0, -1.0);           // взгляд в тех же осях
vec3 gVd = vec3(0.0, 0.0, 1.0), gWn = vec3(0.0, 0.0, 1.0), gTn = vec3(1.0, 0.0, 0.0); float gDist = 0.0;
// тень от выступа pr метров на расстоянии d под ним
float under(float d, float pr) {
  if (d < 0.0) return 1.0;
  float len = gSun.z > 0.02 ? pr * gSun.y / max(gSun.z, 0.15) : pr * 0.7;
  return mix(1.0, gSun.z > 0.02 ? 0.5 : 0.72, 1.0 - smoothstep(len * 0.92, len * 1.04 + 0.01, d));
}
// тень от откосов на утопленном стекле и раме
float recess(float px, float w, float py, float ht, float rev) {
  if (gSun.z < 0.02) return 0.75 + 0.25 * smoothstep(0.0, rev * 1.5, ht - py);
  vec2 e = vec2(px, py) + gSun.xy * rev / max(gSun.z, 0.12);
  float s = smoothstep(-0.01, 0.01, e.x) * smoothstep(-0.01, 0.01, w - e.x) * smoothstep(-0.01, 0.01, ht - e.y);
  return mix(0.5, 1.0, s);
}
float fh1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn1(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fh1(i), fh1(i + vec2(1.0, 0.0)), f.x), mix(fh1(i + vec2(0.0, 1.0)), fh1(i + vec2(1.0, 1.0)), f.x), f.y);
}
// кладка настоящего размера: швы и разнобой кирпичей гаснут вдали, чтобы не рябило
vec3 brickC(vec3 c, float u, float v, float sd, float bh, float bl, vec3 mort, float var, float fwv) {
  gLay = L_BRICK; gK = 1.0;
  if (uRdy > 0.5) return c;
  float by = v / bh, row = floor(by);
  float bx = u / bl + 0.5 * mod(row, 2.0);
  float far = smoothstep(0.2, 0.5, fwv / bh);
  vec3 b = c * (1.0 + var * (fh1(vec2(floor(bx), row) + sd) - 0.5) * (1.0 - far));
  float m = (fract(by) < 0.16 || fract(bx) < 0.045) ? 1.0 : 0.0;
  return mix(b, mort, m * 0.6 * (1.0 - far)) * mix(1.0, 0.96, far);
}
// комната за стеклом: луч взгляда уходит внутрь и упирается в стену, пол или потолок
vec3 room(vec2 p, vec2 sz, float h, float shop) {
  vec3 d = vec3(gVw.xy, max(0.06, -gVw.z));
  d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x; d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
  float dep = shop > 0.5 ? 6.0 : 3.0 + 2.2 * fract(h * 7.31);
  vec3 q = vec3(p, 0.0);
  vec3 t = vec3((d.x > 0.0 ? sz.x - p.x : -p.x) / d.x, (d.y > 0.0 ? sz.y - p.y : -p.y) / d.y, dep / d.z);
  float tm = min(t.x, min(t.y, t.z));
  vec3 hp = q + d * tm;
  vec3 wc = mix(vec3(0.80, 0.72, 0.60), 0.55 + 0.45 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + h * 5.0)), fract(h * 29.0) < 0.12 ? 0.24 : 0.07), c; // обои почти у всех светлые
  if (tm == t.z) {
    c = wc; float fx = hp.x / sz.x, a = fract(h * 13.7), b = fract(h * 31.3);
    if (shop > 0.5) { c = vec3(0.86, 0.84, 0.8); float sh = fract(hp.y / 0.42); vec2 g = floor(vec2(hp.x / 0.16, hp.y / 0.42)); if (hp.y < 2.2) c = sh < 0.1 ? vec3(0.5) : mix(vec3(0.3, 0.26, 0.22), 0.5 + 0.35 * cos(6.283 * (vec3(0.0, 0.3, 0.6) + fh1(g))), step(sh, 0.8) * 0.4); }
    else {
      if (hp.y < 0.75 + a * 1.4 && fx > 0.08 + 0.35 * b && fx < 0.55 + 0.4 * a) c = mix(vec3(0.30, 0.18, 0.10), vec3(0.42, 0.40, 0.40), step(0.6, b)) * (fract(hp.x / 0.5) < 0.04 ? 0.6 : 1.0);
      else if (abs(hp.y - 1.75) < 0.28 && abs(fx - 0.35 - 0.3 * a) < 0.14) c = mix(vec3(0.7), 0.4 + 0.4 * cos(vec3(1.0, 2.0, 4.0) * (h * 40.0 + hp.x * 3.0)), 0.8);
    }
  } else if (tm == t.y) c = d.y > 0.0 ? vec3(0.95) : mix(vec3(0.40, 0.26, 0.15), vec3(0.62), shop) * (fract(hp.x / 0.12) < 0.06 ? 0.75 : 1.0);
  else c = wc * 0.8;
  vec3 L = vec3(sz.x * 0.5, sz.y - 0.35, dep * 0.45); float dl = length(hp - L);
  return c * (0.22 + 1.0 / (0.7 + 0.45 * dl * dl));
}
// Стекло. Какое окно в этой точке, решают стили домов, а само оно считается один раз в самом конце (glassDo): раньше его код DirectX
// вставлял в девять мест, и этот шейдер собирался дольше всех остальных вместе. До конца col и em хранят множители: тень откоса и прочее
int gGm = 0; vec3 gGa = vec3(0.0), gGt = vec3(1.0); float gGf = 0.16;
void glassX(inout vec3 col, inout vec3 em, inout float gl, float bi, float fi, float sd, float f0, vec3 tint) { gGm = 1; gGa = vec3(bi, fi, sd); gGf = f0; gGt = tint; col = vec3(1.0); em = vec3(1.0); gl = 0.8; gK = 0.0; gRel = -0.12; }
void glassW(inout vec3 col, inout vec3 em, inout float gl, float bi, float fi, float sd, float v, float H) { glassX(col, em, gl, bi, fi, sd, 0.16, vec3(0.95, 0.98, 1.0)); }
void glassShop(inout vec3 col, inout vec3 em, inout float gl, float h) { gGm = 2; gGa = vec3(h, 0.0, 0.0); gGf = 0.10; gGt = vec3(1.0); col = vec3(1.0); em = vec3(1.0); gl = 0.85; gK = 0.0; gRel = -0.1; }
// сквозь стекло видно комнату и шторы, поверх лежит отражение неба и домов напротив. Витрина: светлый зал с полками
void glassDim(inout vec3 col, inout vec3 em, inout float gl, float h) { gGm = 3; gGa = vec3(h, 0.0, 0.0); gGf = 0.12; gGt = vec3(1.0); col = vec3(1.0); em = vec3(1.0); gl = 0.7; gK = 0.0; gRel = -0.16; }
void glassDo(inout vec3 col, inout vec3 em) {
  if (gGm == 3) { float F3 = gGf + (1.0 - gGf) * pow(1.0 - clamp(-dot(gVd, gWn), 0.0, 1.0), 4.0); col *= 0.02; em *= vec3(1.0, 0.62, 0.30) * (0.012 + uNight * 0.22 * step(0.35, gGa.x)) + skyRef(reflect(gVd, gWn), 1.0) * F3; return; }
  bool shop = gGm == 2; float bi = gGa.x, fi = gGa.y, sd = gGa.z, h = shop ? gGa.x : fh1(vec2(bi + sd * 3.1, fi + sd)), h2 = shop ? gGa.x : fh1(vec2(fi * 1.7 + sd, bi + 5.0));
  vec3 inside = shop ? vec3(0.6) : vec3(0.55, 0.48, 0.4);
#if TQ > 0
  if (gDist < 110.0) inside = room(shop ? vec2(mod(gP.x, gPs.x), gP.y) : gP, gPs, h2, shop ? 1.0 : 0.0);
#endif
  // стёкла стоят чуть вразнобой, поэтому отражение в каждом окне своё
  float tower = step(0.3, gGf);
  vec3 n = normalize(gWn + (gTn * (h - 0.5) * (shop ? 0.02 : 0.05) + vec3(0.0, shop ? 0.0 : (h2 - 0.5) * 0.045, 0.0)) * (1.0 - 0.8 * tower));
  float F = gGf + (1.0 - gGf) * pow(1.0 - clamp(-dot(gVd, n), 0.0, 1.0), 4.0);
  // ночью в тёмном стекле видна улица: фонари и освещённые дома напротив, а не чёрная дыра
  vec3 ref = (skyRef(reflect(gVd, n), 1.0) + vec3(0.120, 0.084, 0.052) * uNight * (0.5 + h2)) * F * gGt;
  if (shop) {
    vec3 warm = mix(vec3(1.0, 0.80, 0.56), vec3(0.95, 0.96, 1.0), step(0.5, h));
    col *= 0.02; em *= inside * warm * (0.16 + uNight * 0.62) * (1.0 - F) + ref; return;
  }
  float lit = step(h, mix(0.03, 0.46, uNight));
  vec3 warm = mix(vec3(1.0, 0.70, 0.38), vec3(0.86, 0.92, 1.0), step(0.78, h2));
  if (fract(h2 * 9.0) < 0.05) warm = vec3(0.75, 0.45, 1.0);   // кто-то растит рассаду под фитолампой
  float glow = lit * (0.05 + uNight * 0.85) * (0.55 + 0.45 * h2);
  // шторы: у каждого окна свои, складки и тюль
  float cw = gPs.x * (0.16 + 0.24 * fract(h2 * 5.3)) , ex = min(gP.x, gPs.x - gP.x) - gPs.x * 0.18;
  float fold = 0.78 + 0.22 * sin(gP.x * 46.0 + sin(gP.x * 9.0) * 2.0);
  vec3 cc = mix(mix(vec3(0.80, 0.77, 0.71), vec3(0.62, 0.55, 0.45), fract(h * 17.0)), 0.5 + 0.4 * cos(6.283 * (vec3(0.02, 0.36, 0.64) + h * 3.0)), fract(h * 23.0) < 0.16 ? 0.5 : 0.06);
  float cur = tower < 0.5 && fract(h2 * 3.7) < 0.42 ? 1.0 - smoothstep(cw * 0.5 - 0.02, cw * 0.5 + 0.02, ex) : 0.0;
  float tul = tower > 0.5 ? 0.22 * step(0.72, fract(h2 * 11.0)) : fract(h2 * 11.0) < 0.40 ? 0.6 : 0.0;
  vec3 dayC = inside * 0.17 * (1.0 - uNight * 0.9);
  dayC = mix(dayC, vec3(0.62, 0.62, 0.6) * fold * 0.24, tul * (1.0 - uNight * 0.92));
  dayC = mix(dayC, cc * fold * 0.24, cur * (1.0 - uNight * 0.94));
  vec3 e = inside * warm * glow;
  e = mix(e, warm * vec3(0.95, 0.9, 0.82) * fold * glow * 0.8, tul);
  e = mix(e, cc * warm * fold * glow * 0.62, cur);
  col *= dayC * 0.55; em *= e * (1.0 - F * 0.6) + dayC * 0.45 * (1.0 - uNight) + ref;
}
// кондиционер под окном: ящик с решёткой вентилятора
bool acBox(inout vec3 c, vec2 q, float h) {
  if (q.x < 0.0 || q.x > 0.82 || q.y < -0.24 || q.y > 0.56) return false;
  if (q.y < 0.0) { c *= 0.62; return false; }
  c = vec3(0.80, 0.80, 0.77) * (0.86 + 0.14 * q.y / 0.56);
  float r = length(q - vec2(0.31, 0.28));
  if (r < 0.225) c = vec3(0.20) * (0.8 + 0.5 * step(0.5, fract(r / 0.05))); else if (q.x > 0.6 && fract(q.y / 0.055) < 0.4) c *= 0.72;
  if (min(min(q.x, 0.82 - q.x), min(q.y, 0.56 - q.y)) < 0.015) c *= 0.8;
  gRel = 0.3; gK = 0.0; return true;
}
#if (FK & 2) > 0
// дома, сделанные вручную: 10 неоклассика с пилястрами, 11 красный кирпич с белым декором, 12 модерн из светлого
// глазурованного кирпича с бордовыми поясами, 13 кирпичная хрущёвка с балконами, 14 кирпичная башня с лоджиями,
// 15 заколоченный дом, 16 новый дом в камне, 17 новый дом в клинкере, 18 барабан купола с фризом, 19 крупные блоки
void facadeX(inout vec3 col, inout vec3 em, inout float gl, float u, float vv, float Wd, float H, float fhO, int st, float sd0, vec3 wall, bool shopF) {
  float fwv = fwidth(vv);
  float s0 = floor(sd0 + 0.5), lvN = floor(s0 / 100.0), sd = s0 - lvN * 100.0; // посев плывёт при интерполяции — округляем
  vec3 white = vec3(0.93, 0.91, 0.86);
  float fh = fhO > 0.5 ? fhO : 3.2;
  if (st == 18) {
    float d = H - vv;
    vec3 c = wall;
    if (d < 0.5) c = mix(wall, white, 0.8) * (d > 0.38 ? 0.72 : (fract(u / 0.3) < 0.55 ? 1.0 : 0.84));
    else if (d < 1.9) {
      float f = vn1(vec2(u / 0.42, d / 0.42) + sd) * 0.6 + vn1(vec2(u / 0.16, d / 0.16) + sd * 2.0) * 0.4;
      c = mix(wall * 0.8, white, smoothstep(0.47, 0.6, f) * 0.9);
      if (d < 0.62 || d > 1.78) c = mix(wall, white, 0.6) * (d > 1.84 ? 0.8 : 1.0);
    } else {
      float k = fract(u / 2.3), pu = min(k, 1.0 - k) * 2.3, wy = d - 1.9;
      if (pu < 0.3) c = mix(wall, white, 0.45) * (pu > 0.25 ? 0.85 : 1.0);
      if (pu > 0.62 && wy > 0.55 && wy < 2.5) {
        glassW(col, em, gl, floor(u / 2.3), 7.0, sd, vv, H);
        if (pu < 0.7 || wy < 0.63 || wy > 2.42 || abs(k - 0.5) * 2.3 < 0.03) { col = white; em = vec3(0.0); gl = 0.0; gK = 0.0; gRel = -0.07; }
        return;
      }
    }
    col = c;
    return;
  }
  float bay = st == 10 ? 4.3 : st == 11 ? 3.1 : st == 12 ? 3.4 : st == 13 ? 2.9 : st == 14 ? 3.0 : st == 16 ? 3.4 : 3.1;
  float nb = max(1.0, floor(Wd / bay + 0.3)), bw = Wd / nb;
  float bi = floor(u / bw), fu = fract(u / bw);
  float fi = floor(vv / fh), fv = fract(vv / fh);
  float top = lvN > 0.5 ? lvN * fh : H - 0.7;
  bool edge = u < 0.35 || u > Wd - 0.35;
  bool winOK = vv < top && !edge && (lvN < 0.5 || fi < lvN);
  // витрины на первом этаже — там, где по карте магазин или кафе: гранитный цоколь, большие стёкла, полоса под вывеску
  gP = vec2(fu * bw, fv * fh); gPs = vec2(bw, fh);
  gLay = st == 10 ? L_PLASTER : st == 15 ? L_PEELING : st == 16 ? L_LIME : st == 19 ? L_PANEL : L_PLASTER; gK = st == 15 ? 0.9 : 1.0;
  if (shopF && vv < fh && !edge) {
    float yt = fh - 0.06, sw = fu * bw, se = (1.0 - fu) * bw;
    bool door = nb > 1.5 && mod(bi + sd, 4.0) < 0.5;
    vec3 fr = vec3(0.16, 0.17, 0.18);
    if (vv > yt - 0.68) { col = vv > yt - 0.1 ? mix(wall, white, 0.4) : fr * 1.3; gK = 0.3; gRel = 0.12; return; }
    if (!door && vv < 0.42) { col = vec3(0.37, 0.36, 0.35) * (0.92 + 0.08 * fh1(vec2(floor(u / 0.9), sd))); if (vv > 0.38) col *= 1.2; gLay = L_GRANITE; gK = 1.0; gRel = 0.05; return; }
    if (sw < 0.1 || se < 0.1 || abs(vv - (yt - 1.02)) < 0.035 || (door && (abs(fu - 0.5) * bw < 0.03 || vv < 0.06))) { col = fr; gK = 0.0; return; }
    float h = fh1(vec2(bi + sd, 31.0));
    glassShop(col, em, gl, h); return;
  }
  vec3 c = wall;
  float a0 = 0.3, a1 = 0.7, b0 = 0.26, b1 = 0.8, tr = 0.72, rev = 0.14;
  int arch = 0;                       // 1 — полукруглый верх, 2 — лучковый
  vec3 frameC = white;
  bool mullV = true, boarded = false;
  float hb = fh1(vec2(bi + sd, sd * 0.37));
  // кирпич один на все стили: чем кладка отличается, решаем до неё
  const vec3 maroon = vec3(0.42, 0.13, 0.12); vec3 bC = wall, bM = vec3(0.74, 0.7, 0.64); float bH = 0.077, bV = 0.3, yy = fv * fh;
  if (st == 12) { bH = 0.08; if ((yy > 0.84 * fh + 0.06 && yy < 0.84 * fh + 0.42) || (yy > 0.2 * fh - 0.32 && yy < 0.2 * fh - 0.06)) { bC = maroon; bM = maroon * 0.8; bV = 0.2; } else { bM = wall * 0.9; bV = 0.1; } }
  else if (st == 13) { bM = mix(wall, vec3(0.72), 0.5); bV = 0.2; } else if (st == 14) { bM = wall * 0.86; bV = 0.12; } else if (st == 15) { bC = vec3(0.55, 0.3, 0.24); bM = vec3(0.6); } else if (st == 17) { bH = 0.06; bM = vec3(0.3, 0.27, 0.25); bV = 0.4; }
  if ((st >= 11 && st <= 14) || st == 17 || (st == 15 && vn1(vec2(u, vv) * 0.9 + sd * 3.0) > 0.72)) c = brickC(bC, u, vv, sd, bH, 0.25, bM, bV, fwv);
  if (st == 10) {
    c = wall * (0.97 + 0.05 * vn1(vec2(u, vv) * 0.7 + sd));
    if (fi < 0.5) {
      float ry = fract(vv / 0.56), rx = fract(u / 1.5 + 0.5 * mod(floor(vv / 0.56), 2.0));
      if (ry < 0.09) c *= 0.74; else if (rx < 0.025) c *= 0.8; else if (ry > 0.86) c *= 1.05;
      a0 = 0.3; a1 = 0.7; b0 = 0.16; b1 = 0.76; arch = 1;
    } else {
      a0 = 0.31; a1 = 0.69; b0 = 0.24; b1 = 0.86;
      float pu = min(fu, 1.0 - fu) * bw;
      if (pu < 0.42) { c = mix(wall, white, 0.5); if (pu > 0.36) c *= 0.8; }
      if (pu < 0.56 && vv > top - 0.45 && vv < top) c = mix(wall, white, 0.7) * (vv < top - 0.36 ? 0.78 : 1.0);
    }
    float dvb = vv - fh;
    if (dvb > -0.06 && dvb < 0.32) c = mix(wall, white, 0.8) * (dvb > 0.22 ? 1.04 : 1.0);
    else if (dvb > -0.22 && dvb <= -0.06) c *= 0.74;
    if (vv >= top) {
      float e = vv - top;
      if (e < 0.4) c = mix(wall, white, 0.6) * (e < 0.08 ? 0.82 : 1.0);
      else if (e < 1.0) {
        c = wall * 1.02;
        float tg = fract(u / 1.25);
        if (tg < 0.3) { c = mix(wall, white, 0.5); if (fract(tg / 0.1) < 0.34) c *= 0.8; }
      } else if (e < 1.38) { c = mix(wall, white, 0.85) * (fract(u / 0.28) < 0.55 ? 1.0 : 0.78); if (e < 1.08) c *= 0.7; }
      else c = mix(wall, white, 0.3);
    }
    if (vv >= top) gRel = vv - top < 0.4 ? 0.1 : vv - top < 1.0 ? 0.0 : 0.4;
    c *= under(top + 1.0 - vv, 0.5) * under(fh - 0.06 - vv, 0.16);
    if (vv < 0.75) { gLay = L_GRANITE; gRel = 0.08; }
    if (vv < 0.75) c = vec3(0.45, 0.44, 0.43) * (0.9 + 0.1 * fh1(floor(vec2(u / 1.2, vv / 0.4)) + sd));
  } else if (st == 11) {
    a0 = 0.32; a1 = 0.68; b0 = 0.2; b1 = 0.8; arch = 2;
    if (fi > 0.5 && fv * fh < 0.2) c = white * (fv * fh < 0.05 ? 0.8 : 0.97);
    float pu = min(fu, 1.0 - fu) * bw;
    if (pu < 0.2 && mod(bi, 3.0) < 0.5 && vv < top) c *= 0.88;
    if (vv >= top) { float e = vv - top; c = e < 0.3 ? c * (fract(u / 0.36) < 0.5 ? 1.0 : 0.68) : white * 0.95; }
    if (fi > 0.5 && fv * fh < 0.2) { gLay = L_PLASTER; gRel = 0.06; }
    c *= under(fi * fh - vv + fh, 0.08) * under(top - vv, 0.3);
    if (vv < 0.7) { c = vec3(0.4, 0.39, 0.38); gLay = L_GRANITE; gRel = 0.06; }
  } else if (st == 12) {
    gl = 0.12;
    a0 = 0.18; a1 = 0.82; b0 = 0.2; b1 = 0.84; tr = 0.74;
    float y = fv * fh, pu = min(fu, 1.0 - fu) * bw;
    if (pu < 0.14 && fv > b0 && fv < b1) c = maroon * 1.1;
    if (vv >= top) { float e = vv - top; c = e < 0.4 ? maroon : white * (fract(u / 0.3) < 0.5 ? 1.0 : 0.85); }
    if (vv < 0.7) { c = vec3(0.45, 0.42, 0.4); gLay = L_GRANITE; gRel = 0.06; }
  } else if (st == 13 || st == 19) {
    if (st == 19) {
      float bu = fract(u / (bw * 0.5)), ju = min(bu, 1.0 - bu) * bw * 0.5;
      c = wall * (0.94 + 0.1 * fh1(vec2(floor(u / (bw * 0.5)), fi) + sd));
      if (fv * fh < 0.04 || ju < 0.025) c *= 0.72;
    }
    a0 = 0.27; a1 = 0.73; b0 = 0.3; b1 = 0.78; tr = 0.76;
    frameC = hb < 0.62 ? vec3(0.92, 0.92, 0.9) : vec3(0.36, 0.25, 0.18);
    bool balBay = fh1(vec2(bi, sd * 1.7)) < 0.3 && fi > 0.5 && winOK;
    if (balBay) {
      bool glz = fh1(vec2(bi + 3.0, fi + sd)) < 0.45;
      if (fu > 0.07 && fu < 0.93 && fv < 0.36) {
        if (glz) c = vec3(0.86, 0.85, 0.82) * (0.95 + 0.1 * fh1(vec2(floor(u / 0.6), fi)));
        else c = fract(u / 0.12) < 0.3 ? vec3(0.2, 0.21, 0.22) : wall * 0.42;
        if (fv < 0.035) c = vec3(0.62, 0.61, 0.58);
        gLay = L_SHUTTER; gK = 0.35; gRel = 0.6; col = c; return;
      }
      if (glz && fu > 0.07 && fu < 0.93 && fv < 0.95) {
        glassW(col, em, gl, bi, fi, sd, vv, H);
        float gx = fract((fu - 0.07) * bw / 0.62);
        if (gx < 0.06 || fv > 0.92 || abs(fv - 0.7) * fh < 0.03) { col = vec3(0.92, 0.92, 0.9); em = vec3(0.0); gl = 0.0; gK = 0.0; gRel = -0.07; }
        return;
      }
      if (fu > 0.18 && fu < 0.46 && fv > 0.02 && fv < 0.78) { a0 = 0.18; a1 = 0.46; b0 = 0.02; mullV = false; }
      else { a0 = 0.52; a1 = 0.78; }
      if (fv > 0.93) c *= 0.75;
      c *= under((1.0 - fv) * fh, 0.9);
    }
    float dxm = max(a0 - fu, fu - a1) * bw, dyt = (fv - b1) * fh, dyb = (b0 - fv) * fh;
    if (winOK && dxm < 0.1 && dyt > 0.0 && dyt < 0.16) c = st == 13 ? vec3(0.66, 0.65, 0.62) : c * 0.9;
    if (winOK && dxm < 0.06 && dyb > 0.0 && dyb < 0.05) c = vec3(0.55, 0.56, 0.58);
    if (winOK && fi > 0.5 && !balBay && fh1(vec2(bi + 11.0, fi * 3.0 + sd)) < 0.07 && acBox(c, vec2(fu * bw - a1 * bw + 0.3, fv * fh - b0 * fh + 0.72), hb)) { col = c; return; }
    if (vv >= top) c = (st == 13 ? c * (fract(u / 0.25) < 0.5 ? 0.9 : 0.75) : wall * 0.9);
    if (vv < 0.6) { c = vec3(0.5, 0.49, 0.47); gLay = L_CONCRETE; gRel = 0.05; }
  } else if (st == 14) {
    a0 = 0.3; a1 = 0.7; b0 = 0.3; b1 = 0.78; tr = 0.76;
    frameC = hb < 0.6 ? vec3(0.92, 0.92, 0.9) : vec3(0.36, 0.25, 0.18);
    if (Wd > 12.0 && fi > 0.5 && vv < top) {
      float L1 = Wd * 0.28, L2 = Wd * 0.72, lw = 1.9;
      float dl = min(abs(u - L1), abs(u - L2)), lc = abs(u - L1) < abs(u - L2) ? L1 : L2;
      if (dl < lw) {
        float y = fv * fh;
        bool glz = fh1(vec2(floor(lc), fi + sd)) < 0.55;
        if (y > fh - 0.2) c = vec3(0.7, 0.69, 0.66);
        else if (y < 1.0) c = glz ? vec3(0.88, 0.87, 0.84) : vec3(0.8, 0.79, 0.76) * (fract(u / 0.5) < 0.06 ? 0.85 : 1.0);
        else if (glz) {
          glassW(col, em, gl, floor(u / 0.7), fi, sd, vv, H);
          if (fract(u / 0.7) < 0.07 || y < 1.05) { col = vec3(0.92, 0.92, 0.9); em = vec3(0.0); gl = 0.0; gK = 0.0; gRel = -0.07; }
          return;
        } else {
          c = wall * 0.4;
          if (abs(u - lc) < 1.1 && y > 1.15 && y < fh - 0.45) { glassW(col, em, gl, bi, fi, sd, vv, H); col *= 0.6; em *= 0.8; return; }
        }
        if (dl > lw - 0.1) c *= 0.7;
        col = c; return;
      }
    }
    if (vv >= top) c = wall * (fract(u / 1.4) < 0.15 && vv < top + 0.6 ? 0.5 : 0.95);
    if (vv < 0.6) { c = vec3(0.5, 0.49, 0.47); gLay = L_CONCRETE; gRel = 0.05; }
  } else if (st == 15) {
    float n = vn1(vec2(u, vv) * 0.35 + sd);
    if (gLay != L_BRICK && gLay != L_BRICKOLD) c = wall * (0.82 + 0.25 * n);
    c *= 1.0 - 0.2 * smoothstep(0.45, 1.0, vn1(vec2(u * 2.2, vv * 0.22) + sd));
    a0 = 0.3; a1 = 0.7; b0 = 0.24; b1 = 0.8; boarded = true;
    if (vv >= top) c = wall * (vv < top + 0.25 ? 0.72 : 0.92);
    if (vv < 0.6) { c = vec3(0.4, 0.39, 0.37); gLay = L_RUBBLE; gRel = 0.05; }
  } else if (st == 16 || st == 17) {
    if (st == 16) {
      float row = floor(vv / 0.6), py = fract(vv / 0.6), px = fract(u / 1.2 + 0.5 * mod(row, 2.0));
      c = wall * (0.94 + 0.1 * fh1(vec2(floor(u / 1.2 + 0.5 * mod(row, 2.0)), row) + sd));
      float fade = 1.0 - smoothstep(0.08, 0.3, fwv / 0.6);
      if (py < 0.03 || px < 0.012) c = mix(c, c * 0.72, fade);
      a0 = 0.12; a1 = 0.88; b0 = 0.06; b1 = 0.88;
    } else {
      bool wide = hb < 0.5;
      a0 = wide ? 0.12 : 0.3; a1 = 1.0 - a0; b0 = 0.08; b1 = 0.86;
    }
    frameC = vec3(0.17, 0.15, 0.13); rev = 0.26; tr = 2.0;
    if (fi < 0.5) { a0 = 0.05; a1 = 0.95; b0 = 0.04; b1 = 0.92; }
    if (vv >= top) c = wall * (vv < top + 0.12 ? 0.7 : 1.05);
  }
  bool inW = winOK && fu > a0 && fu < a1 && fv > b0 && fv < b1;
  if (inW && arch == 1) {
    float R = (a1 - a0) * bw * 0.5, cy = b1 * fh - R, dx = (fu - 0.5) * bw, dy = fv * fh - cy;
    if (dy > 0.0 && dx * dx + dy * dy > R * R) inW = false;
  } else if (inW && arch == 2) {
    float k = (fu - 0.5) / (0.5 - a0);
    if (fv * fh > b1 * fh - 0.2 * k * k) inW = false;
  }
  if (inW) {
    float fx = min(fu - a0, a1 - fu) * bw, fy = min(fv - b0, b1 - fv) * fh;
    if (boarded) {
      col = vec3(0.6, 0.48, 0.33) * (0.88 + 0.16 * fh1(vec2(floor(u / 0.62), floor(vv / 1.22)) + sd));
      if (fract(u / 0.62) < 0.04 || fract(vv / 1.22) < 0.03) col *= 0.7;
      if (fx < 0.05 || fy < 0.05) col = wall * 0.5;
      gLay = L_PLANK; gK = 0.8; gRel = -0.05; return;
    }
    glassW(col, em, gl, bi, fi, sd, vv, H);
    bool frame = fx < 0.06 || fy < 0.06;
    bool mull = (mullV && abs(fu - 0.5) * bw < 0.03) || (tr < 1.5 && abs(fv - (b0 + (b1 - b0) * tr)) * fh < 0.03);
    if (st == 12) { float t3 = fract((fu - a0) / (a1 - a0) * 3.0); if (min(t3, 1.0 - t3) * (a1 - a0) * bw / 3.0 < 0.03) mull = true; }
    if (frame || mull) { col = frameC; em = vec3(0.0); gl = 0.0; gK = 0.0; gRel = -0.07; }
    float rs = recess((fu - a0) * bw, (a1 - a0) * bw, (fv - b0) * fh, (b1 - b0) * fh, rev);
    col *= rs; em *= mix(1.0, 0.75 + 0.25 * rs, 1.0 - uNight);
    return;
  }
  // обрамление окон
  if (winOK) {
    float dxm = max(a0 - fu, fu - a1) * bw, dyt = (fv - b1) * fh, dyb = (b0 - fv) * fh;
    if (dxm < 0.12) c *= under(dyb - 0.08, st == 10 ? 0.06 : 0.12);
    if (st == 10) {
      if (fi > 0.5) {
        if (dxm < 0.32 && dyt > -0.02 && dyt < 0.42) gRel = 0.12; else if (dxm < 0.15 && dyb < 0.0) gRel = 0.05;
        if (dxm < 0.15 && fv > b0 - 0.02 && dyt < 0.15) c = mix(wall, white, 0.8) * (dxm > 0.1 ? 0.85 : 1.0);
        if (fi < 1.5 && dxm < 0.32 && dyt > 0.15 && dyt < 0.42) c = mix(wall, white, 0.85) * (dyt < 0.22 ? 0.74 : 1.0);
        if (fi < 1.5 && dxm < 0.0 && dyb > 0.0 && dyb < 0.95) {
          float bal = fract((fu - a0) * bw / 0.24);
          c = mix(wall, white, 0.75);
          if (dyb > 0.12 && dyb < 0.82 && (bal < 0.3 || bal > 0.7)) c *= 0.55;
        }
      } else {
        float R = (a1 - a0) * bw * 0.5, cy = b1 * fh - R;
        float dd = length(vec2((fu - 0.5) * bw, fv * fh - cy));
        if (fv * fh > cy && dd > R && dd < R + 0.22) c = mix(wall, white, 0.4) * 0.92;
        if (abs(fu - 0.5) * bw < 0.18 && fv * fh > cy + R - 0.05 && fv * fh < cy + R + 0.4) c = mix(wall, white, 0.85);
      }
    } else if (st == 11) {
      if (dxm < 0.12 && fv > b0 && fv < b1) c = mix(c, white, 0.85);
      if (dxm < 0.12 && dyt > -0.22 && dyt < 0.3) c = mix(c, white, 0.85) * (fract((fu - 0.5) * bw / 0.16) < 0.12 ? 0.8 : 1.0);
      if (dxm < 0.18 && dyb > 0.0 && dyb < 0.09) c = white * 0.9;
    } else if (st == 12) {
      if (dxm < 0.18 && dyb > 0.0 && dyb < 0.08) c = white * 0.92;
    } else if (st == 15) {
      if (dxm < 0.12 && fv > b0 - 0.03 && dyt < 0.12) c = wall * 1.08 * (0.85 + 0.2 * vn1(vec2(u, vv) * 3.0));
    } else if (st == 16 || st == 17) {
      if (dxm < 0.0 && dyb > 0.0 && dyb < 0.06) c = vec3(0.3, 0.29, 0.28);
    }
  }
  if (edge && st >= 13 && st != 15) c *= 0.94;
  col = c;
}
#endif
#if (FK & 12) > 0
// арочный проём: q в метрах от середины низа, hw — полуширина, ht — высота до начала арки. Меньше нуля — внутри
float archD(vec2 q, float hw, float ht) { return q.y > ht ? length(vec2(q.x, q.y - ht)) - hw : max(abs(q.x) - hw, -q.y); }
#endif
#if (FK & 8) > 0
// то, что нельзя рисовать обычным домом: 20 и 27 глухая стена (27 подсвечена ночью), 21 стройка, 28 дом на реставрации, 22 кирпич Кремля, 23 церковь,
// 24 храм Василия Блаженного, 25 Исторический музей, 26 ГУМ. alt: у Кремля это стена, у церкви барабан купола
// фигуры скульптурного фриза: у каждой свой наклон, складки одежды, голова и рука
float frz(vec2 p, float H, float sd) {
  float c = H * 0.44, id = floor(p.x / c), best = 0.0;
  for (int k = -1; k <= 1; k++) {
    float i = id + float(k), r = fh1(vec2(i, sd)), r2 = fh1(vec2(i, sd + 7.0)), y = p.y / H, x = p.x - (i + 0.5 + (r - 0.5) * 0.34) * c - (r2 - 0.5) * c * 0.9 * (y - 0.25), w = mix(0.36, 0.19, smoothstep(0.0, 0.60, y)) * c;
    float h = smoothstep(0.0, 0.16 * c, w - abs(x)) * step(y, 0.80) * (y < 0.56 ? 0.80 + 0.20 * sin(x * 52.0 / H + r * 6.0) : 1.0); h = max(h, smoothstep(0.095, 0.05, length(vec2(x / H, y - 0.87)))); float s = r > 0.5 ? 1.0 : -1.0, t = clamp(x * s / (c * 0.62), 0.0, 1.0), ay = mix(0.70, mix(0.44, 0.94, r2), t); h = max(h, 0.8 * smoothstep(0.055, 0.02, abs(y - ay)) * step(0.0, x * s) * step(x * s, c * 0.62)); best = max(best, h * (0.78 + 0.22 * r2));
  }
  return best;
}
float scrl(vec2 p, float H) { float i = floor(p.x / H), s = mod(i, 2.0) * 2.0 - 1.0; vec2 c = vec2(p.x - (i + 0.5) * H, (p.y - H * 0.5) * s) / H; float r = length(c), a = atan(c.y, c.x) / 6.2832; return max(smoothstep(0.17, 0.07, abs(fract(a - r * 2.4) - 0.5)) * step(r, 0.45), smoothstep(0.05, 0.02, abs(abs(c.y) - 0.47))); }
// известные дома собраны из настоящих деталей (facadekit.js), здесь только поверхность: камень, стёкла, двери, решётки, позолота, рельефы
void facadeK(inout vec3 col, inout vec3 em, inout float gl, vec2 p, vec2 sz, float sd, int m, int mt, float ex, vec3 n) {
  gLay = mt > 0 ? mt - 1 : L_PLASTER; gK = 1.0; gDirt = 0.35; int e = int(ex + 0.5);
  if (m == 0) {
    if (e > 0 && abs(n.y) < 0.5) { // швы камня: 1 — полосы, 2 — крупные блоки, 3 — плиты облицовки
      float hh = e == 1 ? 0.46 : e == 2 ? 0.62 : 0.9, wl = e == 3 ? 1.5 : hh * 2.3, row = floor(p.y / hh), bx = p.x / wl + (e == 3 ? 0.0 : 0.5 * mod(row, 2.0)), wy = fract(p.y / hh) * hh, wx = fract(bx) * wl, sw = e == 3 ? 0.012 : 0.05;
      col *= 0.95 + 0.10 * fh1(vec2(floor(bx), row)); if (wy < sw || (e > 1 && wx < sw)) { col *= e == 3 ? 0.72 : 0.62; gRel = -0.05; }
    }
    return;
  }
  if (m == 5) { vec3 r = skyRef(reflect(gVd, n), 1.0), g = vec3(1.0, 0.66, 0.20); r = mix(vec3(dot(r, vec3(0.35, 0.45, 0.20))), r, 0.25); col = g * 0.55; em += g * (r * 0.55 + 0.12 * uNight); gK = 0.12; return; }
  if (m == 8) { // решётка: прутья, завитки, перила
    float y = p.y, h = max(sz.y, 0.5), k = 0.13; vec2 c = vec2((fract(p.x / 0.52) - 0.5) * 0.52, y - h * 0.5); float fw = fwidth(p.x) * 0.7, bar = abs(fract(p.x / k) - 0.5) * k, r = length(c), a = min(abs(r - 0.18), abs(r - 0.07));
    bool on = y > h - 0.05 || y < 0.05 || abs(y - h * 0.86) < 0.014 || abs(y - h * 0.13) < 0.014 || (e == 0 ? bar < 0.012 + fw * 0.25 : (a < 0.013 + fw * 0.3 || (abs(abs(c.x) - 0.26) < 0.013) || (r > 0.18 && abs(abs(c.x) - abs(c.y)) < 0.010 + fw * 0.3)));
    if (!on) discard; gK = 0.0; gDirt = 0.0; return;
  }
  if (m == 9) { // рельеф: 0 — фигуры, 1 — майолика, 2 — завитки
    if (e == 1) { vec2 q = p / 0.085, id = floor(q), g = abs(fract(q) - 0.5); float a = texture2D(tNoise, p * vec2(0.10, 0.16) + sd * 0.13).r, b = texture2D(tNoise, p * 0.27 + sd * 0.31).g; vec3 c = mix(vec3(0.045, 0.17, 0.26), vec3(0.09, 0.32, 0.27), smoothstep(0.36, 0.60, a)); c = mix(c, vec3(0.60, 0.42, 0.12), smoothstep(0.56, 0.68, b)); c = mix(c, vec3(0.74, 0.70, 0.56), smoothstep(0.60, 0.72, a * 0.55 + b * 0.55)); col = c * (0.84 + 0.32 * fh1(id)) * (max(g.x, g.y) > 0.45 ? 0.78 : 1.0); float d = min(min(p.x, sz.x - p.x), min(p.y, sz.y - p.y)); if (d < 0.10) col = vec3(0.50, 0.36, 0.12); gK = 0.12; gDirt = 0.12; return; }
    float k = 0.022 * max(sz.y, 0.6), h0 = e == 2 ? scrl(p, sz.y) : frz(p, sz.y, sd), h1 = e == 2 ? scrl(p + vec2(-k, k), sz.y) : frz(p + vec2(-k, k), sz.y, sd), px = fwidth(p.x) / max(sz.y, 0.1), f = 1.0 - smoothstep(0.03, 0.12, px); col *= 1.0 + f * (0.10 * (h0 - 0.4) + 0.42 * (h0 - h1) - 0.16 * (1.0 - h0)); gRel = 0.08 * h0; return;
  }
  vec2 hs = sz * 0.5; float x = p.x - hs.x, y = p.y;
  if (m == 7) { // двустворчатая дверь с филёнками
    float hx = abs(x), w1 = hs.x, qx = hx / w1, py = fract(y / (sz.y / 3.0)), px = qx; bool fr = hx > w1 - 0.09 || hx < 0.02 || y > sz.y - 0.1, pn = px > 0.2 && px < 0.8 && py > 0.14 && py < 0.86; if (fr) col *= 0.62; else if (pn) { bool ed = px < 0.26 || px > 0.74 || py < 0.19 || py > 0.81; col *= ed ? 0.66 : 1.06; } if (hx > 0.06 && hx < 0.10 && y > 0.95 && y < 1.35) { col = vec3(0.80, 0.58, 0.22); } gLay = L_PLANK; gK = 0.3; gDirt = 0.1; return;
  }
  vec3 frC = e == 0 ? vec3(0.86, 0.85, 0.81) : e == 1 ? vec3(0.055, 0.05, 0.05) : e == 2 ? vec3(0.24, 0.13, 0.07) : e == 3 ? vec3(0.10, 0.13, 0.11) : vec3(0.42, 0.40, 0.36);
  gP = p; gPs = sz; float cellY = sz.y; if (sz.y > 5.2) { cellY = sz.y / max(1.0, floor(sz.y / 3.8)); gPs.y = cellY; gP.y = mod(y, cellY); }
  float d = min(hs.x - abs(x), min(y, sz.y - y)), arc = 0.0; if (m == 4) { arc = -archD(vec2(x, y), hs.x, sz.y - hs.x); d = min(arc, y); }
  bool fr = d < (m == 2 ? 0.05 : 0.075);
  if (m == 2) { gPs.x = min(sz.x, 4.0); if (sz.x > 2.4) { float q = sz.x / floor(sz.x / 1.7 + 0.5); fr = fr || abs(fract(p.x / q + 0.5) - 0.5) * q < 0.028; } if (sz.y > 3.4) fr = fr || abs(y - 2.7) < 0.035; if (!fr) glassShop(col, em, gl, fh1(vec2(sd, 31.0))); }
  else if (m == 6) { float q = sz.x / max(1.0, floor(sz.x / 1.3 + 0.5)), h2 = 3.6; fr = fr || abs(fract(p.x / q + 0.5) - 0.5) * q < 0.03 || abs(fract(y / h2 + 0.5) - 0.5) * h2 < 0.05; gP = vec2(mod(p.x, q * 3.0), mod(y, h2)); gPs = vec2(q * 3.0, h2); if (!fr) glassX(col, em, gl, floor(p.x / (q * 3.0)) + sd, floor(y / h2), sd, 0.24, vec3(0.92, 0.97, 1.0)); }
  else {
    float nx = m == 3 ? max(1.0, floor(sz.x / 0.55 + 0.5)) : sz.x < 0.95 ? 1.0 : sz.x < 2.1 ? 2.0 : floor(sz.x / 0.85 + 0.5), qx = sz.x / nx, tr = m == 4 ? sz.y - hs.x : sz.y * 0.68, th = m == 3 ? 0.022 : 0.036;
    fr = fr || abs(fract(p.x / qx + 0.5) - 0.5) * qx < th * (m == 4 && y > tr ? 0.0 : 1.0); if (m == 3) { float qy = sz.y / max(1.0, floor(sz.y / 0.62 + 0.5)); fr = fr || abs(fract(y / qy + 0.5) - 0.5) * qy < th; } else fr = fr || (sz.y > 1.25 && abs(y - tr) < 0.042) || (sz.y > 4.6 && abs(fract(y / cellY + 0.5) - 0.5) * cellY < 0.05);
    if (m == 4 && y > tr) { vec2 q = vec2(x, y - tr); float a = atan(q.y, q.x), r = length(q); fr = fr || (r > hs.x * 0.36 && abs(sin(a * 4.0)) * r * 0.25 < 0.02) || abs(r - hs.x * 0.36) < 0.024; }
    if (!fr) glassX(col, em, gl, sd, floor(y / cellY), 3.0, 0.14, vec3(0.95, 0.98, 1.0));
  }
  if (fr) { col = frC; gK = 0.0; gDirt = 0.1; gRel = -0.06; }
}
#endif
#if (FK & 4) > 0
void facadeL(inout vec3 col, inout vec3 em, inout float gl, float u, float v, float Wd, float H, float base, float fh, int st, float sd, bool alt, int mt) {
  vec3 wall = col, white = vec3(0.90, 0.88, 0.83), c = wall;
  gLay = mt > 0 ? mt - 1 : L_PLASTER; gK = 1.0; gDirt = 0.5;
  float d = H - v;
  if (st == 28) { // дом на реставрации: леса закрыты полотном с отпечатанным фасадом или светлой сеткой, внизу забор с лампочками
    float rl = fh > 0.5 ? clamp(fh, 3.0, 4.6) : 3.5, fold = vn1(vec2(u * 0.55 + sd, v * 0.16)) * 0.6 + vn1(vec2(u * 2.1, v * 0.35 + sd)) * 0.4; gK = 0.12; gDirt = 0.15; gRel = 0.0;
    if (base < 0.1) { float bl = length(vec2((fract(u / 3.0) - 0.5) * 3.0, v - 2.86)); em += vec3(1.0, 0.70, 0.38) * (smoothstep(0.08, 0.05, bl) * 2.2 + 0.16 * exp(-bl * 1.7)) * uNight; }
    if (base < 0.1 && v < 2.7) {
      float p = fract(u / 2.4), m = mod(floor(u / 2.4) + sd, 6.0); c = (m < 0.5 ? vec3(0.03, 0.09, 0.20) : vec3(0.44, 0.46, 0.48)) * (0.86 + 0.14 * vn1(vec2(u, v) * 1.7)) * (0.90 + 0.10 * step(0.5, fract(u / 0.2)));
      if (p < 0.014 || p > 0.986) c *= 0.4; if (v > 2.55) c = vec3(0.12, 0.12, 0.13); col = c; return;
    }
    float body = max(1.0, H - 0.8), nt = max(1.0, floor(body / rl + 0.4)), th = body / nt, ti = min(nt - 1.0, floor(v / th)), y = v - ti * th, nb = max(1.0, floor(Wd / 2.7 + 0.4)), bw = Wd / nb, x = (fract(u / bw) - 0.5) * bw;
    float hw = min(0.58, bw * 0.28), y0 = 0.85, y1 = th - 0.65, e = y1 > y0 + 0.5 && bw > 1.6 ? max(abs(x) - hw, max(y0 - y, y - y1)) : 9.0;
    if (fract(sd * 0.3819 + 0.2) > 0.62) { // сетка: сквозь неё видны стойки лесов и проёмы
      c = mix(vec3(0.47, 0.50, 0.51), vec3(0.60, 0.62, 0.61), fold); if (e < 0.0) c *= 0.70; if (abs(fract(u / 2.5) - 0.5) > 0.486) c *= 0.74; if (abs(fract(v / 2.0) - 0.5) > 0.474) c *= 0.78;
    } else {
      vec3 wh = vec3(0.78, 0.77, 0.74); c = mix(wall, vec3(dot(wall, vec3(0.333))), 0.15); if (ti < 0.5) c *= fract(y / 0.42) < 0.07 ? 0.72 : 0.94;
      if (e < 0.0) { c = mix(vec3(0.045, 0.055, 0.07), vec3(0.17, 0.20, 0.24), clamp((y - y0) / (y1 - y0), 0.0, 1.0) * 0.75 + 0.25 * vn1(vec2(u, v) * 1.5)); if (abs(x) < 0.035 || e > -0.06 || abs(y - mix(y0, y1, 0.66)) < 0.035) c = wh * 0.85; }
      else if (e < 0.15 || (ti > 0.5 && ti < 1.5 && y > y1 && y < y1 + 0.15 + (hw + 0.25 - abs(x)) * 0.5) || (y < y0 && y > y0 - 0.16 && abs(x) < hw + 0.24)) c = wh;
      if (d < 0.75) c = d < 0.12 || (d > 0.32 && d < 0.42) ? wh * 0.66 : wh; else if (ti > 0.5 && y < 0.18) c = wh * (y < 0.05 ? 0.66 : 1.0);
      c = mix(c, vec3(0.60, 0.61, 0.62), 0.10);
    }
    if (abs(fract(u / 4.0 + 0.5) - 0.5) * 4.0 < 0.018 || abs(fract(v / 6.0 + 0.5) - 0.5) * 6.0 < 0.018) c *= 0.72; // швы полотна
    col = c * (0.84 + 0.28 * fold); return;
  }
  if (st == 21) {
    fh = fh > 0.5 ? fh : 3.3;
    float fl = floor(v / fh), f = v - fl * fh, nb = max(1.0, floor(Wd / 6.0 + 0.3)), bw = Wd / nb, x = abs(fract(u / bw + 0.5) - 0.5) * bw, k = fh1(vec2(floor(u / (bw * 2.0)) + sd, floor(fl * 0.5)));
    gLay = L_CONCRETE; c = vec3(0.50, 0.49, 0.47);
    if (k < 0.40) { // сетка на лесах
      c = mix(vec3(0.07, 0.24, 0.13), vec3(0.13, 0.38, 0.21), vn1(vec2(u * 0.8, v * 0.3) + sd)) * (0.85 + 0.15 * sin(u * 5.0 + sin(v * 1.3) * 1.5)); gK = 0.12; gRel = 0.25;
      if (abs(fract(u / 2.5) - 0.5) > 0.486 || abs(fract(v / 2.0) - 0.5) > 0.486) c *= 0.55;
    } else if (f > 0.3 && x > 0.25 && d > 0.4) {
      if (k > 0.72 && f < fh - 0.5) { c = vec3(0.60, 0.58, 0.54) * (0.9 + 0.14 * fh1(vec2(floor(u / 0.6 + 0.5 * mod(floor(f / 0.3), 2.0)), floor(v / 0.3)))); gRel = -0.1; } // кладка из блоков
      else { c = vec3(0.03) + 0.05 * f / fh; gK = 0.0; gDirt = 0.0; gRel = -0.6; }
    }
    col = c; return;
  }
  // ярусы и пролёты, окно посередине ячейки
  float foot = base < 0.1 ? 0.9 : 0.12, head = st == 26 ? 1.3 : st == 23 ? 1.0 : 0.9;
  float bay = st == 22 ? 6.5 : st == 23 ? (alt ? 1.7 : 4.4) : st == 24 ? 3.4 : st == 25 ? 3.2 : 4.6, tall = st == 22 ? 9.0 : st == 23 ? (alt ? 90.0 : 6.6) : st == 24 ? 90.0 : st == 25 ? 5.4 : 6.4;
  float nb = max(1.0, floor(Wd / bay + 0.4)), bw = Wd / nb, bi = floor(u / bw), x = (fract(u / bw) - 0.5) * bw, hb = bw * 0.5 - abs(x);
  float body = max(0.5, H - foot - head), nt = max(1.0, floor(body / tall + 0.45)), th = body / nt, y = v - foot, ti = clamp(floor(y / th), 0.0, nt - 1.0); y -= ti * th;
  float hw = st == 22 ? 0.34 : st == 23 ? (alt ? min(0.32, bw * 0.2) : clamp(bw * 0.13, 0.4, 0.72)) : st == 24 ? 0.24 : st == 25 ? 0.62 : ti < 0.5 && base < 0.1 ? bw * 0.35 : bw * 0.2;
  float sill = st == 22 ? th * 0.42 : st == 23 ? th * (alt ? 0.16 : 0.27) : st == 24 ? th * 0.16 : st == 25 ? 0.95 : ti < 0.5 && base < 0.1 ? 0.0 : 1.2;
  float sp = st == 22 ? min(1.5, th * 0.3) : st == 23 ? th * (alt ? 0.54 : 0.40) : st == 24 ? th * 0.2 : max(0.3, th - sill - hw - 1.0);
  bool win = !(st == 22 && alt) && bw > hw * 2.0 + 0.5 && sp > 0.3 && th > sill + sp + hw + 0.2 && Wd > 1.3;
  float e = win ? archD(vec2(x, y - sill), hw, sp) : 9.0; vec3 trim = st == 25 ? wall * 1.32 : st == 26 ? wall * 1.10 : dot(wall, vec3(0.333)) > 0.62 ? wall * 1.05 : white;
  bool inBody = v > foot && d > head;
  if (inBody && e < 0.0) {
    float h = fh1(vec2(bi + sd, ti * 7.0 + 3.0)), my = y - sill;
    if (st == 26) { gP = vec2(x + bw * 0.5, y); gPs = vec2(bw, th); if (ti < 0.5) glassShop(col, em, gl, h); else glassX(col, em, gl, bi, ti, sd, 0.14, vec3(0.95, 0.98, 1.0)); } else glassDim(col, em, gl, h);
    bool fr = e > -0.06 || abs(x) < 0.03 || (st != 22 && abs(my - sp) < 0.035) || (st == 23 && fract(my / 0.55) < 0.07);
    if (fr) { col = st == 26 ? vec3(0.22, 0.17, 0.13) : vec3(0.12, 0.11, 0.10); em = vec3(0.0); gl = 0.0; gRel = -0.12; gK = 0.0; }
    float rs = recess(x + hw, hw * 2.0, my, sp + hw, 0.25); col *= rs; em *= mix(1.0, 0.75 + 0.25 * rs, 1.0 - uNight);
  } else {
    if (st == 22) {
      if (inBody && e < 0.2 && !alt) { c = white; gLay = L_PLASTER; gRel = 0.08; }
      if (d < head) { // машикули: ряд кирпичных арочек, над ними пояс
        float ax = (fract(u / 0.95) - 0.5) * 0.95; c = wall * 1.04; gRel = 0.22;
        if (!alt && archD(vec2(ax, head - d), 0.33, 0.12) < 0.0) { c = wall * 0.62; gRel = 0.0; }
        if (d < 0.16) { c = alt ? wall * 1.05 : white; gLay = alt ? L_BRICK : L_PLASTER; }
      } else c *= under(d - head, 0.22);
      if (base < 0.1 && v < foot) { c = vec3(0.70, 0.67, 0.61); gLay = L_LIME; gRel = 0.1; }
    } else if (st == 24) {
      float ln = y - th * 0.94 + abs(x) * (th * 0.52) / max(0.3, bw * 0.5 - 0.3), sl = 1.0 / sqrt(1.0 + pow((th * 0.52) / max(0.3, bw * 0.5 - 0.3), 2.0));
      if (inBody && th > 2.6 && Wd > 1.6) { if (hb < 0.2 || abs(ln * sl) < 0.07 || abs(ln * sl + 0.3) < 0.05) { c = white; gLay = L_PLASTER; gRel = 0.08; } else if (e < 0.13) { c = white; gLay = L_PLASTER; gRel = 0.06; } }
      if (d < head) { float k = fract(u / 0.34); c = d < 0.16 || d > 0.74 ? white : k < 0.5 ? wall * 1.05 : white * 0.96; gRel = d < 0.16 ? 0.24 : k < 0.5 ? 0.05 : 0.14; gLay = L_PLASTER; } else c *= under(d - head, 0.16);
    } else {
      float pw = st == 23 ? (alt ? 0.12 : 0.26) : st == 25 ? 0.24 : 0.36; bool pil = hb < pw && inBody && (bw > pw * 5.0);
      if (pil) { c = st == 25 ? wall * (fract(y / 1.1) < 0.12 ? 1.35 : 1.1) : trim; gRel = 0.12; if (st != 25) gLay = mt == L_BRICK + 1 ? L_PLASTER : gLay; } else if (inBody) c *= mix(0.82, 1.0, smoothstep(0.0, 0.16, hb - pw));
      if (inBody && win) {
        float tw = st == 23 ? (alt ? 0.09 : 0.2) : st == 25 ? 0.18 : 0.24;
        if (e < tw || (!alt && y > sill + sp && e > tw + 0.13 && e < tw + 0.24)) { c = trim; gRel = 0.1; if (st == 23) gLay = L_PLASTER; }
        if (!alt && abs(x) < hw + 0.34 && y < sill && y > sill - 0.16) { c = trim; gRel = 0.14; } else if (!alt && abs(x) < hw + 0.34 && y < sill - 0.16) c *= under(sill - 0.16 - y, 0.14);
      }
      if (inBody && st != 23 && nt > 1.5) { // пояс между этажами
        if (y < 0.55) { float k = fract(u / 0.62); c = y < 0.1 || y > 0.45 ? trim : st == 25 && k > 0.2 && k < 0.8 ? wall * 0.62 : wall * 1.02; gRel = y < 0.1 || y > 0.45 ? 0.16 : 0.04; }
        c *= under(th - y, 0.16);
      }
      if (d < head) { // карниз и поясок из маленьких арок
        float ax = (fract(u / 0.62) - 0.5) * 0.62, bot = head - d; c = trim; gRel = 0.2; if (st == 23) gLay = L_PLASTER;
        if (d < 0.18) gRel = 0.32; else if (archD(vec2(ax, bot), 0.2, max(0.02, head - 0.68)) < 0.0) { c = wall * 0.86; gRel = 0.04; } else if (d < 0.3) c *= 0.82;
      } else c *= under(d - head, 0.2);
      if (base < 0.1 && v < foot) { c = st == 25 ? wall * 0.72 : mix(wall, vec3(0.5, 0.48, 0.45), 0.7); gRel = 0.1; if (v > foot - 0.1) c *= 1.15; }
    }
    col = c;
  }
  // гирлянды ГУМа: лампочки вдоль карнизов и арок. Издали сливаются в ровную линию
  if (st == 26 && uNight > 0.02) {
    float px = fwidth(u) + 1e-4, ar = y > sill + sp ? atan(x, y - sill - sp) * (hw + 0.12) : y - sill, l1 = min(abs(y - 0.3), abs(d - 0.25)), l2 = abs(e - 0.12), s = l1 < l2 ? u : ar, l = min(l1, l2);
    float dot1 = smoothstep(0.075, 0.03, length(vec2((fract(s / 0.42) - 0.5) * 0.42, l))), avg = 0.10 * smoothstep(0.10 + px, 0.0, l); em += vec3(1.0, 0.72, 0.36) * mix(dot1 * 5.0, avg * 6.0, smoothstep(0.05, 0.16, px)) * uNight * step(0.0, v - foot * 0.5);
  }
}
#endif
// оси стены: куда по ней растёт u, где солнце и откуда смотрим
void facAxes(vec3 n, vec3 wp, vec3 uv) {
  gWn = n;
  vec3 t = abs(n.y) > 0.7 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x));
  vec3 px = dFdx(wp), py = dFdy(wp);
  if (dot(px, t) * dFdx(uv.x) + dot(py, t) * dFdy(uv.x) < 0.0) t = -t;
  gTn = t;
  gSun = vec3(dot(uSun, t), uSun.y, dot(uSun, n));
  vec3 d = wp - cameraPosition; gDist = length(d); gVd = d / max(gDist, 0.01);
  gVw = vec3(dot(gVd, t), gVd.y, dot(gVd, n));
}
// u — метры вдоль стены, v — высота над землёй, Wd — длина стены, Hs — верх здания, base — низ, fhO — высота этажа (0 — по стилю)
void facade(inout vec3 col, inout vec3 em, inout float gl, vec3 n, float u, float vabs, float Wd, float Hs, vec2 rp, float re, float base, float fhO, bool poly) {
  int st = int(vFac.x + 0.5);
  float gfl = floor(vFac.y + 0.5), sd = floor(vFac.z + 0.5); int mt = int(gfl / 10.0); gfl -= float(mt) * 10.0; // десятки — материал из карты
  vec3 wall = col;
#if (FK & 8) > 0
  if (st == 29) { facadeK(col, em, gl, vec2(u, vabs), vec2(Wd, Hs), sd, int(gfl + 0.5), mt, fhO, n); if (gfl < 0.5) col *= 0.84 + 0.16 * smoothstep(0.0, 1.0, vabs); return; }
#endif
  if (n.y > 0.5) {
    gLay = L_BITUMEN; gK = 0.8; gDirt = 0.4;
    if (poly) { if (uRdy < 0.5) col = col * (0.82 + 0.3 * fh1(floor(rp * 1.1) + sd)); return; }
    col = vec3(0.33, 0.33, 0.33);
    if (re < 0.45) { col = wall * 0.85; gLay = L_CONCRETE; gRel = 0.3; }
    return;
  }
  if (n.y < -0.5) { col *= 0.4; return; }
  if (st == 20 || st == 27) { gLay = mt > 0 ? mt - 1 : L_PLASTER; gK = 1.0; gDirt = 0.5; col *= 0.80 + 0.20 * smoothstep(0.0, 1.2, vabs); return; }
#if (FK & 4) > 0
  if (st >= 20) { facadeL(col, em, gl, u, vabs - base, Wd, Hs - base, base, fhO, st, sd, gfl > 0.5, mt); col *= 0.80 + 0.20 * smoothstep(0.0, 1.2, vabs); return; }
#endif
#if (FK & 2) > 0
  if (st >= 10) { facadeX(col, em, gl, u, vabs, Wd, Hs, fhO, st, sd, wall, gfl > 0.5 && gfl < 1.5 && base < 0.1); col *= 0.80 + 0.20 * smoothstep(0.0, 1.2, vabs); return; }
#endif
#if (FK & 1) > 0
  float H = Hs - base;
  float v = vabs - base;
  float vv = vabs;
  float fh = 3.0, bay = 2.8, wx = 0.26, wy0 = 0.28, wy1 = 0.8;
  if (st == 0) { fh = 2.8; bay = 2.6; wx = 0.24; wy0 = 0.32; wy1 = 0.78; }
  else if (st == 2) { fh = 3.6; bay = 3.1; wx = 0.27; wy0 = 0.22; wy1 = 0.8; }
  else if (st == 3) { fh = 3.3; bay = 3.6; wx = 0.06; wy0 = 0.18; wy1 = 0.86; }
  else if (st == 4) { fh = 3.8; bay = 1.6; wx = 0.02; wy0 = 0.0; wy1 = 1.0; }
  else if (st == 5) { fh = 4.2; bay = 3.3; wx = 0.3; wy0 = 0.2; wy1 = 0.84; }
  else if (st == 6) { fh = 4.0; bay = 3.6; wx = 0.1; wy0 = 0.14; wy1 = 0.86; }
  else if (st == 7) { fh = 3.8; bay = 2.0; wx = 0.18; wy0 = 0.04; wy1 = 0.97; }
  else if (st == 8) { fh = 3.2; bay = 3.2; wx = 0.3; wy0 = 0.18; wy1 = 0.84; }
  else if (st == 9) { fh = 3.2; bay = 3.0; wx = 0.3; wy0 = 0.26; wy1 = 0.76; }
  if (fhO > 0.5) fh = fhO;
  // у каждого дома свой шаг и размер окон, свои рамы и своя отделка
  ${HOUSE_GLSL}
  if (st != 4) { bay *= 0.90 + 0.24 * v1; if (st != 3 && st != 7) { wx = clamp(wx + (v2 - 0.5) * 0.07, 0.05, 0.36); wy0 += (v3 - 0.5) * 0.05; wy1 += (v1 - 0.5) * 0.05; } }
  gLay = st == 0 ? (v2 < 0.38 ? L_CERAMIC : v2 < 0.7 ? L_PANEL : L_CONCRETE) : st == 1 ? (v2 < 0.12 ? L_BRICKOLD : L_BRICK) : st == 6 ? (v2 < 0.35 ? L_BRICKOLD : L_BRICK)
    : st == 2 ? (v2 < 0.7 ? L_PLASTER : L_STUCCO) : st == 3 ? (v2 < 0.5 ? L_CERAMIC : L_STUCCO) : st == 5 ? (v2 < 0.16 ? L_LIME : v2 < 0.5 ? L_STUCCO : L_PLASTER) : st == 7 ? L_LIME : st == 8 ? L_STUCCO : L_PLANK;
  if (mt > 0) gLay = mt - 1;
  gK = st == 4 ? 0.0 : gLay == L_BRICKOLD ? 0.55 : gLay == L_BRICK ? 0.8 : 1.0; gDirt = st == 4 || st == 7 ? 0.25 : st == 3 ? 0.5 : 0.7 + 0.6 * v3;
  float nb = max(1.0, floor(Wd / bay + 0.3));
  float bw = Wd / nb;
  float bi = floor(u / bw), fu = fract(u / bw);
  float fi = floor(vv / fh), fv = fract(vv / fh);
  float corn = st == 4 ? 0.3 : (st == 2 || st == 5) ? clamp(H * 0.075, 0.6, 1.2) : 0.8, topBand = H - corn;
  bool edge = st != 4 && st != 7 && st != 9 && (u < 0.45 || u > Wd - 0.45);
  gP = vec2(fu * bw, fv * fh); gPs = vec2(bw, fh);
  if (st == 9 && fi < 0.5) gLay = L_RUBBLE;
  // стена
  if (uRdy > 0.5 && (st == 1 || st == 6 || st == 9)) { col = st == 9 ? (fi < 0.5 ? vec3(0.52, 0.5, 0.47) : vec3(0.42, 0.28, 0.17) * (0.8 + 0.5 * v3)) : wall; }
  else if (st == 1 || st == 6 || (st == 9 && fi < 0.5)) {
    float by = vv / (st == 9 ? 0.5 : 0.26);
    float bx = u / (st == 9 ? 0.9 : 0.55) + 0.5 * mod(floor(by), 2.0);
    float mortar = (fract(by) < 0.1 || fract(bx) < 0.05) ? 1.0 : 0.0;
    col = wall * (0.86 + 0.2 * fh1(vec2(floor(bx), floor(by)) + sd));
    col = mix(col, vec3(0.78, 0.75, 0.7), mortar * 0.5);
    if (st == 9) col = mix(col, vec3(0.55, 0.54, 0.52), 0.5);
  } else if (st == 9) {
    col = vec3(0.42, 0.28, 0.17) * (0.85 + 0.25 * fh1(vec2(floor(vv / 0.28), floor(u / 4.0)) + sd));
    if (fract(vv / 0.28) < 0.08) col *= 0.7;
  } else if (st == 0) {
    col = wall * (0.97 + 0.06 * fh1(vec2(floor(u / (bw * 2.0)), fi) + sd));
    // швы между панелями: мастика, у старых домов тёмная
    if (fv < 0.02 || fract(u / (bw * 2.0)) < 0.009) { col = wall * (0.45 + 0.3 * v1); gRel = -0.03; gK = 0.3; }
  } else if (st == 2 || st == 5) {
    if (fi < 0.5 && uRdy < 0.5 && fract(vv / 0.6) < 0.08) col = wall * 0.75;
    if (st == 5 && (fu < 0.07 || fu > 0.93)) col = wall * 1.12;
  } else if (st == 3) {
    if (fv < wy0 || fv > wy1) col = mix(wall, vec3(0.2, 0.21, 0.23), 0.3);
  } else if (st == 7) {
    if (fu < 0.18 || fu > 0.82) col = wall * 1.1;
  }
  bool ornate = st == 2 || st == 5;
  if (st == 9) { if (v > topBand) edge = true; if (u < 0.2 || u > Wd - 0.2 || v > H - 0.22) { col = vec3(0.70, 0.69, 0.65); gRel = 0.05; edge = true; } } // угловые доски и лобовая доска
  else if (v > topBand) { col = mix(wall, vec3(0.92, 0.9, 0.85), ornate ? 0.55 : 0.0) * (ornate ? 1.0 : 0.9); edge = true; gRel = ornate ? 0.35 : 0.08; }
  else {
    if (edge) col = (st == 1 || st == 6) ? col * 0.92 : wall * 1.06;
    if (st != 4 && st != 7) col *= under(topBand - v, ornate ? 0.55 : 0.12);
  }
  // первый этаж: витрины или тёмный цоколь
  bool shop = gfl > 0.5 && gfl < 1.5 && fi < 0.5 && base < 0.1;
  bool dark = gfl > 1.5 && fi < 0.5 && base < 0.1;
  if (dark) { col = wall * 0.55; gLay = v3 < 0.5 ? L_GRANITE : L_CONCRETE; gRel = 0.06; }
  float a0 = wx, a1 = 1.0 - wx, b0 = wy0, b1 = wy1;
  if (shop) { a0 = 0.05; a1 = 0.95; b0 = 0.06; b1 = 0.74; }
  if (dark) { b0 = 0.45; b1 = 0.8; }
  bool inW = !edge && fu > a0 && fu < a1 && fv > b0 && fv < b1 && v < topBand;
  bool row = st == 4 || st == 7 || fi < 0.5 || (fi + b1) * fh - base <= topBand - (ornate ? corn * 0.5 : 0.05); // помещается ли ряд окон под карнизом
  if (st == 4) inW = v < topBand && v > 0.3; else if (!row) inW = false;
  if (inW && (st == 5 || st == 8) && !shop) {
    float dx = (fu - 0.5) / (0.5 - a0), dy = (fv - (b1 - 0.1)) / 0.1;
    if (fv > b1 - 0.1 && dx * dx + dy * dy > 1.0) inW = false;
  }
  if (shop && fv > 0.78 && fv < 0.95 && !edge) {
    vec3 sc = vec3(fh1(vec2(bi, sd)), fh1(vec2(sd, bi + 3.0)), fh1(vec2(bi + 7.0, sd + 1.0)));
    // пустая полоса под вывески: композит в цвет дома
    col = mix(vec3(0.17, 0.17, 0.18), sc * 0.5, step(0.6, sc.r) * 0.6); gK = 0.15; gRel = 0.14;
    em = col * uNight * 0.12;
    return;
  }
  if (st == 8 && !inW && fv > b0 && fv < b1 && ((fu > a0 - 0.12 && fu < a0) || (fu < a1 + 0.12 && fu > a1))) col = vec3(0.18, 0.32, 0.26);
  // московская отделка: наличники, сандрики над окнами, подоконники, межэтажные карнизы, руст, водостоки
  bool classic = (st == 2 || st == 5 || st == 1 || st == 0) && !shop && !dark;
  if (!inW && classic && v < topBand && !edge) {
    float tw = (st == 0 || st == 1) ? 0.0 : 0.1 / bw;   // ширина наличника в долях пролёта
    float th = 0.1 / fh;
    bool sideTrim = row && fv > b0 && fv < b1 && ((fu > a0 - tw && fu < a0) || (fu < a1 + tw && fu > a1));
    bool topTrim = row && fu > a0 - tw && fu < a1 + tw && fv > b1 && fv < b1 + th;
    bool sandrik = row && st != 0 && st != 1 && fu > a0 - tw - 0.06 / bw && fu < a1 + tw + 0.06 / bw && fv > b1 + th && fv < b1 + th + 0.12 / fh;
    bool sill = row && fu > a0 - tw - 0.04 / bw && fu < a1 + tw + 0.04 / bw && fv < b0 && fv > b0 - 0.07 / fh;
    vec3 trim = mix(wall, vec3(0.93, 0.91, 0.86), st == 5 || st == 2 ? 0.75 : 0.25);
    if (sideTrim || topTrim || sandrik || (sill && st != 0 && st != 1)) gLay = L_PLASTER;
    if (sideTrim || topTrim) { col = trim; gRel = 0.05; }
    if (sandrik) { col = trim * 1.04; gRel = 0.16; }
    if (sill) { col = (st == 0 || st == 1) ? vec3(0.62, 0.62, 0.6) : trim; gRel = 0.08; gK = 0.4; }
    if (row && fu > a0 - tw - 0.06 / bw && fu < a1 + tw + 0.06 / bw) {
      if (st != 0 && st != 1) col *= under((b1 + th - fv) * fh, 0.14);
      col *= under((b0 - fv) * fh - 0.07, 0.09);
    }
    // карниз между этажами и тень под ним
    float fl = floor((topBand + base - corn * 0.5 - b1 * fh) / fh + 0.001); bool belt = fi < 1.5 || v3 < 0.3 || (v3 > 0.75 && abs(fi - fl) < 0.5);
    if ((st == 2 || st == 5) && fi > 0.5 && belt) {
      if (fv < 0.05) { col = mix(col, trim, 0.8); gRel = 0.09; gLay = L_PLASTER; }
    }
    if ((st == 2 || st == 5) && (fi < 0.5 || v3 < 0.3 || (v3 > 0.75 && abs(fi + 1.0 - fl) < 0.5))) col *= under((1.0 - fv) * fh, 0.09);
    // руст первого этажа
    if ((st == 2 || st == 5) && fi < 0.5 && vv > 0.35) {
      float ry = fract(vv / 0.42), rx = fract(u / 1.1 + 0.5 * mod(floor(vv / 0.42), 2.0));
      if (ry < 0.07) { col *= 0.7; gRel = -0.035; } else if (rx < 0.02) { col *= 0.78; gRel = -0.035; }
    }
    // цоколь
    if (vv < 0.55 && base < 0.1) { col = mix(col, vec3(0.42, 0.41, 0.4), 0.85); gLay = v1 < 0.6 ? L_GRANITE : L_CONCRETE; gRel = 0.06; gK = 1.0; }
  }
  // водосточные трубы у углов
  if ((st == 2 || st == 5 || st == 1 || st == 8) && base < 0.1 && Wd > 8.0 && v < topBand) {
    float pu = min(abs(u - 0.75), abs(u - (Wd - 0.75)));
    if (pu < 0.07) { col = mix(vec3(0.5, 0.52, 0.54), vec3(0.3, 0.32, 0.34), smoothstep(0.0, 0.07, pu)) * (fract(vv / 2.1) < 0.03 ? 0.6 : 1.0); gK = 0.0; gRel = 0.12 - pu; }
    else if (pu < 0.14) col *= 0.80;
  }
  // карниз под крышей: светлая полка, ниже сухарики и тень
  if ((st == 2 || st == 5) && v > topBand - 0.5 && v <= topBand) {
    bool den = fract(u / 0.32) < 0.5;
    col = mix(wall, vec3(0.92, 0.9, 0.85), 0.6) * (den ? 1.0 : 0.72) * 0.86; gRel = v < topBand - 0.36 ? 0.05 : den ? 0.22 : 0.08; gLay = L_PLASTER;
  }
  if (inW) {
    float frame = min(min(fu - a0, a1 - fu) * bw, min(fv - b0, b1 - fv) * fh);
    bool curtain = st == 4 || st == 7;
    float tran = b0 + (b1 - b0) * 0.7;
    bool mull = st == 4 ? (fract(u / 1.6) < 0.035 || fract(vv / fh) < 0.05) : (!shop && (abs(fu - 0.5) * bw < 0.035 || abs(fv - tran) * fh < 0.035));
    if (shop) glassShop(col, em, gl, fh1(vec2(bi + sd, 31.0)));
    else if (curtain) glassX(col, em, gl, st == 4 ? floor(u / 1.6) : bi, fi, sd, 0.38, mix(vec3(0.9, 0.95, 1.0), wall * 1.6, 0.55));
    else glassX(col, em, gl, bi, fi, sd, 0.14, vec3(0.95, 0.98, 1.0));
    float rs = curtain ? 1.0 : recess((fu - a0) * bw, (a1 - a0) * bw, (fv - b0) * fh, (b1 - b0) * fh, 0.14 + 0.08 * v2);
    vec3 frC = curtain ? vec3(0.25, 0.27, 0.3) : (st == 0 || st == 3 || st == 7) ? vec3(0.88, 0.89, 0.9) : v2 < 0.2 ? vec3(0.36, 0.24, 0.16) : v2 > 0.85 ? vec3(0.30, 0.31, 0.32) : vec3(0.93, 0.92, 0.88);
    if (!curtain && fh1(vec2(bi * 3.3 + sd, fi * 5.1)) < 0.18) frC = vec3(0.92, 0.93, 0.94);   // кто-то уже поставил пластик
    if (frame < 0.07 || mull) { col = frC; em = vec3(0.0); gl = 0.0; gK = 0.0; gRel = curtain ? 0.02 : -0.08; }
    col *= rs; em *= mix(1.0, 0.75 + 0.25 * rs, 1.0 - uNight);
  } else if (fv < b0 && fv > b0 - 0.05 && fu > a0 && fu < a1 && !edge && !shop && st != 4 && st != 3) {
    if (st != 0 && st != 1 && st != 2 && st != 5) col *= 0.7;
  }
  if (st == 0 && row && !shop && fi > 0.5 && mod(bi, 2.0) < 0.5 && fu > a0 - 0.08 && fu < a1 + 0.08 && fv < b0 + 0.02 && v < topBand) { col = wall * 1.12; em = vec3(0.0); gl = 0.0; gRel = 0.12; }
  col *= 0.80 + 0.20 * smoothstep(0.0, 1.2, vabs);
#endif
}
// фактура материала, грязь и рельеф. Возвращает нормаль стены в мире
// та же стена, посчитанная в двух точках пикселя: тонкие рамы и карнизы не рвутся на ступеньки.
// Заодно видно, где перепад глубины, и кромка ловит свет ровной линией
// Дом считаем один раз на точку: края сглаживает накопление кадров (post.js). Два прохода ради сглаживания DirectX превращал
// в тройной код, и этот шейдер собирался больше минуты. Настоящие выступы рядом с героем ставит stucco.js.
void facadeAA(inout vec3 col, inout vec3 em, inout float gl, vec3 n, float u, float v, float Wd, float Hs, vec2 rp, float re, float base, float fhO, bool poly) {
  facade(col, em, gl, n, u, v, Wd, Hs, rp, re, base, fhO, poly);
  if (gGm > 0 && gl > 0.5) glassDo(col, em); // рама поверх стекла ставит gl в ноль
}
vec3 wallDetail(inout vec3 col, inout float rough, inout vec3 em, float u, float v, vec3 wp, bool flatTop) {
  vec2 uvm = flatTop ? wp.xz : vec2(u, v);
  float sz = LS[gLay];
  vec3 nrm = gWn; vec3 up = flatTop ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), tg = flatTop ? vec3(1.0, 0.0, 0.0) : gTn;
  vec4 nz = texture2D(tNoise, (flatTop ? wp.xz : vec2(u + wp.x * 0.3 + wp.z * 0.3, v)) * 0.045);
  float far = 1.0 - smoothstep(30.0, 120.0, gDist);
  vec2 dx = dFdx(uvm), dy = dFdy(uvm);
#if TQ > 0
  if (uRdy > 0.5) {
    vec3 q = vec3(uvm * sz, float(gLay));
    // в текстуре 20 рядов по 6 кирпичей: каждые два ряда сдвигаем на целый кирпич, и узор не повторяется столбами
    if (gLay == L_BRICK) q.x += floor(fh1(vec2(floor(q.y * 10.0 + 0.01), 7.0)) * 6.0) / 6.0;
    vec3 d = textureGrad(aC, q, dx * sz, dy * sz).rgb * 2.0;
    vec4 a = textureGrad(aN, q, dx * sz, dy * sz);
    col *= mix(vec3(1.0), d, gK);
    rough = mix(rough, clamp(a.b + 0.05, 0.25, 1.0), gK);
    vec2 n = (a.xy * 2.0 - 1.0) * gK * 1.15 * far;
#if TQ > 1
#endif
    nrm = normalize(gWn + tg * n.x + up * n.y);
  }
#endif
  if (!flatTop) {
    // время на стене: разводы, потёки сверху, брызги у земли
    float k = gDirt * (gK > 0.05 ? 1.0 : 0.25);
    float st = texture2D(tNoise, vec2(u * 0.16, v * 0.035)).g;
    col *= 1.0 - k * (0.20 * (nz.r - 0.35) + 0.16 * st * (0.4 + 0.6 * nz.r));
    col = mix(col, vec3(0.20, 0.19, 0.17) * (0.5 + 0.5 * dot(col, vec3(0.6))), k * 0.45 * smoothstep(1.3, 0.0, v - nz.a * 0.5));
  } else {
    col *= 0.86 + 0.3 * nz.r;
    if (uWet > 0.01) { float pud = smoothstep(0.62, 0.7, nz.r) * uWet; col *= 1.0 - 0.4 * uWet; rough = mix(rough, 0.06, pud); }
    if (uSnow > 0.01) { float k = smoothstep(1.0 - uSnow * 1.7, 1.25 - uSnow * 1.7, 0.35 + 0.5 * nz.r); col = mix(col, vec3(0.86, 0.88, 0.92), k); rough = mix(rough, 0.8, k); }
  }
  if (uWet > 0.01 && !flatTop) { col *= 1.0 - 0.18 * uWet; rough = mix(rough, rough * 0.6, uWet); }
  // ночная подсветка, как в центре Москвы: тёплые прожекторы у земли бьют вверх по простенкам старых домов
  if (uNight > 0.02 && !flatTop) {
    float us = floor(vFac.x + 0.5), hs = fract(floor(vFac.z + 0.5) * 0.3819 + 0.17), old = us == 2.0 || us == 5.0 || us == 8.0 || us >= 10.0 ? 0.30 : us == 7.0 ? 0.62 : 0.93; // кирпичные жилые дома не подсвечивают, только старый центр
    if ((us >= 22.0 && us < 27.5) || (us > 28.5 && us < 29.5 && gGm == 0)) em += col * vec3(1.0, 0.72, 0.42) * (0.55 + 0.45 * exp(-v * 0.09)) * (0.80 + 0.35 * nz.r) * (0.7 + 0.3 * dot(nrm, gWn)) * (us == 26.0 ? 0.18 : 0.34) * uNight;
    else if (us == 20.0 || us == 21.0 || us == 28.0) {} else if (hs > old) {
      float P = 4.4 + 2.2 * fract(hs * 7.3), x = (fract(u / P) - 0.5) * P, h = max(0.0, v - 0.25), w = 0.42 + 0.30 * h, I = exp(-x * x / (w * w)) * smoothstep(0.0, 0.7, h) * (1.0 / (1.0 + 0.22 * h + 0.018 * h * h)) * (0.8 + 0.2 * dot(nrm, gWn));
      em += col * mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.74, 0.46), fract(hs * 13.7)) * I * 3.4 * uNight;
    }
  }
  return nrm;
}
`;

// небо с облаками с фотографии, солнцем, луной и звёздами: одно на город и на забег
export function createSky(THREE, TX) {
  // ───────── небо: облака с фотографии, солнце, луна и звёзды ─────────
  const skyU = { tSky: TX.card("sky"), uCloud: { value: 0.25 }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color("#fff1dc") }, uDay: { value: 1 }, uDusk: { value: 0 }, uStar: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true,
    uniforms: { ...skyU, uTime: TX.U.uTime, uHor: TX.U.uHor, uZen: TX.U.uZen, uNight: skyU.uStar, uSun: skyU.uSunV, tNoise: TX.U.tNoise },
    vertexShader: "varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: `
varying vec3 vD; uniform sampler2D tSky; uniform sampler2D tNoise; uniform float uCloud; uniform float uTime; uniform float uNight; uniform float uDay; uniform float uDusk; uniform vec3 uHor; uniform vec3 uZen; uniform vec3 uSun; uniform vec3 uSunC; uniform vec3 uMoon;
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vD); float h = max(d.y, 0.0);
  vec3 c = mix(uHor, uZen, 1.0 - exp(-h * 4.6));
  float sd = max(dot(d, uSun), 0.0);
  // закат: у солнца горит полоса от жёлтого к розовому, напротив небо уходит в сирень
  float az0 = max(0.0, dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)) * 0.5 + 0.5), wa = az0 * az0 * az0;
  if (uDusk > 0.01) {
    vec3 band = mix(vec3(2.6, 1.35, 0.42), vec3(1.05, 0.42, 0.34), smoothstep(0.0, 0.20, h));
    c = mix(c, band, uDusk * wa * exp(-h * 5.5) * 0.92);
    c = mix(c, c * vec3(0.86, 0.80, 1.04), uDusk * (1.0 - wa) * 0.7);
  }
  // звёзды и луна
  if (uNight > 0.02) {
    vec3 g = floor(d * 160.0); float r = h3(g);
    vec3 f = fract(d * 160.0) - 0.5;
    c += vec3(0.8, 0.85, 1.0) * step(0.9965, r) * smoothstep(0.35, 0.0, length(f)) * uNight * smoothstep(0.05, 0.4, h) * (0.4 + 0.6 * fract(r * 991.0));
    float md = acos(clamp(dot(d, uMoon), -1.0, 1.0));
    c += vec3(0.95, 0.93, 0.86) * smoothstep(0.024, 0.021, md) * uNight * (0.75 + 0.25 * texture2D(tNoise, d.xy * 6.0).r) + vec3(0.25, 0.27, 0.33) * exp(-md * 9.0) * uNight * 0.6;
    c += vec3(0.55, 0.34, 0.16) * exp(-h * 7.0) * uNight * 0.16;   // зарево города
  }
  c += uSunC * (pow(sd, 900.0) * 6.0 + pow(sd, 60.0) * 0.35 + pow(sd, 6.0) * 0.10) * uDay * (1.0 - 0.9 * smoothstep(0.45, 0.8, uCloud));
  // облака: верхний ряд — ясный день, нижний — сплошная облачность
  float az = atan(d.z, d.x) / 6.2831853 + 0.5 + uTime * 0.0004, el = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963;
  vec2 q = vec2(fract(az) * 0.5, clamp(el, 0.004, 0.99) * 0.5);
  vec2 gx = vec2(dFdx(az), dFdy(az)); gx -= floor(gx + 0.5); vec2 gy = vec2(dFdx(el), dFdy(el));
  vec2 ddx = vec2(gx.x * 0.5, gy.x * 0.5), ddy = vec2(gx.y * 0.5, gy.y * 0.5);
  q.x = clamp(q.x, 0.001, 0.499);
  float den = textureGrad(tSky, q + vec2(0.0, 0.5), ddx, ddy).r, lit = textureGrad(tSky, q + vec2(0.5, 0.5), ddx, ddy).r, ov = textureGrad(tSky, q, ddx, ddy).r;
  float day = 1.0 - uNight;
  // тень внутри облака серая, а не голубая: иначе в нём видна дыра
  vec3 cl = mix(mix(vec3(dot(uHor, vec3(0.3, 0.5, 0.2))), uHor, 0.4) * 0.80, uSunC * 0.38 + uHor * 0.86, lit) * mix(0.35, 1.0, day);
  c = mix(c, cl, den * smoothstep(0.0, 0.06, h) * clamp(uCloud * 2.2, 0.25, 1.0) * (0.9 - 0.45 * uNight));
  vec3 oc = uHor * mix(0.62, 1.12, ov * ov) * mix(1.0, 0.9, h);
  c = mix(c, oc, smoothstep(0.35, 0.8, uCloud));
  // подсвеченные снизу облака
  c += vec3(1.3, 0.55, 0.28) * den * (1.0 - lit * 0.6) * uDusk * wa * exp(-h * 3.0) * 0.55 * (1.0 - smoothstep(0.35, 0.8, uCloud));
  c = mix(mix(uHor, vec3(1.9, 0.95, 0.42), uDusk * pow(az0, 7.0) * 0.8), c, smoothstep(0.0, 0.10, h));
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  dome.frustumCulled = false; dome.renderOrder = 1000; // после домов: закрашивает только просветы
  return { dome, skyU };
}

export function createArt(THREE, renderer, scene, TX) {
  const SRGB = THREE.SRGBColorSpace;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function tex(w, h, draw, rep = 1) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = SRGB;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    t.repeat.set(rep, rep);
    return t;
  }
  // детерминированный шум для текстур
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const speckle = (g, w, h, n, a, light = 0.5) => {
    for (let i = 0; i < n; i++) {
      const v = rnd() < light ? 255 : 0;
      g.fillStyle = `rgba(${v},${v},${v},${rnd() * a})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  };

  // ───────── земля ─────────
  const asphalt = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#3c3d42"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.08})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 50, 10 + rnd() * 30, rnd() * 3, 0, 7); g.fill(); }
    speckle(g, w, h, 9000, 0.22);
    g.strokeStyle = "rgba(15,15,18,0.55)"; g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) { g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 30; y += (rnd() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  }, 1);
  const tiles = tex(256, 256, (g, w, h) => {
    const n = 8, c = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 150 + Math.floor(rnd() * 26);
      g.fillStyle = `rgb(${v},${v - 1},${v - 4})`; g.fillRect(x * c, y * c, c, c);
    }
    speckle(g, w, h, 5000, 0.14);
    g.strokeStyle = "rgba(50,50,52,0.45)"; g.lineWidth = 2;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, i * c); g.lineTo(w, i * c); g.stroke(); g.beginPath(); g.moveTo(i * c, 0); g.lineTo(i * c, h); g.stroke(); }
  }, 12);
  const grass = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#587f40"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${40 + rnd() * 60},${90 + rnd() * 60},${30 + rnd() * 30},0.25)`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 8 + rnd() * 30, 0, 7); g.fill(); }
    for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(${50 + rnd() * 70},${100 + rnd() * 90},${30 + rnd() * 40},0.6)`; g.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 3); }
  }, 8);
  const cobble = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#2f3033"; g.fillRect(0, 0, w, h);
    const r = 16;
    for (let y = 0; y < h + r; y += r) for (let x = (y / r) % 2 ? r / 2 : 0; x < w + r; x += r) {
      const v = 88 + rnd() * 46;
      g.fillStyle = `rgb(${v},${v},${v + 4})`;
      g.beginPath(); g.roundRect(x + 1.5, y + 1.5, r - 3, r - 3, 4); g.fill();
    }
    speckle(g, w, h, 3000, 0.15);
  }, 10);
  const gravel = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#c9b892"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 12000, 0.25, 0.4);
  }, 4);
  const water = tex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, "#3d5658"); gr.addColorStop(1, "#4b6766");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(210,225,225,0.16)"; g.lineWidth = 1.5;
    for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h, l = 6 + rnd() * 18; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2, x + l, y); g.stroke(); }
  }, 6);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  // рисованная замена на время загрузки: масштаб в ней свой, поэтому только цвет и общий вид
  const FB = { asphalt, slab: tiles, foot: tiles, ped: cobble, cobble, lawn: grass, meadow: grass, forest: grass, gravel };
  const fb = (name) => ({ fallback: FB[name] });
  const wood = (color, size = 1.2) => TX.mat("oak", { color, size, nk: 0.8, macro: 0.2 });
  const metal = (color, rough = 0.6) => TX.mat("plaster", { color, size: 0.9, rough, nk: 0.35, macro: 0.45, base: { metalness: 0.55 } });

  const MAT = {
    asphalt: TX.mat("asphalt", { ...fb("asphalt"), stoch: true, two: "asphalt2", wet: true, snow: 0.55 }),
    walk: TX.mat("slab", { ...fb("slab"), cells: [5, 5], wet: true, snow: 0.7 }),
    grass: TX.mat("lawn", { ...fb("lawn"), color: "#f2ffe0", stoch: true, two: "meadow", snow: 1 }),
    plaza: TX.mat("cobble", { ...fb("cobble"), color: "#dbe2ee", wet: true, snow: 0.7, plax: 0.03 }),
    path: TX.mat("gravel", { ...fb("gravel"), stoch: true, wet: true, snow: 0.8 }),
    water: TX.water(),
    rail: std({ color: "#c7c1b5" }), line: std({ color: "#f1e7c8", roughness: 0.7 }), zebra: std({ color: "#f4f1ea", roughness: 0.7 }),
    stone: TX.mat("lime", { color: "#c9c1b0", size: 2.4, macro: 0.5 }), granite: TX.mat("granite", { color: "#9a9692", rough: 0.75, macro: 0.4, snow: 0.8 }), wall: TX.mat("brick", { color: "#b3433a", macro: 0.6 }),
    spire: std({ color: "#2f6b4a" }), gold: std({ color: "#e8b93a", metalness: 0.8, roughness: 0.3 }),
    bronze: std({ color: "#6b5a3a", metalness: 0.7, roughness: 0.45 }),
    white: TX.mat("stucco", { color: "#f1ece2", nk: 0.6 }), bench: wood("#a86f48"), fence: wood("#8f6a4c"),
    iron: metal("#2b2d32"), hedge: TX.mat("lawn", { color: "#b8d8a8", stoch: true, nk: 1.6, snow: 0.8 }),
    door: wood("#6a4630"), trunk: TX.mat("bark", { uv: true, size: 1.2, color: "#fff4e6", nk: 1.3, macro: 0.2, snow: 0.82 }), birch: TX.mat("birch", { uv: true, size: 1, nk: 0, macro: 0.2, snow: 0.82 }),
    crown: std({ color: "#ffffff", flatShading: true }), booth: metal("#33363d"),
    fountain: TX.water({ color: "#3f8fa8", scale: 0.35, wave: 0.8, speed: 2.4 }),
    pool: TX.water({ color: "#35a9c8", scale: 0.3, wave: 0.5, speed: 1.6, city: 0.3 }),
    paving: TX.mat("ped", { color: "#d8d0c4", wet: true, snow: 0.7 }), rubber: TX.mat("rubber", { color: "#a8433e", stoch: true, wet: true, snow: 0.7 }), court: TX.mat("rubber", { color: "#3a72a8", stoch: true, wet: true, snow: 0.7 }),
    red: std({ color: "#c8352e" }), yellow: std({ color: "#f2c230" }), blue: std({ color: "#2f6fd6" }),
    glass: std({ color: "#28333f", roughness: 0.1, metalness: 0.6 }),
    pole: metal("#34363c", 0.55),
    lamp: std({ color: "#fff3d6", emissive: "#ffd08a", emissiveIntensity: 0.2 }),
    // фонарь с шарами: цвет в вершинах, светится только плафон, он во второй половине картинки
    globe: std({ vertexColors: true, roughness: 0.5, metalness: 0.15, emissive: "#ffdca8", emissiveIntensity: 0, emissiveMap: (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1); t.needsUpdate = true; return t; })() }),
    pool2: new THREE.MeshBasicMaterial({ color: "#ffb860", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }),
    flower: [std({ color: "#e0456a" }), std({ color: "#f2c230" }), std({ color: "#f4f1ea" }), std({ color: "#9a5ad9" }), std({ color: "#ff7a2f" })],
  };

  // ───────── небо ─────────
  const { dome, skyU } = createSky(THREE, TX);
  scene.add(dome);

  // ───────── свет и время суток ─────────
  const hemi = new THREE.HemisphereLight("#cfe3ff", "#5a4e40", 0.9);
  const sun = new THREE.DirectionalLight("#fff1dc", 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  scene.background = new THREE.Color("#bcd6ee");
  scene.fog = new THREE.Fog("#bcd6ee", 80, 210);

  const uNight = TX.U.uNight;
  let cloud = 0;
  const C3 = (h) => new THREE.Color(h);
  const lerpC = (a, b, t) => a.clone().lerp(b, t);
  const KEYS = [
    // час, дымка у горизонта, цвет солнца, его сила, полусвет сверху, снизу, сила, запас, небо над головой
    [0, "#242831", "#b6c8e6", 0.44, "#6c7f98", "#5c5043", 1.3, "#0b1118", "#070b17"],
    [5, "#2c2f4a", "#adbdea", 0.55, "#7d87ae", "#564a42", 1.45, "#141c28", "#0f1636"],
    [6.4, "#cbb0b4", "#ff9c62", 1.7, "#c4c2e4", "#6e625c", 2.0, "#6a5a5a", "#5f7fc0"],
    [8.5, "#cfe4f4", "#ffeccb", 3.3, "#d4e4fa", "#8a7c6c", 1.75, "#7f9fbf", "#2f7fd6"],
    [16, "#cde2f2", "#ffe8bf", 3.3, "#d4e4fa", "#8a7c6c", 1.75, "#7f9fbf", "#3584d8"],
    [18.2, "#d8c6bc", "#ffbe80", 2.6, "#ccd0ec", "#8a7768", 2.1, "#6a5a5a", "#6389c8"],
    [19.4, "#c6a9ae", "#ff9a58", 1.9, "#bcc0ea", "#82706c", 2.45, "#6a5a5a", "#6a80bc"],
    [20.3, "#8c7690", "#ff8450", 0.8, "#a2a8de", "#685c68", 2.35, "#1a2030", "#46539a"],
    [21.2, "#3d3656", "#a9bcf4", 0.42, "#7a86c2", "#5a4c46", 1.62, "#1a2030", "#181e46"],
    [22.2, "#262a35", "#b6c8e6", 0.44, "#6c7f98", "#5c5043", 1.3, "#0b1118", "#0a0f22"],
    [24, "#242831", "#b6c8e6", 0.44, "#6c7f98", "#5c5043", 1.3, "#0b1118", "#070b17"],
  ];
  let hour = 12, night = 0, dusk = 0;
  // погода поверх времени суток: небо сереет, земля намокает или белеет (копится и сходит постепенно)
  let winter0 = null; const GZ = new THREE.Color(), GN = new THREE.Color("#332d29");
  function setWeather(W, dt, horizon, winter = false) {
    cloud += (Math.max(0, W.cloud || 0) - cloud) * Math.min(1, dt * 0.5);
    skyU.uCloud.value = 0.22 + cloud * 0.75;
    TX.U.uHor.value.copy(horizon);
    const z = TX.U.uZen.value, g = z.r * 0.3 + z.g * 0.55 + z.b * 0.15;
    z.lerp(GZ.setRGB(g, g * 1.03, g * 1.08), cloud * 0.85); z.lerp(GN, cloud * night * 0.8); // ночью низкие тучи светятся от города
    const wet = W.rain ? 1 : 0, snow = W.snow ? 1 : 0, want = snow ? (W.snow > 1 ? 1 : 0.85) : winter ? (W.rain ? 0.34 : 0.5) : 0, S = TX.U.uSnow; // зимой снег лежит и в ясный день
    if (winter !== winter0) { winter0 = winter; S.value = winter ? want : 0; TX.U.uIce.value = winter ? 1 : 0; }
    TX.U.uWet.value += (wet - TX.U.uWet.value) * Math.min(1, dt * (wet ? 0.12 : 0.03));
    S.value += (want - S.value) * Math.min(1, dt * (want > S.value ? 0.06 : 0.02));
    flake += ((snow ? Math.min(1, 0.55 + W.snow * 0.35) : 0) - flake) * Math.min(1, dt * (snow ? 0.045 : 0.06)); TX.U.uFlake.value = flake; // на одежду снег ложится только в снегопад и потом тает
  }
  let flake = 0;
  function setTime(hr, cx, cz) {
    hour = ((hr % 24) + 24) % 24;
    let k = 0;
    while (k < KEYS.length - 2 && KEYS[k + 1][0] <= hour) k++;
    const a = KEYS[k], b = KEYS[k + 1], t = (hour - a[0]) / (b[0] - a[0]);
    const sky = lerpC(C3(a[1]), C3(b[1]), t);
    scene.background.copy(sky); scene.fog.color.copy(sky);
    sun.color.copy(lerpC(C3(a[2]), C3(b[2]), t));
    sun.intensity = a[3] + (b[3] - a[3]) * t;
    hemi.color.copy(lerpC(C3(a[4]), C3(b[4]), t));
    hemi.groundColor.copy(lerpC(C3(a[5]), C3(b[5]), t));
    hemi.intensity = a[6] + (b[6] - a[6]) * t;
    TX.U.uZen.value.copy(lerpC(C3(a[8]), C3(b[8]), t));
    // солнце идёт с востока на запад, ночью светит луна с другой стороны
    const day = hour >= 6 && hour < 20.5;
    const ang = day ? ((hour - 6) / 14.5) * Math.PI : ((hour < 6 ? hour + 24 : hour) - 20.5) / 9.5 * Math.PI;
    // видно солнце там, где оно есть; светит чуть выше, чтобы тени были длинные, но не бесконечные
    const el = Math.sin(ang) * (day ? 0.95 : 0.8), az = Math.cos(ang), south = 0.42 + Math.sin(ang) * 0.5, hl = Math.hypot(az, south);
    const seen = Math.max(day ? 0.045 : 0.45, el), lit = Math.max(day ? 0.24 : 0.6, el), cl = Math.sqrt(1 - Math.min(0.97, lit * lit));
    sun.position.set(cx + (az / hl) * cl * 72, lit * 72, cz + (south / hl) * cl * 72);
    sun.target.position.set(cx, 0, cz);
    const dayF = hour < 5 || hour > 20.6 ? 0 : hour < 7 ? (hour - 5) / 2 : hour > 18.6 ? (20.6 - hour) / 2 : 1;
    skyU.uStar.value = hour < 5 || hour > 21.4 ? 1 : hour < 6 ? 6 - hour : hour > 20.2 ? (hour - 20.2) / 1.2 : 0;
    dusk = Math.max(0, 1 - Math.abs(hour - 19.5) / 1.7, (1 - Math.abs(hour - 6.6) / 1.3) * 0.8); dusk = Math.min(1, dusk * 1.5) * (1 - cloud * 0.8);
    skyU.uDusk.value = dusk;
    night = 1 - Math.max(0, Math.min(1, dayF));
    uNight.value = night;
    TX.U.uSun.value.copy(sun.position).sub(sun.target.position).normalize();
    TX.U.uHor.value.copy(sky);
    const sc = Math.sqrt(1 - Math.min(0.99, seen * seen)); skyU.uSunV.value.set((az / hl) * sc, seen, (south / hl) * sc).normalize();
    skyU.uMoon.value.copy(skyU.uSunV.value);
    skyU.uDay.value = Math.min(1, Math.max(0, day ? (hour < 7 ? hour - 6 : hour > 19.5 ? 20.5 - hour : 1) : 0));
    skyU.uSunC.value.copy(sun.color);
    renderer.toneMappingExposure = 1 + night * 0.12;
    MAT.lamp.emissiveIntensity = 0.2 + night * 5; MAT.globe.emissiveIntensity = night * 3.2;
    hemi.intensity *= 1 + night * (0.25 + 0.3 * TX.U.uSnow.value); // ночью центр светится сам, снег добавляет
    MAT.pool2.opacity = night * 0.16; // сам свет лежит в карте, круг только намекает на фонарь
  }

  // ───────── фасады ─────────
  const walls = TX.array(WALL_LAYERS);
  const facMat = (o, fk = 15) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0, ...o }); m.defines = { TQ: TX.q, FK: fk }; TX.mats.add(m); return m; };
  function facadeMaterial(cutU) {
    const m = facMat({});
    m.customProgramCacheKey = () => "facade-v15";
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uCut: cutU, aC: walls.c, aN: walls.n, uRdy: walls.ready }, TX.U);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>
attribute vec4 aFac;
varying vec4 vFac; varying vec3 vFP; varying vec3 vFN; varying vec3 vFS; varying vec3 vCutP;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
vFac = aFac; vFP = position; vFN = normal;
#ifdef USE_INSTANCING
vFS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
#else
vFS = vec3(1.0);
#endif`)
        .replace("#include <project_vertex>", `#include <project_vertex>
vec4 cutP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cutP = instanceMatrix * cutP;
#endif
vCutP = (modelMatrix * cutP).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
uniform vec3 uCut;
varying vec4 vFac; varying vec3 vFP; varying vec3 vFN; varying vec3 vFS; varying vec3 vCutP;
${FACADE_GLSL}`)
        .replace("void main() {", `void main() {
vec3 cutD = vCutP - uCut;
if (cutD.z > 1.5 && abs(cutD.x) < 13.0 && vCutP.y > cutD.z * uCut.y + 0.8) discard;
vec3 facEm = vec3(0.0); float facGlass = 0.0; vec3 facN = vec3(0.0, 1.0, 0.0); float facR = 0.88;`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{
  vec3 n = vFN;
  bool sx = abs(n.x) > 0.5;
  float Wd = sx ? vFS.z : vFS.x;
  float u = (sx ? -vFP.z * sign(n.x) : vFP.x * sign(n.z)) * Wd + Wd * 0.5;
  float base = vFac.w;
  float vabs = (vFP.y + 0.5) * vFS.y + base;
  vec2 rp = vFP.xz * vFS.xz;
  float e = min(vFS.x * 0.5 - abs(rp.x), vFS.z * 0.5 - abs(rp.y));
  facAxes(n, vCutP, vec3(u, vabs, 0.0));
  facadeAA(diffuseColor.rgb, facEm, facGlass, n, u, vabs, Wd, base + vFS.y, rp, e, base, 0.0, false);
  facN = wallDetail(diffuseColor.rgb, facR, facEm, u, vabs, vCutP, n.y > 0.5);
}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(facR, 0.08, facGlass);`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
#if TQ > 0
normal = normalize((viewMatrix * vec4(facN, 0.0)).xyz);
#endif`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = 0.0;`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += facEm;`);
    };
    return m;
  }
  // фасады настоящих зданий: стены из многоугольников, у каждой вершины метры вдоль стены и высота
  // fk — какие дома умеет эта копия (см. FK выше). Одну программу на все типы DirectX собирал полминуты, по частям и параллельно выходит пара секунд
  function facadePolyMaterial(cutU, fk = 15) {
    const m = facMat({ vertexColors: true }, fk);
    m.customProgramCacheKey = () => "facade-poly-v15-" + fk;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uCut: cutU, aC: walls.c, aN: walls.n, uRdy: walls.ready }, TX.U);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>
attribute vec4 aFac; attribute vec4 aW;
varying vec4 vFac; varying vec4 vW; varying vec3 vFN; varying vec3 vCutP;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
vFac = aFac; vW = aW; vFN = normal;`)
        .replace("#include <project_vertex>", `#include <project_vertex>
vCutP = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
uniform vec3 uCut;
varying vec4 vFac; varying vec4 vW; varying vec3 vFN; varying vec3 vCutP;
${FACADE_GLSL}`)
        .replace("void main() {", `void main() {
vec3 cutD = vCutP - uCut;
if (uCut.z > -9e8 && cutD.z > 1.5 && abs(cutD.x) < 13.0 && vCutP.y > cutD.z * uCut.y + 0.8) discard;
vec3 facEm = vec3(0.0); float facGlass = 0.0; vec3 facN = vec3(0.0, 1.0, 0.0); float facR = 0.88;`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{
  vec3 n = (vFN / max(length(vFN), 1e-4));
  facAxes(n, vCutP, vec3(vW.x, vW.y, 0.0));
  facadeAA(diffuseColor.rgb, facEm, facGlass, n, vW.x, vW.y, vW.z, vW.w, vCutP.xz, 99.0, 0.0, vFac.w, true);
  facN = wallDetail(diffuseColor.rgb, facR, facEm, vW.x, vW.y, vCutP, n.y > 0.5);
}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(facR, 0.08, facGlass);`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
#if TQ > 0
normal = normalize((viewMatrix * vec4(facN, 0.0)).xyz);
#endif`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = 0.0;`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += facEm;`);
    };
    return m;
  }
  // всё, что срезается у камеры (крыши, купола), но без окон
  function cutMaterial(base, cutU) {
    const m = base.clone();
    m.customProgramCacheKey = () => "cut-" + base.uuid;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCut = cutU;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCutP;")
        .replace("#include <project_vertex>", `#include <project_vertex>
vec4 cutP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cutP = instanceMatrix * cutP;
#endif
vCutP = (modelMatrix * cutP).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCutP;\nuniform vec3 uCut;")
        .replace("void main() {", `void main() {
vec3 cutD = vCutP - uCut;
if (cutD.z > 1.5 && abs(cutD.x) < 13.0 && vCutP.y > cutD.z * uCut.y + 0.8) discard;`);
    };
    return m;
  }

  // ───────── деревья: липа, ель, берёза, тополь ─────────
  function merge(list) {
    const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
    const out = new THREE.BufferGeometry();
    for (const name of ["position", "normal"]) {
      const arrs = parts.map((g) => g.attributes[name].array);
      const total = arrs.reduce((a, b) => a + b.length, 0);
      const buf = new Float32Array(total);
      let o = 0;
      for (const a of arrs) { buf.set(a, o); o += a.length; }
      out.setAttribute(name, new THREE.BufferAttribute(buf, 3));
    }
    return out;
  }
  const leafM = new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide, alphaTest: 0.38, alphaToCoverage: true });
  let leafName = ""; const leafAsk = new Set(); // какая картинка сейчас на ветках: листья или голые прутья
  const leafMap = (name) => { leafName = name; if (leafAsk.has(name)) { leafM.map = TX.card(name).value; leafM.needsUpdate = true; return; } leafAsk.add(name); TX.onCard(name, (t) => { if (leafName === name) { leafM.map = t; leafM.needsUpdate = true; } }); };
  let bare = null;
  const leafCut = { value: new THREE.Vector3(0, 1e6, 0) };
  leafM.customProgramCacheKey = () => "leaf5" + (leafM.defines?.BARE || 0);
  leafM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, TX.U, { uCut: leafCut }, bare ? { tTwS: TX.card("twigsnow") } : {});
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aC; uniform float uTime; varying vec3 vLP; varying vec3 vLN; varying vec2 vC;").replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
vC = aC; { vec3 o = instanceMatrix[3].xyz; float w = uTime * 1.3 + o.x * 0.7 + o.z * 0.4, f = uTime * 4.1 + aC.y * 40.0; transformed.xz += vec2(sin(w + position.y * 0.5), cos(w * 0.8 + position.y * 0.4)) * 0.010 * position.y; transformed += vec3(sin(f), cos(f * 1.3), sin(f * 0.7 + 1.0)) * 0.012 * aC.x * step(0.5, position.y); // ствол качается, веточки дрожат каждая сама
 vLP = (instanceMatrix * vec4(transformed, 1.0)).xyz; vLN = mat3(instanceMatrix) * normal; }
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLP; varying vec3 vLN; varying vec2 vC; uniform vec3 uCut; uniform vec3 uSun; uniform float uSnow; uniform float uNight; uniform vec3 uHor; vec3 leafEm;\n#ifdef BARE\nuniform sampler2D tTwS;\n#endif")
      .replace("#include <map_fragment>", `
#ifdef BARE
float spr = step(0.5, vMapUv.x) * step(0.5, vMapUv.y); // ель зимой остаётся с хвоёй
// снег ложится на ветки по одной: сначала на еловые лапы, в снегопад на все
diffuseColor *= mix(texture2D(map, vMapUv, -0.6), texture2D(tTwS, vMapUv, -0.6), step(mix(vC.y * 0.50 + 0.46, vC.y * 0.42 + 0.16, spr), uSnow));
#else
diffuseColor *= texture2D(map, vMapUv, -0.8); // чётче: дрожь мелких листьев убирает сглаживание по времени
#endif
{
#ifndef BARE
  // издали мелкие листья тают в мипах: поднимаем прозрачность, чтобы крона не редела
  vec2 px = vMapUv * 1024.0; float lod = 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))) + 1e-6);
  diffuseColor.a *= 1.0 + max(0.0, lod) * 0.28;
#endif
  // дерево между камерой и игроком делаем сквозным
  vec3 cd = vLP - uCut;
  if (cd.z > 0.5 && abs(cd.x) < 7.0 && vLP.y > cd.z * uCut.y - 0.5) { if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < 0.72) discard; }
  vec3 n = (vLN / max(length(vLN), 1e-4));
#ifdef BARE
  diffuseColor.rgb *= mix(vC.x, 0.36 + 0.64 * vC.x, spr) * (0.90 + 0.18 * vC.y); leafEm = diffuseColor.rgb * uHor * 0.12 * (1.0 - uNight);
#else
  diffuseColor.rgb *= (0.30 + 0.70 * vC.x) * (0.84 + 0.32 * vC.y) * mix(vec3(1.0), vec3(1.10, 1.02, 0.80), vC.y * 0.6) * (0.82 + 0.26 * smoothstep(-0.6, 0.9, n.y)); // внутри кроны темно, веточки разного тона
  vec3 vd = normalize(vLP - cameraPosition);
  leafEm = diffuseColor.rgb * uHor * 0.14 * (1.0 - uNight) + diffuseColor.rgb * vec3(1.05, 1.15, 0.42) * (pow(max(dot(vd, uSun), 0.0), 3.0) * 0.75 + 0.16 * max(0.0, -dot(n, uSun))) * vC.x * (1.0 - uNight) * smoothstep(0.0, 0.2, uSun.y); // солнце сквозь лист
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), uSnow * smoothstep(0.1, 0.7, n.y) * 0.85);
#endif
}`)
      .replace("#include <normal_fragment_begin>", "float faceDirection = 1.0;\nvec3 normal = (vNormal / max(length(vNormal), 1e-4));\nvec3 nonPerturbedNormal = normal;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += leafEm;");
  };
  const TINT = ["#ffffff", "#e6f2d4", "#d2e2c4", "#f4f0cc", "#dcead8"];
  const TREES = [{ tm: MAT.trunk, greens: TINT }, { tm: MAT.trunk, greens: TINT }, { tm: MAT.birch, greens: ["#ffffff", "#f4f6d0", "#e4f0cc", "#fff0b0"] }, { tm: MAT.trunk, greens: TINT }].map((t) => ({ ...t, summer: t.greens, cm: leafM, kinds: null }));
  // листва или голые ветки; город после смены перестраивает кварталы
  const DULL = ["#ffffff", "#f2efec", "#e6e4e4", "#f6f0ea"];
  function setSeason(s) { if (s.bare === bare) return false; bare = s.bare; const K = treeKit(THREE, bare); TREES.forEach((t, i) => { t.kinds = K[i]; t.greens = bare ? DULL : t.summer; }); leafM.defines = bare ? { BARE: 1 } : {}; leafM.needsUpdate = true; leafMap(bare ? "twigs" : "leaves"); return true; }

  return { MAT, setTime, setSeason, facadeMaterial, facadePolyMaterial, cutMaterial, TREES, leafM, leafCut, TX, dome, setWeather, get cloud() { return cloud; }, get night() { return night; }, get dusk() { return dusk; }, skyU, get hour() { return hour; }, sun, hemi, uNight };
}

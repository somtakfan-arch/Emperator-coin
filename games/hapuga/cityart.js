// Картинка города: свет и время суток, текстуры земли, процедурные фасады, деревья, фонари.
// Фасады рисует шейдер: окна, кирпич, карнизы и витрины считаются по метрам стены,
// поэтому дом любого размера выглядит правильно и всё здание рисуется одним мешем на кусок.

const FACADE_GLSL = /* glsl */ `
float fh1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn1(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fh1(i), fh1(i + vec2(1.0, 0.0)), f.x), mix(fh1(i + vec2(0.0, 1.0)), fh1(i + vec2(1.0, 1.0)), f.x), f.y);
}
// кладка настоящего размера: швы и разнобой кирпичей гаснут вдали, чтобы не рябило
vec3 brickC(vec3 c, float u, float v, float sd, float bh, float bl, vec3 mort, float var, float fwv) {
  float by = v / bh, row = floor(by);
  float bx = u / bl + 0.5 * mod(row, 2.0);
  float far = smoothstep(0.2, 0.5, fwv / bh);
  vec3 b = c * (1.0 + var * (fh1(vec2(floor(bx), row) + sd) - 0.5) * (1.0 - far));
  float m = (fract(by) < 0.16 || fract(bx) < 0.045) ? 1.0 : 0.0;
  return mix(b, mort, m * 0.6 * (1.0 - far)) * mix(1.0, 0.96, far);
}
// стекло: отражает небо, ночью часть окон светится
void glassW(inout vec3 col, inout vec3 em, inout float gl, float bi, float fi, float sd, float v, float H) {
  float h = fh1(vec2(bi + sd * 3.1, fi + sd));
  vec3 sky = mix(uSkyLo, uSkyHi, clamp(v / max(H, 1.0), 0.0, 1.0) * 0.6 + h * 0.25);
  col = sky * 0.8; gl = 0.6; em = vec3(0.0);
  float litP = mix(0.05, 0.42, uNight);
  if (h < litP) {
    vec3 warm = mix(vec3(1.0, 0.78, 0.45), vec3(0.75, 0.85, 1.0), step(0.8, fh1(vec2(fi, bi + sd))));
    em = warm * (0.04 + uNight * 0.55) * (0.5 + 0.5 * h);
    col = mix(col, warm * 0.35, 0.5 * uNight);
  }
}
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
        if (pu < 0.7 || wy < 0.63 || wy > 2.42 || abs(k - 0.5) * 2.3 < 0.03) { col = white; em = vec3(0.0); gl = 0.0; }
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
  if (shopF && vv < fh && !edge) {
    float yt = fh - 0.06, sw = fu * bw, se = (1.0 - fu) * bw;
    bool door = nb > 1.5 && mod(bi + sd, 4.0) < 0.5;
    vec3 fr = vec3(0.16, 0.17, 0.18);
    if (vv > yt - 0.68) { col = vv > yt - 0.1 ? mix(wall, white, 0.4) : fr * 1.3; return; }
    if (!door && vv < 0.42) { col = vec3(0.37, 0.36, 0.35) * (0.92 + 0.08 * fh1(vec2(floor(u / 0.9), sd))); if (vv > 0.38) col *= 1.2; return; }
    if (sw < 0.1 || se < 0.1 || abs(vv - (yt - 1.02)) < 0.035 || (door && (abs(fu - 0.5) * bw < 0.03 || vv < 0.06))) { col = fr; return; }
    float h = fh1(vec2(bi + sd, 31.0));
    col = mix(uSkyLo, uSkyHi, 0.35) * 0.42 + vec3(0.05); gl = 0.75;
    em = mix(vec3(1.0, 0.74, 0.46), vec3(0.92, 0.86, 0.74), h * h) * (0.05 + uNight * 0.3) * (0.55 + 0.45 * h);
    if (door) { em *= 0.6; if (abs(fu - 0.5) * bw < 0.12 && vv > 0.95 && vv < 1.15) col = vec3(0.75); }
    else if ((fract(vv / 0.5) < 0.12 || fract(u / 1.3) < 0.08) && vv < yt - 1.1 && h > 0.25) { col *= 0.55; em *= 0.45; }   // стеллажи в глубине
    return;
  }
  vec3 c = wall;
  float a0 = 0.3, a1 = 0.7, b0 = 0.26, b1 = 0.8, tr = 0.72, rev = 0.14;
  int arch = 0;                       // 1 — полукруглый верх, 2 — лучковый
  vec3 frameC = white;
  bool mullV = true, boarded = false;
  float hb = fh1(vec2(bi + sd, sd * 0.37));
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
    if (vv < 0.75) c = vec3(0.45, 0.44, 0.43) * (0.9 + 0.1 * fh1(floor(vec2(u / 1.2, vv / 0.4)) + sd));
  } else if (st == 11) {
    c = brickC(wall, u, vv, sd, 0.077, 0.25, vec3(0.74, 0.7, 0.64), 0.3, fwv);
    a0 = 0.32; a1 = 0.68; b0 = 0.2; b1 = 0.8; arch = 2;
    if (fi > 0.5 && fv * fh < 0.2) c = white * (fv * fh < 0.05 ? 0.8 : 0.97);
    float pu = min(fu, 1.0 - fu) * bw;
    if (pu < 0.2 && mod(bi, 3.0) < 0.5 && vv < top) c *= 0.88;
    if (vv >= top) { float e = vv - top; c = e < 0.3 ? c * (fract(u / 0.36) < 0.5 ? 1.0 : 0.68) : white * 0.95; }
    if (vv < 0.7) c = vec3(0.4, 0.39, 0.38);
  } else if (st == 12) {
    vec3 maroon = vec3(0.42, 0.13, 0.12);
    c = brickC(wall, u, vv, sd, 0.08, 0.25, wall * 0.9, 0.1, fwv);
    gl = 0.12;
    a0 = 0.18; a1 = 0.82; b0 = 0.2; b1 = 0.84; tr = 0.74;
    float y = fv * fh, pu = min(fu, 1.0 - fu) * bw;
    if ((y > b1 * fh + 0.06 && y < b1 * fh + 0.42) || (y > b0 * fh - 0.32 && y < b0 * fh - 0.06)) c = brickC(maroon, u, vv, sd, 0.08, 0.25, maroon * 0.8, 0.2, fwv);
    if (pu < 0.14 && fv > b0 && fv < b1) c = maroon * 1.1;
    if (vv >= top) { float e = vv - top; c = e < 0.4 ? maroon : white * (fract(u / 0.3) < 0.5 ? 1.0 : 0.85); }
    if (vv < 0.7) c = vec3(0.45, 0.42, 0.4);
  } else if (st == 13 || st == 19) {
    if (st == 13) c = brickC(wall, u, vv, sd, 0.077, 0.25, mix(wall, vec3(0.72), 0.5), 0.2, fwv);
    else {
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
        col = c; return;
      }
      if (glz && fu > 0.07 && fu < 0.93 && fv < 0.95) {
        glassW(col, em, gl, bi, fi, sd, vv, H);
        float gx = fract((fu - 0.07) * bw / 0.62);
        if (gx < 0.06 || fv > 0.92 || abs(fv - 0.7) * fh < 0.03) { col = vec3(0.92, 0.92, 0.9); em = vec3(0.0); gl = 0.0; }
        return;
      }
      if (fu > 0.18 && fu < 0.46 && fv > 0.02 && fv < 0.78) { a0 = 0.18; a1 = 0.46; b0 = 0.02; mullV = false; }
      else { a0 = 0.52; a1 = 0.78; }
      if (fv > 0.93) c *= 0.75;
    }
    float dxm = max(a0 - fu, fu - a1) * bw, dyt = (fv - b1) * fh, dyb = (b0 - fv) * fh;
    if (winOK && dxm < 0.1 && dyt > 0.0 && dyt < 0.16) c = st == 13 ? vec3(0.66, 0.65, 0.62) : c * 0.9;
    if (winOK && dxm < 0.06 && dyb > 0.0 && dyb < 0.05) c = vec3(0.55, 0.56, 0.58);
    if (vv >= top) c = (st == 13 ? c * (fract(u / 0.25) < 0.5 ? 0.9 : 0.75) : wall * 0.9);
    if (vv < 0.6) c = vec3(0.5, 0.49, 0.47);
  } else if (st == 14) {
    c = brickC(wall, u, vv, sd, 0.077, 0.25, wall * 0.86, 0.12, fwv);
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
          if (fract(u / 0.7) < 0.07 || y < 1.05) { col = vec3(0.92, 0.92, 0.9); em = vec3(0.0); gl = 0.0; }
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
    if (vv < 0.6) c = vec3(0.5, 0.49, 0.47);
  } else if (st == 15) {
    float n = vn1(vec2(u, vv) * 0.35 + sd);
    c = wall * (0.82 + 0.25 * n);
    if (vn1(vec2(u, vv) * 0.9 + sd * 3.0) > 0.72) c = brickC(vec3(0.55, 0.3, 0.24), u, vv, sd, 0.077, 0.25, vec3(0.6), 0.3, fwv);
    c *= 1.0 - 0.2 * smoothstep(0.45, 1.0, vn1(vec2(u * 2.2, vv * 0.22) + sd));
    a0 = 0.3; a1 = 0.7; b0 = 0.24; b1 = 0.8; boarded = true;
    if (vv >= top) c = wall * (vv < top + 0.25 ? 0.72 : 0.92);
    if (vv < 0.6) c = vec3(0.4, 0.39, 0.37);
  } else if (st == 16 || st == 17) {
    if (st == 16) {
      float row = floor(vv / 0.6), py = fract(vv / 0.6), px = fract(u / 1.2 + 0.5 * mod(row, 2.0));
      c = wall * (0.94 + 0.1 * fh1(vec2(floor(u / 1.2 + 0.5 * mod(row, 2.0)), row) + sd));
      float fade = 1.0 - smoothstep(0.08, 0.3, fwv / 0.6);
      if (py < 0.03 || px < 0.012) c = mix(c, c * 0.72, fade);
      a0 = 0.12; a1 = 0.88; b0 = 0.06; b1 = 0.88;
    } else {
      c = brickC(wall, u, vv, sd, 0.06, 0.25, vec3(0.3, 0.27, 0.25), 0.4, fwv);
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
      return;
    }
    glassW(col, em, gl, bi, fi, sd, vv, H);
    bool frame = fx < 0.06 || fy < 0.06;
    bool mull = (mullV && abs(fu - 0.5) * bw < 0.03) || (tr < 1.5 && abs(fv - (b0 + (b1 - b0) * tr)) * fh < 0.03);
    if (st == 12) { float t3 = fract((fu - a0) / (a1 - a0) * 3.0); if (min(t3, 1.0 - t3) * (a1 - a0) * bw / 3.0 < 0.03) mull = true; }
    if (frame || mull) { col = frameC; em = vec3(0.0); gl = 0.0; }
    else if ((b1 - fv) * fh < rev || (fu - a0) * bw < rev * 0.6) { col *= 0.55; em *= 0.6; }
    return;
  }
  // обрамление окон
  if (winOK) {
    float dxm = max(a0 - fu, fu - a1) * bw, dyt = (fv - b1) * fh, dyb = (b0 - fv) * fh;
    if (st == 10) {
      if (fi > 0.5) {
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
// u — метры вдоль стены, v — высота над землёй, Wd — длина стены, Hs — верх здания, base — низ, fhO — высота этажа (0 — по стилю)
void facade(inout vec3 col, inout vec3 em, inout float gl, vec3 n, float u, float vabs, float Wd, float Hs, vec2 rp, float re, float base, float fhO, bool poly) {
  int st = int(vFac.x + 0.5);
  float gfl = floor(vFac.y + 0.5), sd = floor(vFac.z + 0.5);
  vec3 wall = col;
  if (n.y > 0.5) {
    if (poly) { col = col * (0.82 + 0.3 * fh1(floor(rp * 1.1) + sd)); return; }
    col = mix(vec3(0.29, 0.29, 0.3), vec3(0.38, 0.37, 0.35), fh1(floor(rp * 1.3) + sd));
    if (re < 0.45) col = wall * 0.85;
    return;
  }
  if (n.y < -0.5) { col *= 0.4; return; }
  if (st >= 10) { facadeX(col, em, gl, u, vabs, Wd, Hs, fhO, st, sd, wall, gfl > 0.5 && gfl < 1.5 && base < 0.1); col *= 0.72 + 0.28 * smoothstep(0.0, 1.5, vabs); return; }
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
  float nb = max(1.0, floor(Wd / bay + 0.3));
  float bw = Wd / nb;
  float bi = floor(u / bw), fu = fract(u / bw);
  float fi = floor(vv / fh), fv = fract(vv / fh);
  float topBand = H - (st == 4 ? 0.3 : (st == 2 || st == 5) ? 1.2 : 0.8);
  bool edge = st != 4 && st != 7 && (u < 0.45 || u > Wd - 0.45);
  // стена
  if (st == 1 || st == 6 || (st == 9 && fi < 0.5)) {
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
    if (fv < 0.03 || fract(u / (bw * 2.0)) < 0.012) col = wall * 0.8;
  } else if (st == 2 || st == 5) {
    if (fi < 0.5 && fract(vv / 0.6) < 0.08) col = wall * 0.75;
    if (fv < 0.07 && mod(fi, 3.0) < 0.5) col = wall * 1.15;
    if (st == 5 && (fu < 0.07 || fu > 0.93)) col = wall * 1.12;
  } else if (st == 3) {
    if (fv < wy0 || fv > wy1) col = mix(wall, vec3(0.2, 0.21, 0.23), 0.3);
  } else if (st == 7) {
    if (fu < 0.18 || fu > 0.82) col = wall * 1.1;
  }
  if (v > topBand) { col = wall * ((st == 2 || st == 5) ? 1.18 : 0.9); edge = true; }
  else if (edge) col = (st == 1 || st == 6) ? col * 0.92 : wall * 1.06;
  // первый этаж: витрины или тёмный цоколь
  bool shop = gfl > 0.5 && gfl < 1.5 && fi < 0.5 && base < 0.1;
  bool dark = gfl > 1.5 && fi < 0.5 && base < 0.1;
  if (dark) col = wall * 0.55 * (0.9 + 0.1 * fh1(floor(vec2(u, vv) * 2.0)));
  float a0 = wx, a1 = 1.0 - wx, b0 = wy0, b1 = wy1;
  if (shop) { a0 = 0.05; a1 = 0.95; b0 = 0.06; b1 = 0.74; }
  if (dark) { b0 = 0.45; b1 = 0.8; }
  bool inW = !edge && fu > a0 && fu < a1 && fv > b0 && fv < b1 && v < topBand;
  if (st == 4) inW = v < topBand && v > 0.3;
  if (inW && (st == 5 || st == 8) && !shop) {
    float dx = (fu - 0.5) / (0.5 - a0), dy = (fv - (b1 - 0.1)) / 0.1;
    if (fv > b1 - 0.1 && dx * dx + dy * dy > 1.0) inW = false;
  }
  if (shop && fv > 0.78 && fv < 0.95 && !edge) {
    vec3 sc = vec3(fh1(vec2(bi, sd)), fh1(vec2(sd, bi + 3.0)), fh1(vec2(bi + 7.0, sd + 1.0)));
    col = mix(vec3(0.15), sc, 0.8);
    em = col * (0.1 + uNight * 0.5);
    return;
  }
  if (st == 8 && !inW && fv > b0 && fv < b1 && ((fu > a0 - 0.12 && fu < a0) || (fu < a1 + 0.12 && fu > a1))) col = vec3(0.18, 0.32, 0.26);
  // московская отделка: наличники, сандрики над окнами, подоконники, межэтажные карнизы, руст, водостоки
  bool classic = (st == 2 || st == 5 || st == 1 || st == 0) && !shop && !dark;
  if (!inW && classic && v < topBand && !edge) {
    float tw = (st == 0 || st == 1) ? 0.0 : 0.1 / bw;   // ширина наличника в долях пролёта
    float th = 0.1 / fh;
    bool sideTrim = fv > b0 && fv < b1 && ((fu > a0 - tw && fu < a0) || (fu < a1 + tw && fu > a1));
    bool topTrim = fu > a0 - tw && fu < a1 + tw && fv > b1 && fv < b1 + th;
    bool sandrik = st != 0 && st != 1 && fu > a0 - tw - 0.06 / bw && fu < a1 + tw + 0.06 / bw && fv > b1 + th && fv < b1 + th + 0.12 / fh;
    bool sandShadow = st != 0 && st != 1 && fu > a0 - tw && fu < a1 + tw && fv > b1 + th + 0.12 / fh && fv < b1 + th + 0.2 / fh;
    bool sill = fu > a0 - tw - 0.04 / bw && fu < a1 + tw + 0.04 / bw && fv < b0 && fv > b0 - 0.07 / fh;
    bool sillShadow = fu > a0 - tw && fu < a1 + tw && fv < b0 - 0.07 / fh && fv > b0 - 0.2 / fh;
    vec3 trim = mix(wall, vec3(0.93, 0.91, 0.86), st == 5 || st == 2 ? 0.75 : 0.25);
    if (sideTrim || topTrim) col = trim;
    if (sandrik) col = trim * 1.04;
    if (sill) col = (st == 0 || st == 1) ? vec3(0.62, 0.62, 0.6) : trim;
    if (sandShadow || sillShadow) col *= 0.72;
    // карниз между этажами и тень под ним
    if ((st == 2 || st == 5) && fi > 0.5) {
      if (fv < 0.05) col = mix(col, trim, 0.8);
      else if (fv < 0.09) col *= 0.8;
    }
    // руст первого этажа
    if ((st == 2 || st == 5) && fi < 0.5 && vv > 0.35) {
      float ry = fract(vv / 0.42), rx = fract(u / 1.1 + 0.5 * mod(floor(vv / 0.42), 2.0));
      if (ry < 0.07) col *= 0.7; else if (rx < 0.02) col *= 0.78;
    }
    // цоколь
    if (vv < 0.55 && base < 0.1) col = mix(col, vec3(0.42, 0.41, 0.4), 0.75);
  }
  // водосточные трубы у углов
  if ((st == 2 || st == 5 || st == 1 || st == 8) && base < 0.1 && Wd > 8.0 && v < topBand) {
    float pu = min(abs(u - 0.75), abs(u - (Wd - 0.75)));
    if (pu < 0.07) col = mix(vec3(0.5, 0.52, 0.54), vec3(0.3, 0.32, 0.34), smoothstep(0.0, 0.07, pu));
    else if (pu < 0.11) col *= 0.82;
  }
  // карниз под крышей: светлая полка, ниже сухарики и тень
  if ((st == 2 || st == 5) && v > topBand - 0.5 && v <= topBand) {
    col = mix(wall, vec3(0.92, 0.9, 0.85), 0.6) * (fract(u / 0.32) < 0.5 ? 1.0 : 0.82);
    if (v < topBand - 0.36) col *= 0.7;
  }
  if (inW) {
    float frame = min(min(fu - a0, a1 - fu) * bw, min(fv - b0, b1 - fv) * fh);
    bool curtain = st == 4 || st == 7;
    float tran = b0 + (b1 - b0) * 0.7;
    bool mull = st == 4 ? (fract(u / 1.6) < 0.035 || fract(vv / fh) < 0.05) : (!shop && (abs(fu - 0.5) * bw < 0.035 || abs(fv - tran) * fh < 0.035));
    float h = fh1(vec2(bi + sd * 3.1, fi + sd));
    vec3 sky = mix(uSkyLo, uSkyHi, clamp(v / max(H, 1.0), 0.0, 1.0) * 0.6 + h * 0.25);
    col = curtain ? mix(sky, wall * 0.55, 0.35) : sky * 0.8;
    gl = curtain ? 1.0 : 0.6;
    float litP = mix(0.05, 0.42, uNight);
    if (shop) { col = vec3(0.35, 0.3, 0.22); em = vec3(1.0, 0.82, 0.55) * (0.18 + uNight * 0.6); gl = 0.3; }
    else if (h < litP) {
      vec3 warm = mix(vec3(1.0, 0.78, 0.45), vec3(0.75, 0.85, 1.0), step(0.8, fh1(vec2(fi, bi + sd))));
      em = warm * (0.04 + uNight * 0.55) * (0.5 + 0.5 * h);
      col = mix(col, warm * 0.35, 0.5 * uNight);
    }
    // откос: стекло утоплено в стену, сверху и слева на нём тень
    if (!curtain && !shop && frame >= 0.07) {
      float rv = (b1 - fv) * fh, ru = (fu - a0) * bw;
      if (rv < 0.16 || ru < 0.1) { col *= 0.55; em *= 0.6; }
    }
    if (frame < 0.07 || mull) { col = curtain ? vec3(0.25, 0.27, 0.3) : (st == 0 || st == 3 || st == 7 ? vec3(0.88, 0.89, 0.9) : vec3(0.95, 0.93, 0.88)); em = vec3(0.0); gl = 0.0; }
  } else if (fv < b0 && fv > b0 - 0.05 && fu > a0 && fu < a1 && !edge && !shop && st != 4 && st != 3) {
    col *= 0.7;
  }
  if (st == 0 && !shop && fi > 0.5 && mod(bi, 2.0) < 0.5 && fu > a0 - 0.08 && fu < a1 + 0.08 && fv < b0 + 0.02 && v < topBand) col = wall * 1.12;
  col *= 0.72 + 0.28 * smoothstep(0.0, 1.5, vabs);
}
`;

export function createArt(THREE, renderer, scene) {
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

  const MAT = {
    asphalt: std({ map: asphalt, roughness: 0.95 }),
    walk: std({ map: tiles, roughness: 0.92 }),
    grass: std({ map: grass, roughness: 1 }),
    forest: std({ map: grass, color: "#c8dcc0", roughness: 1 }),
    dryGrass: std({ map: grass, color: "#e6dca8", roughness: 1 }),
    darkGrass: std({ map: grass, color: "#a8c49a", roughness: 1 }),
    plaza: std({ map: cobble, roughness: 0.85 }),
    path: std({ map: gravel, roughness: 1 }),
    water: std({ map: water, roughness: 0.15, metalness: 0.1, emissive: "#0c1c1e", emissiveIntensity: 0.3 }),
    rail: std({ color: "#c7c1b5" }), line: std({ color: "#f1e7c8", roughness: 0.7 }), zebra: std({ color: "#f4f1ea", roughness: 0.7 }),
    stone: std({ color: "#c9c1b0" }), granite: std({ color: "#8d8a86", roughness: 0.6 }), wall: std({ color: "#b3433a" }),
    spire: std({ color: "#2f6b4a" }), gold: std({ color: "#e8b93a", metalness: 0.8, roughness: 0.3 }),
    bronze: std({ color: "#6b5a3a", metalness: 0.7, roughness: 0.45 }),
    white: std({ color: "#f1ece2" }), bench: std({ color: "#8a5a3c" }), fence: std({ color: "#7a5236" }),
    iron: std({ color: "#25272c", metalness: 0.6, roughness: 0.5 }), hedge: std({ color: "#3f7a38", roughness: 1 }),
    door: std({ color: "#4a2f1f" }), trunk: std({ color: "#5a4030" }), birch: std({ color: "#e8e4dc" }),
    crown: std({ color: "#ffffff", flatShading: true }), booth: std({ color: "#2a2d34" }),
    fountain: std({ color: "#5ab8de", emissive: "#1d6f8f", emissiveIntensity: 0.35, roughness: 0.1 }),
    pool: std({ color: "#3fc1e0", emissive: "#13708a", emissiveIntensity: 0.4, roughness: 0.08 }),
    paving: std({ color: "#b8aea0", roughness: 0.9 }), rubber: std({ color: "#c0504d", roughness: 1 }), court: std({ color: "#3f7fbf", roughness: 0.9 }),
    red: std({ color: "#c8352e" }), yellow: std({ color: "#f2c230" }), blue: std({ color: "#2f6fd6" }),
    glass: std({ color: "#28333f", roughness: 0.1, metalness: 0.6 }),
    pole: std({ color: "#2e3036", metalness: 0.6, roughness: 0.45 }),
    lamp: std({ color: "#fff3d6", emissive: "#ffd08a", emissiveIntensity: 0.2 }),
    pool2: new THREE.MeshBasicMaterial({ color: "#ffb860", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }),
    flower: [std({ color: "#e0456a" }), std({ color: "#f2c230" }), std({ color: "#f4f1ea" }), std({ color: "#9a5ad9" }), std({ color: "#ff7a2f" })],
  };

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

  const uNight = { value: 0 }, uSkyLo = { value: new THREE.Color("#22303e") }, uSkyHi = { value: new THREE.Color("#7f9fbf") };
  const C3 = (h) => new THREE.Color(h);
  const lerpC = (a, b, t) => a.clone().lerp(b, t);
  const KEYS = [
    // час, небо, туман, солнце, его сила, полусвет сверху, снизу, сила, отражение в окнах
    [0, "#16203a", "#b4c2ff", 0.85, "#7486c0", "#3c3a44", 1.3, "#0b1018"],
    [5, "#1c2540", "#b4c2ff", 0.8, "#7486c0", "#3c3a44", 1.3, "#141c28"],
    [6.5, "#f0a27a", "#ffb37a", 1.4, "#ffd2b0", "#4a4038", 0.9, "#6a5a5a"],
    [9, "#bcd6ee", "#fff1dc", 2.5, "#d6e6ff", "#5a4e40", 0.95, "#7f9fbf"],
    [16, "#c3d9ee", "#fff1dc", 2.5, "#d6e6ff", "#5a4e40", 0.95, "#7f9fbf"],
    [19, "#f0a27a", "#ffb07a", 1.5, "#ffd0b0", "#4a4038", 0.85, "#6a5a5a"],
    [20.5, "#2c2c48", "#b4c2ff", 0.85, "#7480b4", "#3c3a44", 1.25, "#1a2030"],
    [24, "#16203a", "#b4c2ff", 0.85, "#7486c0", "#3c3a44", 1.3, "#0b1018"],
  ];
  let hour = 12, night = 0;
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
    uSkyHi.value.copy(lerpC(C3(a[7]), C3(b[7]), t)).lerp(sky, 0.3);
    uSkyLo.value.copy(uSkyHi.value).multiplyScalar(0.35);
    // солнце идёт с востока на запад, ночью светит луна с другой стороны
    const day = hour >= 6 && hour < 20.5;
    const ang = day ? ((hour - 6) / 14.5) * Math.PI : ((hour < 6 ? hour + 24 : hour) - 20.5) / 9.5 * Math.PI;
    const el = Math.max(0.35, Math.sin(ang));
    sun.position.set(cx - Math.cos(ang) * 40, 22 + el * 38, cz + 16);
    sun.target.position.set(cx, 0, cz);
    const dayF = hour < 5 || hour > 21 ? 0 : hour < 7 ? (hour - 5) / 2 : hour > 19 ? (21 - hour) / 2 : 1;
    night = 1 - Math.max(0, Math.min(1, dayF));
    uNight.value = night;
    renderer.toneMappingExposure = 1 + night * 0.3;
    MAT.lamp.emissiveIntensity = 0.2 + night * 5;
    MAT.pool2.opacity = night * 0.55;
  }

  // ───────── фасады ─────────
  function facadeMaterial(cutU) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0 });
    m.customProgramCacheKey = () => "facade-v5";
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCut = cutU; sh.uniforms.uNight = uNight; sh.uniforms.uSkyLo = uSkyLo; sh.uniforms.uSkyHi = uSkyHi;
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
uniform vec3 uCut; uniform float uNight; uniform vec3 uSkyLo; uniform vec3 uSkyHi;
varying vec4 vFac; varying vec3 vFP; varying vec3 vFN; varying vec3 vFS; varying vec3 vCutP;
${FACADE_GLSL}`)
        .replace("void main() {", `void main() {
vec3 cutD = vCutP - uCut;
if (cutD.z > 1.5 && abs(cutD.x) < 13.0 && vCutP.y > cutD.z * uCut.y + 0.8) discard;
vec3 facEm = vec3(0.0); float facGlass = 0.0;`)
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
  facade(diffuseColor.rgb, facEm, facGlass, n, u, vabs, Wd, base + vFS.y, rp, e, base, 0.0, false);
}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.12, facGlass);`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.35, facGlass);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += facEm;`);
    };
    return m;
  }
  // фасады настоящих зданий: стены из многоугольников, у каждой вершины метры вдоль стены и высота
  function facadePolyMaterial(cutU) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0, vertexColors: true });
    m.customProgramCacheKey = () => "facade-poly-v4";
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCut = cutU; sh.uniforms.uNight = uNight; sh.uniforms.uSkyLo = uSkyLo; sh.uniforms.uSkyHi = uSkyHi;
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
uniform vec3 uCut; uniform float uNight; uniform vec3 uSkyLo; uniform vec3 uSkyHi;
varying vec4 vFac; varying vec4 vW; varying vec3 vFN; varying vec3 vCutP;
${FACADE_GLSL}`)
        .replace("void main() {", `void main() {
vec3 cutD = vCutP - uCut;
if (uCut.z > -9e8 && cutD.z > 1.5 && abs(cutD.x) < 13.0 && vCutP.y > cutD.z * uCut.y + 0.8) discard;
vec3 facEm = vec3(0.0); float facGlass = 0.0;`)
        .replace("#include <color_fragment>", `#include <color_fragment>
facade(diffuseColor.rgb, facEm, facGlass, normalize(vFN), vW.x, vW.y, vW.z, vW.w, vCutP.xz, 99.0, 0.0, vFac.w, true);`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.12, facGlass);`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.35, facGlass);`)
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
  const at = (g, x, y, z, s = 1, sy = s) => g.scale(s, sy, s).translate(x, y, z);
  const TREES = [
    { trunk: new THREE.CylinderGeometry(0.13, 0.2, 2.2, 5, 1, true).translate(0, 1.1, 0), tm: MAT.trunk,
      crown: merge([at(new THREE.IcosahedronGeometry(1.35, 0), 0, 3.1, 0), at(new THREE.IcosahedronGeometry(1, 0), 0.7, 3.9, 0.3), at(new THREE.IcosahedronGeometry(0.95, 0), -0.6, 3.6, -0.4)]),
      greens: ["#4f8f3f", "#5f9e45", "#447f3a", "#6aa84a", "#3f7a35"] },
    { trunk: new THREE.CylinderGeometry(0.12, 0.18, 1.2, 5, 1, true).translate(0, 0.6, 0), tm: MAT.trunk,
      crown: merge([at(new THREE.ConeGeometry(1.6, 2.6, 7), 0, 2.2, 0), at(new THREE.ConeGeometry(1.25, 2.2, 7), 0, 3.6, 0), at(new THREE.ConeGeometry(0.85, 1.8, 6), 0, 4.8, 0)]),
      greens: ["#2f5a35", "#2a4f30", "#365f3a", "#294a2e"] },
    { trunk: new THREE.CylinderGeometry(0.1, 0.14, 3.2, 5, 1, true).translate(0, 1.6, 0), tm: MAT.birch,
      crown: merge([at(new THREE.IcosahedronGeometry(1, 0), 0, 3.6, 0, 1, 1.4), at(new THREE.IcosahedronGeometry(0.7, 0), 0.5, 4.6, 0.2)]),
      greens: ["#8cbf3f", "#7fb04a", "#9ccf55", "#e0b33a"] },
    { trunk: new THREE.CylinderGeometry(0.12, 0.18, 1.6, 5, 1, true).translate(0, 0.8, 0), tm: MAT.trunk,
      crown: merge([at(new THREE.IcosahedronGeometry(1, 0), 0, 4.2, 0, 1, 3)]),
      greens: ["#4f8a3f", "#5a9445", "#3d7a3a"] },
  ];
  for (const t of TREES) t.crown.computeVertexNormals();

  return { MAT, setTime, facadeMaterial, facadePolyMaterial, cutMaterial, TREES, get night() { return night; }, get hour() { return hour; }, sun, hemi, uNight };
}

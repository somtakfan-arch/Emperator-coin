// Кто куда сдвинулся с прошлого кадра. Сглаживание по времени ищет прошлую картинку по глубине: город стоит, и он ложится точно.
// А люди и машины едут сами, и без подсказки их рисунок рассыпался бы на квадраты. На каждого надеваем невидимую коробку: точка внутри
// неё едет вместе с коробкой. У тех, кто рядом, коробка своя на каждой кости, поэтому и руки с ногами остаются чёткими.
const BODY = [ // кость, до какой кости тянется, запас по бокам
  ["hips", "spine", 0.2, 0.15, 0.17], ["spine", "chest", 0.2, 0.12, 0.17], ["chest", "neck", 0.24, 0.12, 0.19], ["head", null, 0.13, 0.2, 0.16],
  ["legL", "shinL", 0.12, 0.05, 0.13], ["legR", "shinR", 0.12, 0.05, 0.13], ["shinL", "footL", 0.1, 0.04, 0.11], ["shinR", "footR", 0.1, 0.04, 0.11], ["footL", "toeL", 0.08, 0.08, 0.1], ["footR", "toeR", 0.08, 0.08, 0.1],
  ["armL", "foreL", 0.1, 0.05, 0.1], ["armR", "foreR", 0.1, 0.05, 0.1], ["foreL", "handL", 0.085, 0.05, 0.085], ["foreR", "handR", 0.085, 0.05, 0.085], ["handL", null, 0.1, 0.12, 0.1], ["handR", null, 0.12, 0.14, 0.12],
];
export function createFlow(THREE, MAX = 320) {
  const M4 = () => ({ value: new THREE.Matrix4() }), geo = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(2, 2, 2), data = new Float32Array(MAX * 24), buf = new THREE.InstancedInterleavedBuffer(data, 24, 1); buf.setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(box.index); geo.setAttribute("position", box.attributes.position); ["a0", "a1", "a2", "b0", "b1", "b2"].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { d: { value: null }, uVP: M4(), iVP: M4(), pVP: M4(), px: { value: new THREE.Vector2() }, jit: { value: new THREE.Vector2() } },
    vertexShader: `attribute vec4 a0, a1, a2, b0, b1, b2; uniform mat4 uVP; flat varying vec4 i0, i1, i2, q0, q1, q2;
void main() { mat4 A = transpose(mat4(a0, a1, a2, vec4(0.0, 0.0, 0.0, 1.0))), I = transpose(inverse(A)); i0 = I[0]; i1 = I[1]; i2 = I[2]; q0 = b0; q1 = b1; q2 = b2; gl_Position = uVP * (A * vec4(position, 1.0)); }`,
    fragmentShader: `uniform highp sampler2D d; uniform mat4 iVP, pVP; uniform vec2 px, jit; flat varying vec4 i0, i1, i2, q0, q1, q2;
void main() {
  vec2 u = (gl_FragCoord.xy + jit) * px; vec4 w = iVP * vec4(u * 2.0 - 1.0, texelFetch(d, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0, 1.0); w /= w.w; vec4 l = vec4(dot(i0, w), dot(i1, w), dot(i2, w), 1.0);
  if (max(abs(l.x), max(abs(l.y), abs(l.z))) > 1.0) discard; vec4 p = pVP * vec4(dot(q0, l), dot(q1, l), dot(q2, l), 1.0); gl_FragColor = vec4(u - (p.xy / p.w * 0.5 + 0.5), 1.0, 1.0);
}` });
  const mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene(); mesh.frustumCulled = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  let n = 0, tick = 1; const E = [0, 0, 0], A = new THREE.Matrix4(), was = new WeakMap();
  // M — где вещь сейчас, B — её коробка в собственных осях, key — чья она: по нему находим, где коробка была кадр назад
  function put(M, B, key) {
    if (n >= MAX) return; const e = A.multiplyMatrices(M, B).elements, o = n * 24; let k = was.get(key); if (!k) was.set(key, (k = { t: 0, m: new Float64Array(12) })); const m = k.m, old = k.t === tick - 1;
    for (let r = 0; r < 3; r++) { const i = o + r * 4, j = r * 4; for (let c = 0; c < 4; c++) { const v = e[c * 4 + r], s = c === 3 ? E[r] : 0; data[i + c] = v - s; data[i + 12 + c] = (old ? m[j + c] : v) - s; m[j + c] = v; } }
    // прыжок через полгорода — не движение, а новое место
    if (old && Math.abs(data[o + 3] - data[o + 15]) + Math.abs(data[o + 11] - data[o + 23]) > 6) for (let r = 0; r < 12; r++) data[o + 12 + r] = data[o + r]; k.t = tick; n++;
  }
  const boxOf = (cx, cy, cz, hx, hy, hz) => new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion(), new THREE.Vector3(hx, hy, hz));
  const MAN = boxOf(0, 0.98, 0, 0.42, 0.93, 0.42), PACK = boxOf(0, 0.0, 0.26, 0.32, 0.42, 0.24), cars = new WeakMap(), Y = new THREE.Vector3(0, 1, 0), up = new THREE.Vector3();
  // коробки костей считаем один раз на человека: они тянутся вдоль кости
  function bodyOf(h) {
    if (h.flow) return h.flow; const by = Object.fromEntries(h.bones.map((b) => [b.name, b])), L = []; for (const [a, to, rx, ry, rz] of BODY) { const b = by[a]; if (!b) continue; const v = to && by[to] ? by[to].position : null, l = v ? v.length() : 0, q = new THREE.Quaternion(); if (v && l > 0.02) q.setFromUnitVectors(Y, up.copy(v).divideScalar(l)); L.push([b, new THREE.Matrix4().compose(v ? new THREE.Vector3().copy(v).multiplyScalar(0.5) : new THREE.Vector3(0, a === "head" ? 0.1 : -0.06, 0), q, new THREE.Vector3(rx, l / 2 + ry, rz))]); }
    return (h.flow = L);
  }
  // ствол в руках: коробка по его же размеру, иначе на бегу край автомата шёл лесенкой
  const gunBox = new WeakMap(), inv = new THREE.Matrix4(), bb = new THREE.Box3(), one = new THREE.Box3(), bc = new THREE.Vector3(), bs = new THREE.Vector3();
  function gun(q) {
    let B = gunBox.get(q.g); if (!B) { inv.copy(q.g.matrixWorld).invert(); bb.makeEmpty(); q.g.traverse((o) => { if (!o.isMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bb.union(one.copy(o.geometry.boundingBox).applyMatrix4(A.multiplyMatrices(inv, o.matrixWorld))); }); if (bb.isEmpty()) return; bb.getCenter(bc); bb.getSize(bs); gunBox.set(q.g, (B = boxOf(bc.x, bc.y, bc.z, bs.x / 2 + 0.03, bs.y / 2 + 0.03, bs.z / 2 + 0.04))); }
    put(q.g.matrixWorld, B, q.g);
  }
  const at = new THREE.Matrix4(), res = { scene, mesh, mat, get n() { return n; },
    begin(eye) { n = 0; tick++; E[0] = eye.x; E[1] = eye.y; E[2] = eye.z; },
    rig(h, close) { if (!close) { put(h.root.matrixWorld, MAN, h); return; } if (h.bag) put(h.chest.matrixWorld, PACK, h.bag); if (h.held?.g?.parent && h.held.g.visible) gun(h.held); for (const [b, B] of bodyOf(h)) put(b.matrixWorld, B, b); },
    man(p) { const s = Math.sin(p.dir), c = Math.cos(p.dir), e = at.elements; e[0] = c; e[2] = -s; e[8] = s; e[10] = c; e[12] = p.x; e[13] = p.y || 0; e[14] = p.z; put(at, MAN, p); },
    car(c, D, top) { let B = cars.get(c.g); if (!B) cars.set(c.g, (B = boxOf(0, top / 2 + 0.09, 0, D.W / 2 + 0.14, top / 2 + 0.05, D.L / 2 + 0.16))); put(c.g.matrixWorld, B, c.g); },
    end() { geo.instanceCount = n; if (n) { buf.clearUpdateRanges(); buf.addUpdateRange(0, n * 24); buf.needsUpdate = true; } },
  };
  return res;
}

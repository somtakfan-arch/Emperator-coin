// Сборщик мелочей: всё из одного материала складывается в один меш, чтобы не плодить вызовы отрисовки.
// Развёртка у коробов в метрах, поэтому доска и профлист везде настоящего размера.
export function batcher(THREE) {
  const bat = new Map(), F = new THREE.Matrix4(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), p3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const v = new THREE.Vector3(), n3 = new THREE.Vector3(), nm = new THREE.Matrix3(), c3 = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  function boxG(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) u.setXY(f * 4 + i, u.getX(f * 4 + i) * s[f][0], u.getY(f * 4 + i) * s[f][1]);
    return g;
  }
  function push(mat, geo, col) {
    let b = bat.get(mat); if (!b) bat.set(mat, (b = { p: [], n: [], u: [], c: [] }));
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    nm.getNormalMatrix(m4); c3.set(col || "#ffffff");
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); n3.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); b.p.push(v.x, v.y, v.z); b.n.push(n3.x, n3.y, n3.z); b.u.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); if (mat.vertexColors) b.c.push(c3.r, c3.g, c3.b); }
  }
  const B = {
    // дальше всё ставится относительно этой точки
    at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { F.compose(p3.set(x, y, z), q4.setFromEuler(e4.set(rx, ry, rz, "YXZ")), one); return B; },
    // куда попадёт точка: для лампочек и стен
    pt(x, y, z) { v.set(x, y, z).applyMatrix4(F); return [v.x, v.y, v.z]; },
    put(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, col) { m4.compose(p3.set(x, y, z), q4.setFromEuler(e4.set(rx, ry, rz, "XYZ")), one).premultiply(F); push(mat, geo, col); return B; },
    box: (mat, w, h, d, x, y, z, rx, ry, rz, col) => B.put(mat, boxG(w, h, d), x, y, z, rx, ry, rz, col),
    cyl: (mat, r0, r1, h, x, y, z, rx, ry, rz, seg = 10, col) => B.put(mat, new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, rx, ry, rz, col),
    // балка между двумя точками
    beam(mat, a, b, t = 0.05, seg = 6, col) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 1e-3; m4.compose(p3.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q4.setFromUnitVectors(up, d.divideScalar(L)), one).premultiply(F); push(mat, new THREE.CylinderGeometry(t, t, L, seg), col); return B; },
    // верёвка или провод по точкам
    rope(mat, pts, r = 0.02, n = 10, seg = 6, col) { return B.put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, seg), 0, 0, 0, 0, 0, 0, col); },
    // плоская фигура по точкам, развёртка в метрах; depth > 0 — толщина
    shape(mat, pts, x, y, z, rx, ry, rz, depth = 0, col) { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))); return B.put(mat, depth ? new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }) : new THREE.ShapeGeometry(s), x, y, z, rx, ry, rz, col); },
    // собрать меши и сложить в группу
    flush(to, own) {
      for (const [m, b] of bat) {
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(b.u, 2)); if (b.c.length) g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3));
        g.computeBoundingSphere(); const q = new THREE.Mesh(g, m); q.castShadow = !m.isMeshBasicMaterial && !m.transparent; q.receiveShadow = true; to.add(q); own?.push(g);
      }
      bat.clear(); B.at(); return to;
    },
  };
  return B;
}

// картинка на холсте, сразу текстурой
export function canvasTex(THREE, w, h, f, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

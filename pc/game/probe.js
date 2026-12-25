// Живые отражения: улица вокруг героя снимается в кубик по одной грани за раз, лак и стёкла машин отражают её, а не общую картинку.
// U — общие uniform-ы материалов: через них кубик видят окна, лужи и вода
import { envKit } from "./envkit.js";
export function createProbe(THREE, renderer, scene, U, size = 256) {
  const kit = envKit(THREE, renderer), cube = kit.cubeRT(size), cc = new THREE.CubeCamera(0.6, 420, cube); let out = null, face = 0, n = 0, full = false;
  const LAYER = 1; for (const c of cc.children) { c.layers.set(LAYER); }
  // Грань сначала снимаем в плоскую картинку, а в кубик переносим без битых точек: одна такая расползается по уменьшенным копиям,
  // и все машины вокруг становятся чёрными
  const flat = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType }), lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ name: "ProbeCopy", uniforms: { t: { value: flat.texture } }, vertexShader: "varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "varying vec2 u; uniform sampler2D t; void main() { vec3 c = texture2D(t, u).rgb; gl_FragColor = vec4(c.r > -999.0 && c.g > -999.0 && c.b > -999.0 ? clamp(c, 0.0, 200.0) : vec3(0.0), 1.0); }", depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })); sheet.frustumCulled = false;
  const mark = (o) => o.traverse((q) => { if (!q.userData.direct) q.layers.enable(LAYER); });
  // pos — откуда смотреть; force снимает все шесть граней сразу (первый кадр, телепорт)
  function update(pos, force = false) {
    if (cc.coordinateSystem !== renderer.coordinateSystem) { cc.coordinateSystem = renderer.coordinateSystem; cc.updateCoordinateSystem(); }
    if (!force && full && n++ % api.every) return; const rt = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; U.tPr.value = null; U.uPr.value = 0; // сам себя кубик не отражает
    const S = api.sight; if (face === 0 || force) { cc.position.copy(pos); cc.updateMatrixWorld(true); S?.reflect(cc.position); }
    for (let k = force ? 6 : 1; k > 0; k--) { renderer.setRenderTarget(flat); renderer.clear(); if (S) S.pass = 3; renderer.render(scene, cc.children[face]); if (S) S.pass = 0; renderer.setRenderTarget(cube, face); renderer.render(sheet, lens); face = (face + 1) % 6; if (face === 0) { full = true; out = kit.fill(cube.texture, size, out); } }
    renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = auto; renderer.toneMapping = tm; use(true);
  }
  const use = (v) => { const y = v && full; U.tPr.value = y ? cube.texture : null; U.uPr.value = y ? 1 : 0; };
  const api = { update, use, mark, LAYER, cube, cc, sight: null, every: 3, // через сколько кадров снимать следующую грань: в машине чаще, пешком реже
    sheet: [sheet, lens], get tex() { return full ? out?.texture || null : null; } }; return api;
}

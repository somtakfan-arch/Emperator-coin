// Размытые отражения для лака, стекла и металла. Раскладка та же, что у three.js (PMREM), а заполняем её сами: берём готовые
// уменьшенные копии кубика и пять точек вокруг. Размыватель three.js на Windows собирается десятки секунд: DirectX разворачивает
// его цикл в огромный код, и при первом запуске игра стояла. Заодно обновление отражений стало в несколько раз дешевле.
const KITS = new WeakMap();
const FS = `varying vec3 vOutputDirection; uniform samplerCube t; uniform float lod, sp;
void main() {
  vec3 d = normalize(vOutputDirection), a = normalize(abs(d.y) < 0.9 ? cross(d, vec3(0.0, 1.0, 0.0)) : cross(d, vec3(1.0, 0.0, 0.0))), b = cross(d, a);
  vec3 c = textureLod(t, d, lod).rgb;
  if (sp > 0.0) c = c * 0.24 + (textureLod(t, d + a * sp, lod).rgb + textureLod(t, d - a * sp, lod).rgb + textureLod(t, d + b * sp, lod).rgb + textureLod(t, d - b * sp, lod).rgb) * 0.19;
  gl_FragColor = vec4(c.r > -999.0 && c.g > -999.0 && c.b > -999.0 ? min(c, vec3(60.0)) : vec3(0.0), 1.0);
}`;
export function envKit(THREE, renderer) {
  let K = KITS.get(renderer); if (K) return K; const SIG = [0.125, 0.215, 0.35, 0.446, 0.526, 0.582], pm = new Map(), cam = new THREE.OrthographicCamera(); let mat = null;
  // layout: плоскости и размеры уровней берём у генератора three.js, сам он ничего не рисует
  const plan = (size) => { let g = pm.get(size); if (!g) { g = new THREE.PMREMGenerator(renderer); g._setSize(size); pm.set(size, g); } return g; };
  const cubeRT = (size) => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  // из кубика с уменьшенными копиями в раскладку для материалов; out можно отдать прошлый
  function fill(tex, size, out = null) {
    const g = plan(size), made = !out; if (made) out = g._allocateTargets(); if (!mat) mat = new THREE.ShaderMaterial({ name: "EnvFill", uniforms: { t: { value: null }, lod: { value: 0 }, sp: { value: 0 } }, vertexShader: g._blurMaterial.vertexShader, fragmentShader: FS, blending: THREE.NoBlending, depthTest: false, depthWrite: false });
    const rt = renderer.getRenderTarget(), ac = renderer.autoClear, tm = renderer.toneMapping, sh = renderer.shadowMap.autoUpdate, top = Math.log2(size), q = new THREE.Mesh(g._lodPlanes[0], mat); renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; mat.uniforms.t.value = tex;
    g._lodPlanes.forEach((plane, i) => { const s = g._sizeLods[i], k = i - (g._lodMax - 4), x = k > 0 ? 3 * s * k : 0, y = 4 * (g._cubeSize - s), sg = k > 0 ? SIG[k - 1] : 0; out.viewport.set(x, y, 3 * s, 2 * s); out.scissor.set(x, y, 3 * s, 2 * s); mat.uniforms.lod.value = k > 0 ? Math.min(top, Math.log2(size * sg * 1.3)) : i; mat.uniforms.sp.value = sg * 0.95; q.geometry = plane; renderer.setRenderTarget(out); renderer.render(q, cam); });
    renderer.setRenderTarget(rt); renderer.autoClear = ac; renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = sh; return out;
  }
  // из картинки-панорамы и из сцены
  function fromPano(t, size = 256) { const c = cubeRT(size).fromEquirectangularTexture(renderer, t), o = fill(c.texture, size); c.dispose(); return o; }
  function fromScene(sc, near = 0.1, far = 100, size = 256) { const c = cubeRT(size), cc = new THREE.CubeCamera(near, far, c), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.update(renderer, sc); renderer.toneMapping = tm; const o = fill(c.texture, size); c.dispose(); return o; }
  K = { fill, fromPano, fromScene, cubeRT }; KITS.set(renderer, K); return K;
}

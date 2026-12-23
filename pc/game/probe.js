// Живые отражения: улица вокруг героя снимается в кубик по одной грани за раз, лак и стёкла машин отражают её, а не общую картинку.
export function createProbe(THREE, renderer, scene, size = 256) {
  const cube = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), cc = new THREE.CubeCamera(0.6, 420, cube), pm = new THREE.PMREMGenerator(renderer); let out = null, face = 0, n = 0, full = false;
  const LAYER = 1; for (const c of cc.children) { c.layers.set(LAYER); }
  const mark = (o) => o.traverse((q) => q.layers.enable(LAYER));
  // pos — откуда смотреть; force снимает все шесть граней сразу (первый кадр, телепорт)
  function update(pos, force = false) {
    if (cc.coordinateSystem !== renderer.coordinateSystem) { cc.coordinateSystem = renderer.coordinateSystem; cc.updateCoordinateSystem(); }
    const every = 3; if (!force && full && n++ % every) return; const rt = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping;
    if (face === 0 || force) { cc.position.copy(pos); cc.updateMatrixWorld(true); }
    for (let k = force ? 6 : 1; k > 0; k--) { renderer.setRenderTarget(cube, face); renderer.clear(); renderer.render(scene, cc.children[face]); face = (face + 1) % 6; if (face === 0) { full = true; out = pm.fromCubemap(cube.texture, out); } }
    renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = auto; renderer.toneMapping = tm;
  }
  return { update, mark, LAYER, get tex() { return full ? out?.texture || null : null; } };
}

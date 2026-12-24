// Живые отражения: улица вокруг героя снимается в кубик по одной грани за раз, лак и стёкла машин отражают её, а не общую картинку.
// U — общие uniform-ы материалов: через них кубик видят окна, лужи и вода
import { envKit } from "./envkit.js";
export function createProbe(THREE, renderer, scene, U, size = 256) {
  const kit = envKit(THREE, renderer), cube = kit.cubeRT(size), cc = new THREE.CubeCamera(0.6, 420, cube); let out = null, face = 0, n = 0, full = false;
  const LAYER = 1; for (const c of cc.children) { c.layers.set(LAYER); }
  const mark = (o) => o.traverse((q) => q.layers.enable(LAYER));
  // pos — откуда смотреть; force снимает все шесть граней сразу (первый кадр, телепорт)
  function update(pos, force = false) {
    if (cc.coordinateSystem !== renderer.coordinateSystem) { cc.coordinateSystem = renderer.coordinateSystem; cc.updateCoordinateSystem(); }
    const every = 3; if (!force && full && n++ % every) return; const rt = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; U.tPr.value = null; U.uPr.value = 0; // сам себя кубик не отражает
    if (face === 0 || force) { cc.position.copy(pos); cc.updateMatrixWorld(true); }
    for (let k = force ? 6 : 1; k > 0; k--) { renderer.setRenderTarget(cube, face); renderer.clear(); renderer.render(scene, cc.children[face]); face = (face + 1) % 6; if (face === 0) { full = true; out = kit.fill(cube.texture, size, out); } }
    renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = auto; renderer.toneMapping = tm; use(true);
  }
  const use = (v) => { const y = v && full; U.tPr.value = y ? cube.texture : null; U.uPr.value = y ? 1 : 0; };
  return { update, use, mark, LAYER, get tex() { return full ? out?.texture || null : null; } };
}

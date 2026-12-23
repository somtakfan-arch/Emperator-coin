// Настоящие дома Москвы из Google Photorealistic 3D Tiles. Включается в настройках телефона.
// Нужен ключ Google Maps Platform с включённым Map Tiles API (google-key.js). Без ключа режим недоступен.
// Свои дома, земля и деревья на это время прячутся, а люди, машины и точки остаются.
const LIB = "https://esm.sh/3d-tiles-renderer@0.5.5";
const DRACO = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";
const DEG = Math.PI / 180;

export async function createGoogle3D(THREE, { scene, camera, renderer, key, lat0, lon0 }) {
  const [{ TilesRenderer }, threePlugins, corePlugins, { DRACOLoader }] = await Promise.all([
    import(`${LIB}/three?external=three`),
    import(`${LIB}/three/plugins?external=three`),
    import(`${LIB}/core/plugins?external=three`),
    import("three/addons/loaders/DRACOLoader.js"),
  ]);
  const plugins = { ...corePlugins, ...threePlugins };
  const { GoogleCloudAuthPlugin, GLTFExtensionsPlugin, ReorientationPlugin, TileCompressionPlugin } = plugins;
  const tiles = new TilesRenderer();
  tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: true }));
  const draco = new DRACOLoader().setDecoderPath(DRACO);
  tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
  if (TileCompressionPlugin) tiles.registerPlugin(new TileCompressionPlugin());
  // центр игры (Красная площадь) становится началом координат, вверх по Y.
  // Высоту земли потом подгоняем лучом, поэтому здесь примерная (земля + геоид).
  tiles.registerPlugin(new ReorientationPlugin({ lat: lat0 * DEG, lon: lon0 * DEG, height: 160, recenter: true }));
  tiles.errorTarget = 14;
  tiles.lruCache.minSize = 300; tiles.lruCache.maxSize = 900;
  tiles.setCamera(camera);
  tiles.setResolutionFromRenderer(camera, renderer);
  // в игре x — восток, z — юг; ReorientationPlugin кладёт север в -Z, это совпадает
  const holder = new THREE.Group();
  holder.add(tiles.group);
  scene.add(holder);

  let night = 0, lit = 1;
  const tint = (m) => { if (m.material?.color) m.material.color.setScalar(lit); if (m.material) m.material.fog = true; };
  tiles.addEventListener("load-model", ({ scene: s }) => s.traverse(tint));

  // подгонка высоты: луч вниз в точке игрока, земля Google должна оказаться на нуле
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  let fixT = 0, fixed = false;
  function fitGround(px, pz) {
    ray.set(new THREE.Vector3(px, 400, pz), down);
    ray.far = 900;
    const hit = ray.intersectObject(tiles.group, true)[0];
    if (!hit) return;
    // крыша под игроком не годится: берём только если попали низко или ещё ни разу не мерили
    const y = hit.point.y;
    if (!fixed || Math.abs(y) < 6) {
      holder.position.y -= fixed ? y * 0.3 : y;
      fixed = true;
    }
  }

  let on = true;
  function update(px, pz, nightK, dt) {
    if (!on) return;
    camera.updateMatrixWorld();
    tiles.setResolutionFromRenderer(camera, renderer);
    tiles.update();
    const want = 1 - nightK * 0.72;
    if (Math.abs(want - lit) > 0.02) { lit = want; tiles.group.traverse(tint); }
    night = nightK;
    fixT -= dt;
    if (fixT <= 0) { fixT = fixed ? 2 : 0.3; fitGround(px, pz); }
  }
  function attributions() {
    const out = [];
    try { for (const a of tiles.getAttributions()) if (a.value) out.push(String(a.value)); } catch {}
    return out.join("; ");
  }
  function setOn(v) { on = v; holder.visible = v; }
  function dispose() { scene.remove(holder); tiles.dispose(); draco.dispose(); }
  return { update, setOn, dispose, attributions, get loading() { return tiles.stats?.downloading || 0; } };
}

// Белые ромбики над тем, с чем можно что-то сделать: дверь, багажник, касса, паркомат, лежачий.
// Точки собираются заново каждый кадр: add(x, y, z), потом flush перед отрисовкой. Один вызов отрисовки.
const N = 32;

export function createDots(X) {
  const { THREE } = X, pos = new Float32Array(N * 3), al = new Float32Array(N), geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("aA", new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage)); geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { px: { value: 14 } },
    vertexShader: "attribute float aA; varying float vA; uniform float px; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = px * (0.72 + 0.28 * aA); }",
    fragmentShader: "varying float vA; void main() { vec2 q = abs(gl_PointCoord - 0.5) * 2.0; float d = q.x + q.y; if (d > 0.98) discard; gl_FragColor = vec4(mix(vec3(0.02), vec3(0.92), smoothstep(0.72, 0.56, d)), vA * smoothstep(0.98, 0.86, d)); }",
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 50;
  let n = 0;
  // far: с какого расстояния точку видно, к краю она бледнеет
  function add(x, y, z, d, far = 22) { if (n >= N || d > far) return; pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; al[n] = Math.min(1, (far - d) / (far * 0.35)); n++; }
  return {
    add, begin() { n = 0; },
    flush(scene, renderer, show) {
      if (pts.parent !== scene) scene.add(pts);
      pts.visible = show && n > 0; if (!pts.visible) return;
      mat.uniforms.px.value = 13 * renderer.getPixelRatio(); geo.setDrawRange(0, n); geo.attributes.position.needsUpdate = geo.attributes.aA.needsUpdate = true;
    },
    count: () => n,
  };
}

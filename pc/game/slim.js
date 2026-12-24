// Упрощённые копии моделей для дальних планов и теней: точки те же, треугольников меньше (meshoptimizer, MIT).
import { MeshoptSimplifier as S } from "/vendor/meshoptimizer/meshopt_simplifier.js";
await S.ready;

// pos: точки подряд x, y, z. Возвращает новый список треугольников, не больше n (если форма позволяет)
export function slimIndex(ix, pos, n, err = 0.05) {
  const I = ix instanceof Uint32Array ? ix : new Uint32Array(ix), want = Math.max(3, Math.floor(n) * 3); if (I.length <= want) return I;
  let [r] = S.simplify(I, pos, 3, want, err, ["Prune"]); // сначала бережно: швы картинки целы
  if (r.length > want * 1.35) [r] = S.simplify(I, pos, 3, want, err * 2, ["Prune", "Permissive"]);
  if (r.length > want * 1.8) { const [q] = S.simplifySloppy(I, pos, 3, null, want, 0.25); if (q.length > want * 0.3) r = q; }
  return r;
}
// геометрия three.js целиком: точки общие со старой, список треугольников свой. Группы (кожа и волосы) упрощаются отдельно
export function slim(THREE, geo, share, err) {
  const P = geo.attributes.position, pos = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
  const all = geo.index ? geo.index.array : Uint32Array.from({ length: P.count }, (_, i) => i), G = geo.groups.length ? geo.groups : [{ start: 0, count: all.length, materialIndex: 0 }], out = new THREE.BufferGeometry(), parts = []; let at = 0;
  for (const g of G) { const r = slimIndex(Uint32Array.from(all.subarray(g.start, g.start + g.count)), pos, (g.count / 3) * share, err); parts.push(r); if (geo.groups.length) out.addGroup(at, r.length, g.materialIndex); at += r.length; }
  const ix = new (P.count > 65535 ? Uint32Array : Uint16Array)(at); let o = 0; for (const r of parts) { ix.set(r, o); o += r.length; }
  for (const k in geo.attributes) out.setAttribute(k, geo.attributes[k]); out.setIndex(new THREE.BufferAttribute(ix, 1)); out.boundingBox = geo.boundingBox; out.boundingSphere = geo.boundingSphere; return out;
}

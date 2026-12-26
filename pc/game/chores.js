// Тяжёлая работа по кусочкам: кварталы, вывески, модели машин и прохожих, картинки в видеопамять. Каждое дело — генератор:
// поработал пару миллисекунд, отдал кадр. Раньше такое делалось целиком за один кадр, и на ходу игра дёргалась.

// довести генератор до конца сразу: когда ждать нельзя (телепорт, магазин за затемнением)
export const finish = (it) => { let r; do r = it.next(); while (!r.done); return r.value; };

export function createChores() {
  let L = [], n = 0, last = 0, steps = 0, top = [0, ""]; const slow = []; // самые долгие шаги: по ним видно, что ещё стоит порезать
  // rank: меньше — раньше. key не даёт поставить одно дело дважды
  function add(key, rank, it, done = null) { if (L.some((j) => j.key === key)) return null; const j = { key, rank, it, done, n: n++ }; L.push(j); return j; }
  const has = (key) => L.some((j) => j.key === key);
  function drop(test) { L = L.filter((j) => { const off = typeof test === "function" ? test(j) : j.key === test; if (off) j.it.return?.(); return !off; }); }
  function step(j) {
    const t = performance.now(); let r; steps++; try { r = j.it.next(); } catch (e) { console.error("[hapuga] дело не вышло:", j.key, e); r = { done: true, bad: true }; }
    const ms = performance.now() - t; if (ms > top[0]) top = [ms, j.key.split(" ")[0] + " " + (r.value && !r.done ? r.value : "")]; if (ms > 3) { slow.push([+ms.toFixed(1), j.key, r.done ? "конец" : r.value || ""]); if (slow.length > 400) slow.splice(0, 200); }
    if (r.done) { L = L.filter((q) => q !== j); if (!r.bad) j.done?.(r.value); } return r.done;
  }
  const next = () => { let b = null; for (const j of L) if (!b || j.rank < b.rank || (j.rank === b.rank && j.n < b.n)) b = j; return b; };
  // ms — сколько можно потратить в этом кадре. Дела с рангом выше limit не трогаем: им ещё не время
  function run(ms, limit = 99) { const t = performance.now(); let k = 0; top = [0, ""]; for (;;) { const j = next(); if (!j || j.rank > limit) break; step(j); k++; if (performance.now() - t >= ms) break; } last = performance.now() - t; return k; }
  // сделать прямо сейчас, не дожидаясь очереди
  function now(key) { const j = L.find((q) => q.key === key); if (j) while (!step(j)); return !!j; }
  return { add, has, drop, run, now, slow, get left() { return L.length; }, get last() { return last; }, get steps() { return steps; }, get top() { return top; }, // самый долгий шаг в этом кадре
    list: () => L.map((j) => j.key) };
}

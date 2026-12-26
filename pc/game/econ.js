// Своё дело и деньги: ночной клуб, свой бренд, хаты под ремонт, аукцион
// конфиската, биржа, сезонный пропуск, репутация в районах и пацаны на районах.

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pickR = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MIN = 60000;

export const TICKERS = [
  { id: "DVZH", name: "Движ Ивент", p0: 120, vol: 0.022, text: "концерты и парады" },
  { id: "BANK", name: "Столичный Банк", p0: 260, vol: 0.012, text: "падает от громких ограблений" },
  { id: "TRNS", name: "МосТранс", p0: 85, vol: 0.016, text: "пробки и погода" },
  { id: "SHAU", name: "Шаурма Групп", p0: 42, vol: 0.026, text: "растёт в непогоду" },
  { id: "CITY", name: "Сити Девелопмент", p0: 310, vol: 0.018, text: "стройка и квартиры" },
  { id: "HPGA", name: "Хапуга Холдинг", p0: 12, vol: 0.055, text: "мем-акция, качает" },
];
const BOY_NAMES = ["Лёха Шнурок", "Тёма Кеды", "Санёк Борзый", "Витёк Тихий", "Гоша Пятак", "Димон Карман", "Колян Шустрый", "Серый", "Малой", "Жека Рыжий"];
const STREETS = ["Марксистская", "Большая Ордынка", "Пятницкая", "Покровка", "Маросейка", "Сретенка", "Мясницкая", "Остоженка", "Пречистенка", "Малая Бронная", "Спиридоновка", "Бауманская", "Таганская", "Земляной Вал", "Новослободская", "Долгоруковская"];
const SEASON_LVLS = 30, SEASON_XP = 500;

export function createEcon(X) {
  const { THREE, scene, G, P, C, api, fmt, save } = X;
  const life = () => X.life;
  const level = () => life()?.level() || 1;
  const dist = (a) => Math.hypot(a.x - P.x, a.z - P.z);
  const at = (lat, lon) => { const [x, z] = G.fromLatLon(lat, lon); return { x, z }; };
  const now0 = Date.now();

  // ═════════ репутация в районах ═════════
  C.rep = C.rep || {};
  const repOf = (did) => C.rep[did] || 0;
  function rep(v, did) {
    did = did || X.districtAt(P.x, P.z).id;
    C.rep[did] = clamp(repOf(did) + v, -100, 100);
  }
  const repTag = (did) => { const r = repOf(did); return r >= 40 ? "свой" : r <= -40 ? "чужак" : ""; };
  const witnessChance = () => { const r = repOf(X.districtAt(P.x, P.z).id); return 0.55 * (r >= 40 ? 0.3 : r <= -40 ? 1.5 : 1); };
  const repMul = (did) => 1 + repOf(did) / 500;

  // ═════════ ночной клуб ═════════
  C.club = C.club || { owned: false, dj: 1, strict: false, till: 0, fame: 0, last: Date.now() };
  const CLUB = { name: "Клуб «Подвал»", price: 250000, lvl: 5, ...at(55.75695, 37.63605) };
  (() => { const ne = G.nearestEdge(CLUB.x, CLUB.z, X.walkRoad, 120); if (ne) { const p = G.along(ne.e, ne.s); CLUB.x = p.x; CLUB.z = p.z; CLUB.dx = p.dx; CLUB.dz = p.dz; } })();
  const clubRate = () => 900 * C.club.dj * (C.club.strict ? 1.25 : 1) * (1 + C.club.fame / 100) * repMul("kitay"); // в минуту ночью
  const nightNow = () => { const h = X.gameHour(); return h >= 22 || h < 6; };
  // пока тебя не было: ночь — треть суток
  if (C.club.owned) { const away = Math.min(12 * 60, (Date.now() - (C.club.last || Date.now())) / MIN); C.club.till += Math.round(away / 3 * clubRate()); }
  C.club.last = Date.now();
  let clubSign = null;
  function buildSign() {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.8), new THREE.MeshBasicMaterial({ map: X.labelTex("Подвал", "#7b4dff"), side: THREE.DoubleSide, toneMapped: false }));
    m.position.y = 3.6; g.add(m);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.2), new THREE.MeshStandardMaterial({ color: 0x16171b, emissive: 0x7b4dff, emissiveIntensity: 0.3 }));
    door.position.y = 1.2; g.add(door);
    g.position.set(CLUB.x, 0, CLUB.z); g.rotation.y = Math.atan2(CLUB.dx || 1, CLUB.dz || 0);
    scene.add(g);
    return g;
  }
  let queue = [];
  function updClub(dt, near) {
    if (!clubSign) clubSign = buildSign();
    const d = dist(CLUB);
    if (C.club.owned && nightNow()) C.club.till += clubRate() * dt / 60;
    C.club.last = Date.now();
    // ночью очередь у входа
    const k = X.crowd?.ext;
    const want = k && nightNow() && d < 160 ? (C.club.owned ? 10 + C.club.dj * 3 : 8) : 0;
    while (queue.length < want) {
      const p = k.alloc({ kind: "queue" });
      if (!p) break;
      const i = queue.length, dx = CLUB.dx || 1, dz = CLUB.dz || 0;
      p.x = CLUB.x + dx * (1.6 + i * 0.75) + rnd(-0.15, 0.15); p.z = CLUB.z + dz * (1.6 + i * 0.75) + rnd(-0.15, 0.15);
      p.dir = Math.atan2(dx, dz); p.mode = pickR(["stand", "phone", "talk", "dance"]); p.energy = 0.3;
      queue.push(p);
    }
    while (queue.length > want) k?.release(queue.pop());
    if (!P.car && d < 4) near(d, { label: C.club.owned ? "Твой клуб" : "Клуб «Подвал»", fn: openClub });
  }
  function openClub() {
    const c = C.club;
    if (!c.owned) {
      X.dialog({ title: CLUB.name, text: `Подвал в Китай-городе на 400 человек. Работает ночью с 22 до 6, деньги капают и когда тебя нет. Цена ${fmt(CLUB.price)}${level() < CLUB.lvl ? `, нужен ${CLUB.lvl} уровень` : ""}.`, options: [
        { label: `Купить за ${fmt(CLUB.price)}`, main: true, disabled: level() < CLUB.lvl || X.money() < CLUB.price, fn: () => { if (!X.pay(CLUB.price)) return; c.owned = true; c.last = Date.now(); api.sfx.big(); X.news?.("В Китай-городе у клуба «Подвал» новый хозяин"); X.closeDialog(); api.persist(); openClub(); } },
        { label: "Уйти", fn: () => X.closeDialog() },
      ] });
      return;
    }
    const opts = [
      { label: `Забрать кассу ${fmt(c.till)}`, main: true, disabled: c.till < 1, fn: () => { C.cash += Math.floor(c.till); c.till = 0; api.sfx.big(); api.persist(); X.closeDialog(); openClub(); } },
      { label: c.dj >= 5 ? "Диджей лучший в Москве" : `Диджей получше: ${fmt(20000 * c.dj)}`, disabled: c.dj >= 5 || X.money() < 20000 * c.dj, fn: () => { if (!X.pay(20000 * c.dj)) return; c.dj++; api.sfx.coin(); api.persist(); X.closeDialog(); openClub(); } },
      { label: c.strict ? "Фейсконтроль: жёсткий" : "Фейсконтроль: пускаем всех", sub: c.strict ? "меньше народу, дороже чек" : "сделать жёстче: +25% к кассе", fn: () => { c.strict = !c.strict; api.persist(); X.closeDialog(); openClub(); } },
      { label: "Вечеринка за 15 000", sub: "реклама у блогеров: слава +10", disabled: X.money() < 15000 || c.fame >= 100, fn: () => { if (!X.pay(15000)) return; c.fame = Math.min(100, c.fame + 10); X.news?.("В «Подвале» в Китай-городе вечеринка, очередь на квартал"); api.sfx.big(); api.persist(); X.closeDialog(); openClub(); } },
      { label: "Выйти", fn: () => X.closeDialog() },
    ];
    X.dialog({ title: "Твой клуб «Подвал»", text: `Диджей ${c.dj} из 5, слава ${c.fame}. Ночью приносит ${fmt(clubRate())} в минуту. ${nightNow() ? "Сейчас ночь, клуб работает." : "Днём закрыто, откроется в 22:00."}`, options: opts });
  }

  // ═════════ свой бренд ═════════
  C.brand = C.brand || null;
  const BRAND_PRICE = 150000;
  const BRAND_COLORS = [0xff3fa4, 0x7b4dff, 0x3fd6cf, 0xffd23f, 0x9fe04a, 0xff7a2f, 0xf4f1ea, 0x16171b];
  function openBrand(name, color) {
    if (C.brand) return false;
    if (level() < 5) { api.toast("Свой бренд с 5 уровня", 1400); return false; }
    if (!X.pay(BRAND_PRICE)) return false;
    C.brand = { name: name || "HAPUGA", color: color ?? BRAND_COLORS[0], sold: 0, stock: 0, till: 0, last: Date.now() };
    X.news?.(`Новый московский бренд одежды: ${C.brand.name}`);
    api.sfx.big(); api.persist(); syncBrand(); X.ads?.();
    return true;
  }
  function batch() {
    if (!C.brand) return false;
    if (!X.pay(10000)) return false;
    C.brand.stock += 250; api.sfx.coin(); api.persist();
    return true;
  }
  const brandShare = () => (C.brand ? Math.min(0.22, C.brand.sold / 15000) : 0);
  function collectBrand() { if (!C.brand) return 0; const v = Math.floor(C.brand.till); C.brand.till = 0; C.cash += v; api.sfx.big(); api.persist(); syncBrand(); return v; }
  function syncBrand() { X.crowd?.ext?.setBrand(C.brand ? { name: C.brand.name, color: C.brand.color, share: Math.max(0.02, brandShare()) } : null); }
  function updBrand(dtMin) {
    const b = C.brand;
    if (!b || b.stock <= 0) return;
    const n = Math.min(b.stock, (3 + b.sold / 400) * dtMin);
    b.stock -= n; b.sold += n; b.till += n * 70;
  }
  if (C.brand) { const away = Math.min(8 * 60, (Date.now() - C.brand.last) / MIN); updBrand(away); C.brand.last = Date.now(); }

  // ═════════ хаты под ремонт ═════════
  C.flips = C.flips || { offers: [], own: [], at: 0 };
  const DIST_W = { kremlin: 2.2, tverskaya: 1.8, patriki: 2, arbat: 1.6, khamovniki: 1.7, yakimanka: 2.4, zamosk: 1.2, taganka: 0.9, basman: 1.1, chistye: 1.4, meshchansky: 1, presnya: 1.4, kitay: 1.5, city: 2.5 };
  function refreshFlips() {
    const F = C.flips;
    if (Date.now() - F.at < 20 * MIN && F.offers.length) return;
    F.at = Date.now();
    const ids = Object.keys(DIST_W);
    F.offers = Array.from({ length: 4 }, () => {
      const did = pickR(ids), w = DIST_W[did];
      const price = Math.round(rnd(60000, 140000) * w / 1000) * 1000;
      return { id: Math.random().toString(36).slice(2, 8), did, name: `${pickR(STREETS)}, ${rndi(2, 60)}, кв. ${rndi(3, 140)}`, price, state: pickR(["после бабушки", "после пожара", "убитая коммуналка", "голый бетон", "после потопа"]) };
    });
  }
  function buyFlip(id) {
    const F = C.flips, o = F.offers.find((x) => x.id === id);
    if (!o || !X.pay(o.price)) return false;
    F.offers = F.offers.filter((x) => x !== o);
    F.own.push({ ...o, reno: 0, readyAt: 0 });
    api.sfx.coin(); api.persist();
    return true;
  }
  function renoFlip(id) {
    const f = C.flips.own.find((x) => x.id === id);
    if (!f || f.reno) return false;
    const cost = Math.round(f.price * 0.3);
    if (!X.pay(cost)) return false;
    f.reno = 1; f.readyAt = Date.now() + 6 * MIN; api.sfx.coin(); api.persist();
    return true;
  }
  const flipValue = (f) => Math.round(f.price * (f.reno === 2 ? (f.mul || (f.mul = rnd(1.4, 1.65))) : 0.92));
  function sellFlip(id) {
    const F = C.flips, f = F.own.find((x) => x.id === id);
    if (!f || f.reno === 1) return 0;
    const v = flipValue(f);
    save.coins += v; F.own = F.own.filter((x) => x !== f);
    api.sfx.big(); api.persist();
    X.news?.(`Продана квартира: ${f.name}`);
    return v;
  }
  function updFlips() { for (const f of C.flips.own) if (f.reno === 1 && Date.now() >= f.readyAt) { f.reno = 2; api.toast(`Ремонт готов: ${f.name}. Можно продавать`, 2200); X.news?.(`Бригада закончила ремонт: ${f.name}`); } }

  // ═════════ аукцион конфиската ═════════
  C.auc = C.auc || { lots: [], at: 0 };
  function refreshAuc() {
    const A = C.auc;
    if (A.lots.some((l) => l.endAt > Date.now()) && A.lots.length) return;
    // закрыть старые
    for (const l of A.lots) settleLot(l);
    A.at = Date.now();
    const pool = X.RIDES.filter((r) => r.price >= 5000);
    A.lots = Array.from({ length: 3 }, (_, i) => {
      const r = pickR(pool);
      return { id: r.id + i + Date.now() % 1000, ride: r.id, name: r.name, price: r.price, bid: Math.round(r.price * 0.4 / 100) * 100, me: false, endAt: Date.now() + (4 + i * 2) * MIN, cap: Math.round(r.price * rnd(0.6, 0.95)), nextAi: Date.now() + rnd(8000, 20000), done: false };
    });
    api.persist();
  }
  function settleLot(l) {
    if (l.done) return;
    l.done = true;
    if (!l.me) return;
    if (X.pay(l.bid)) {
      if (!C.garage.includes(l.ride)) C.garage.push(l.ride);
      api.sfx.big(); X.say("Аукцион", `«${l.name}» твоя за ${fmt(l.bid)}. Стоит в гараже`);
      X.news?.(`На аукционе конфиската «${l.name}» ушла за ${fmt(l.bid)}`);
    } else api.toast(`Не хватило денег выкупить «${l.name}»`, 1800);
  }
  function bidLot(id) {
    const l = C.auc.lots.find((x) => x.id === id);
    if (!l || l.done || l.endAt < Date.now()) return false;
    if (C.garage.includes(l.ride)) { api.toast("Такая уже есть в гараже", 1400); return false; }
    if (life() && level() < life().carLevel(l.price)) { api.toast(`На такую тачку нужен ${life().carLevel(l.price)} уровень`, 1400); return false; }
    const nb = Math.round(l.bid * 1.06 / 100) * 100;
    if (X.money() < nb) { api.toast("Денег на ставку не хватает", 1400); return false; }
    l.bid = nb; l.me = true; l.nextAi = Date.now() + rnd(6000, 16000);
    if (l.endAt - Date.now() < 30000) l.endAt = Date.now() + 30000; // антиснайпер
    api.sfx.coin(); api.persist();
    return true;
  }
  function updAuc() {
    const t = Date.now();
    for (const l of C.auc.lots) {
      if (l.done) continue;
      if (t >= l.endAt) { settleLot(l); continue; }
      if (t >= l.nextAi && l.bid * 1.05 < l.cap) { l.bid = Math.round(l.bid * rnd(1.04, 1.09) / 100) * 100; if (l.me) api.toast(`Тебя перебили на «${l.name}»: ${fmt(l.bid)}`, 1600); l.me = false; l.nextAi = t + rnd(9000, 26000); }
    }
    if (C.auc.lots.every((l) => l.done) || !C.auc.lots.length) refreshAuc();
  }

  // ═════════ биржа ═════════
  C.stocks = C.stocks || { p: {}, h: {}, own: {}, avg: {}, t: Date.now() };
  const S = C.stocks;
  for (const T of TICKERS) { if (!S.p[T.id]) S.p[T.id] = T.p0; if (!S.h[T.id]) S.h[T.id] = [S.p[T.id]]; S.own[T.id] = S.own[T.id] || 0; }
  const shock = {}; // разовые толчки от событий
  function push(id, v) { shock[id] = (shock[id] || 0) + v; }
  function tickStocks(n = 1, live = true) {
    for (let k = 0; k < n; k++) {
      const w = X.weather?.() || {};
      for (const T of TICKERS) {
        let drift = 0;
        if (live) {
          if (T.id === "DVZH" && (X.crowd?.concert || X.crowd?.parade)) drift += 0.004;
          if (T.id === "TRNS") drift += (X.rush?.() ? 0.003 : 0) - (w.grip < 0.8 ? 0.003 : 0);
          if (T.id === "SHAU" && w.cloud > 0.5) drift += 0.003;
          if (T.id === "CITY") drift += (C.flips.own.length ? 0.001 : 0);
        }
        // возврат к средней, чтобы не улетало в ноль или в космос
        const p = S.p[T.id];
        drift += (T.p0 - p) / T.p0 * 0.01;
        const g = Math.exp((Math.random() * 2 - 1) * T.vol + drift + (shock[T.id] || 0));
        S.p[T.id] = Math.max(T.p0 * 0.1, +(p * g).toFixed(2));
        shock[T.id] = 0;
        const h = S.h[T.id]; h.push(S.p[T.id]); if (h.length > 60) h.shift();
      }
    }
  }
  // пока тебя не было: рынок жил
  tickStocks(Math.min(300, Math.floor((Date.now() - S.t) / 10000)), false);
  if (TICKERS.some((T) => S.h[T.id].length < 20)) tickStocks(30, false); // чтобы у новичка был график
  S.t = Date.now();
  let stT = 10;
  function trade(id, n) {
    const p = S.p[id];
    if (n > 0) {
      const cost = Math.ceil(p * n * 1.005);
      if (save.coins < cost) { api.toast("В сейфе не хватает", 1400); return false; }
      save.coins -= cost; S.avg[id] = ((S.avg[id] || 0) * S.own[id] + p * n) / (S.own[id] + n); S.own[id] += n;
    } else {
      n = Math.min(-n, S.own[id]); if (!n) return false;
      const got = Math.floor(p * n * 0.995);
      save.coins += got; S.own[id] -= n; if (!S.own[id]) S.avg[id] = 0;
    }
    api.sfx.coin(); api.persist();
    return true;
  }
  const portfolio = () => TICKERS.reduce((a, T) => a + S.own[T.id] * S.p[T.id], 0);

  // ═════════ сезонный пропуск ═════════
  const seasonId = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}`; };
  const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
  const seasonName = () => { const d = new Date(); return `Сезон «${MONTHS[d.getMonth()]} ${d.getFullYear()}»`; };
  if (!C.season || C.season.id !== seasonId()) C.season = { id: seasonId(), xp: 0, claimed: [] };
  function seasonReward(n) {
    if (n === 30) return { text: "150 000 и титул «Легенда сезона»", cash: 150000, title: "Легенда сезона" };
    if (n === 20) return { text: "Золотой мотоцикл и титул «Сезонник»", cash: 20000, title: "Сезонник", gold: true };
    if (n % 5 === 0) return { text: `${fmt(n * 2000)}, дымовуха и конверт`, cash: n * 2000, items: ["smoke", "envelope"] };
    return { text: `${fmt(1000 + n * 300)}`, cash: 1000 + n * 300 };
  }
  const seasonLevel = () => Math.min(SEASON_LVLS, Math.floor(C.season.xp / SEASON_XP));
  function seasonXp(v) {
    if (C.season.id !== seasonId()) C.season = { id: seasonId(), xp: 0, claimed: [] };
    const before = seasonLevel();
    C.season.xp += v;
    if (seasonLevel() > before) api.toast(`${seasonName()}: уровень ${seasonLevel()}. Забери награду в телефоне`, 2000);
  }
  function claimSeason(n) {
    if (n > seasonLevel() || C.season.claimed.includes(n)) return false;
    const r = seasonReward(n);
    C.season.claimed.push(n);
    if (r.cash) save.coins += r.cash;
    for (const it of r.items || []) X.addItem?.(it);
    if (r.title) { C.titles = C.titles || []; if (!C.titles.includes(r.title)) C.titles.push(r.title); }
    if (r.gold) C.bikeColor = 0xd9b341;
    api.sfx.big(); api.persist();
    return r;
  }

  // ═════════ пацаны на районах ═════════
  C.boys = C.boys || [];
  const BOY_PRICE = 15000;
  const boyRate = (b) => 55 * (X.DISTRICTS?.find((d) => d.id === b.did)?.wealth || 1) * repMul(b.did); // в минуту
  function hireBoy(did) {
    if (level() < 4) { api.toast("Свои пацаны с 4 уровня", 1400); return false; }
    if (C.boys.length >= 5) { api.toast("Больше пяти не потянешь", 1400); return false; }
    if (!X.pay(BOY_PRICE)) return false;
    const name = pickR(BOY_NAMES.filter((n) => !C.boys.some((b) => b.name === n)));
    C.boys.push({ name, did: did || X.districtAt(P.x, P.z).id, bag: 0, jailUntil: 0 });
    api.sfx.coin(); api.persist();
    return true;
  }
  function updBoys(dtMin, live) {
    for (const b of C.boys) {
      if (b.jailUntil > Date.now()) continue;
      b.bag = Math.min(30000, b.bag + boyRate(b) * dtMin);
      const risk = 0.015 * dtMin * (repOf(b.did) <= -40 ? 2 : 1);
      if (Math.random() < risk) {
        b.bag = 0; b.jailUntil = Date.now() + 10 * MIN;
        if (live) { api.toast(`${b.name} попался в ${X.districtName?.(b.did) || "районе"}. Десять минут посидит`, 2200); X.news?.(`Задержан карманник: ${b.name}`); }
      }
    }
  }
  if (C.boys.length) { const away = Math.min(8 * 60, (Date.now() - (C.boysAt || Date.now())) / MIN); updBoys(away, false); }
  C.boysAt = Date.now();
  function collectBoys() {
    let sum = 0;
    for (const b of C.boys) { sum += Math.floor(b.bag); b.bag = 0; }
    C.cash += sum; api.sfx.big(); api.persist();
    return sum;
  }
  function moveBoy(i, did) { const b = C.boys[i]; if (b) { b.did = did; api.persist(); } }
  function fireBoy(i) { C.boys.splice(i, 1); api.persist(); }

  // ═════════ кадр ═════════
  let secT = 0;
  function update(dt, near) {
    updClub(dt, near);
    secT += dt;
    if (secT >= 1) {
      const m = secT / 60;
      secT = 0;
      updBrand(m); if (C.brand) { C.brand.last = Date.now(); syncBrand(); }
      updBoys(m, true); C.boysAt = Date.now();
      updFlips();
      updAuc();
    }
    stT -= dt;
    if (stT <= 0) { stT = 10; tickStocks(1, true); S.t = Date.now(); }
  }
  function onEvent(ev) {
    if (ev === "heist") push("BANK", -0.07);
    if (ev === "perform" || ev === "job") rep(ev === "perform" ? 6 : 2);
    if (ev === "photo") push("HPGA", 0.03);
    if (ev === "race") push("TRNS", -0.01);
    if (ev === "chop") push("TRNS", -0.004);
  }
  // преступление в районе: местные это запоминают
  function crime(v) { rep(-v * 5); }
  function drawMap(c, mx, mz) {
    c.fillStyle = C.club.owned ? "#b98cff" : "#7b4dff";
    c.beginPath(); c.arc(mx(CLUB.x), mz(CLUB.z), 5, 0, TAU); c.fill();
  }

  return {
    update, onEvent, crime, drawMap,
    rep, repOf, repTag, witnessChance, repMul,
    CLUB, openClub, clubRate, nightNow,
    BRAND_PRICE, BRAND_COLORS, openBrand, batch, brandShare, collectBrand,
    refreshFlips, buyFlip, renoFlip, sellFlip, flipValue,
    refreshAuc, bidLot,
    TICKERS, trade, portfolio, stocks: S,
    seasonName, seasonLevel, seasonReward, seasonXp, claimSeason, SEASON_LVLS, SEASON_XP,
    BOY_PRICE, hireBoy, collectBoys, moveBoy, fireBoy, boyRate,
    _dbg: { tickStocks, push, settleLot },
  };
}

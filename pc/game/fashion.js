// Шмотки: 100 брендов, у каждого от 10 до 80 вещей. Бренды выдуманные.
// Уровень бренда (0 рынок … 5 люкс) задаёт цену и сколько «стиля» даёт вещь.

export const TIERS = ["Рынок", "Масс-маркет", "Спорт", "Стритвир", "Премиум", "Люкс"];
const TIER_MUL = [0.35, 1, 1.4, 2.2, 6, 30];

// [название, уровень, характер: street | sport | classic | outdoor | party]
const BRAND_LIST = [
  ["Садовод", 0, "street"], ["Черкизон", 0, "street"], ["Лужа", 0, "sport"], ["Рижский рынок", 0, "classic"], ["Апрашка", 0, "street"],
  ["Барахолка", 0, "outdoor"], ["Сток-центр", 0, "classic"], ["Шмот 24", 0, "street"], ["Дёшево и сердито", 0, "sport"], ["Палатка №7", 0, "party"],
  ["Ульяна", 1, "classic"], ["Октава", 1, "classic"], ["Будни", 1, "street"], ["Ткань", 1, "classic"], ["Сезон", 1, "outdoor"],
  ["Простор", 1, "outdoor"], ["Лёгкий шаг", 1, "sport"], ["Городок", 1, "street"], ["Пятница", 1, "party"], ["Хлопок и лён", 1, "classic"],
  ["Ровно", 1, "street"], ["Мода на Тверской", 1, "classic"], ["Кварта", 1, "street"], ["Свои люди", 1, "street"], ["Мегаполис", 1, "classic"],
  ["Рывок", 2, "sport"], ["Финиш", 2, "sport"], ["Стадион", 2, "sport"], ["Атлет", 2, "sport"], ["Пять колец", 2, "sport"],
  ["Ринг", 2, "sport"], ["Тайм-аут", 2, "sport"], ["Спринт", 2, "sport"], ["Лужники", 2, "sport"], ["Борт", 2, "sport"],
  ["Белый мяч", 2, "sport"], ["Север", 2, "outdoor"], ["Таймыр", 2, "outdoor"], ["Эльбрус", 2, "outdoor"], ["Хибины", 2, "outdoor"],
  ["Подъезд", 3, "street"], ["Район", 3, "street"], ["Ржавый", 3, "street"], ["Гаражи", 3, "street"], ["Спальник", 3, "street"],
  ["Брусчатка", 3, "street"], ["Панелька", 3, "street"], ["Дворы", 3, "street"], ["Трамвай Б", 3, "street"], ["Вписка", 3, "party"],
  ["Самокат", 3, "street"], ["Москва-река", 3, "street"], ["Высотка", 3, "street"], ["Неон", 3, "party"], ["Граффити", 3, "street"],
  ["Метро-2", 3, "street"], ["Кольцевая", 3, "street"], ["Шестёрка", 3, "street"], ["Чердак", 3, "street"], ["Ночной ларёк", 3, "party"],
  ["Остоженка", 4, "classic"], ["Пречистенка", 4, "classic"], ["Малая Бронная", 4, "party"], ["Петровка 38", 4, "classic"], ["Кузнецкий мост", 4, "classic"],
  ["Столешников", 4, "classic"], ["Сретенка", 4, "street"], ["Чистые пруды", 4, "classic"], ["Маросейка", 4, "party"], ["Хитровка", 4, "street"],
  ["Гранат", 4, "party"], ["Малахит", 4, "classic"], ["Янтарь", 4, "classic"], ["Яшма", 4, "party"], ["Соболь", 4, "outdoor"],
  ["Ворон", 4, "street"], ["Филин", 4, "classic"], ["Рысь", 4, "outdoor"], ["Сокол", 4, "sport"], ["Беркут", 4, "outdoor"],
  ["Барвиха", 5, "classic"], ["Жуковка", 5, "classic"], ["Рублёвский дом", 5, "party"], ["Белый лебедь", 5, "classic"], ["Золотая миля", 5, "classic"],
  ["Корона", 5, "party"], ["Империал", 5, "classic"], ["Фаберже-стрит", 5, "party"], ["Палаццо", 5, "classic"], ["Шёлковый путь", 5, "party"],
  ["Ладья", 5, "classic"], ["Ферзь", 5, "classic"], ["Монолит", 5, "street"], ["Обсидиан", 5, "street"], ["Платина", 5, "party"],
  ["Солитёр", 5, "party"], ["Бархат", 5, "classic"], ["Сапфир", 5, "party"], ["Аметист", 5, "classic"], ["Карат", 5, "party"],
];

// типы вещей: слот, вид на герое, базовая цена
const TYPES = {
  street: [["Худи", "top", "hoodie", 60], ["Футболка оверсайз", "top", "tee", 30], ["Бомбер", "top", "jacket", 90], ["Карго", "pants", "pants", 50], ["Джинсы широкие", "pants", "pants", 55], ["Кроссовки", "shoes", "sneakers", 80], ["Кеды", "shoes", "sneakers", 45], ["Кепка", "hat", "cap", 25], ["Шапка", "hat", "beanie", 20], ["Панама", "hat", "bucket", 25], ["Очки", "glasses", "shades", 35], ["Цепь", "chain", "chain", 70]],
  sport: [["Олимпийка", "top", "jacket", 70], ["Футболка", "top", "tee", 25], ["Худи", "top", "hoodie", 55], ["Спортивки", "pants", "pants", 45], ["Шорты", "pants", "shorts", 25], ["Кроссовки беговые", "shoes", "sneakers", 90], ["Бейсболка", "hat", "cap", 20], ["Шапка", "hat", "beanie", 18], ["Очки спортивные", "glasses", "shades", 40]],
  classic: [["Пальто", "top", "coat", 160], ["Пиджак", "top", "suit", 140], ["Рубашка", "top", "tee", 50], ["Свитер", "top", "tee", 60], ["Брюки", "pants", "pants", 70], ["Чиносы", "pants", "pants", 55], ["Лоферы", "shoes", "shoes", 110], ["Оксфорды", "shoes", "shoes", 130], ["Кепи", "hat", "cap", 40], ["Очки в оправе", "glasses", "specs", 60], ["Цепочка", "chain", "chain", 90]],
  outdoor: [["Пуховик", "top", "puffer", 150], ["Парка", "top", "coat", 140], ["Флиска", "top", "jacket", 60], ["Карго утеплённые", "pants", "pants", 70], ["Ботинки", "shoes", "boots", 120], ["Шапка с отворотом", "hat", "beanie", 25], ["Панама", "hat", "bucket", 30], ["Очки горные", "glasses", "shades", 55]],
  party: [["Рубашка с принтом", "top", "tee", 70], ["Кожанка", "top", "jacket", 180], ["Пиджак бархатный", "top", "suit", 200], ["Брюки клёш", "pants", "pants", 80], ["Джинсы рваные", "pants", "pants", 75], ["Казаки", "shoes", "boots", 150], ["Кроссовки на платформе", "shoes", "sneakers", 120], ["Очки-авиаторы", "glasses", "shades", 80], ["Цепь толстая", "chain", "chain", 150], ["Шляпа", "hat", "bucket", 70]],
};

const COLORS = [
  ["чёрн", "#1b1b1f"], ["бел", "#f2efe8"], ["сер", "#8a8f9a"], ["графитов", "#3a3d44"], ["красн", "#c8352e"], ["бордов", "#6b1f2a"],
  ["оранжев", "#ff7a2f"], ["жёлт", "#f2c230"], ["песочн", "#d9c39a"], ["бежев", "#cbb594"], ["коричнев", "#6b4a32"], ["хаки", "#6b6a3a"],
  ["оливков", "#55603a"], ["зелён", "#2f8f4a"], ["мятн", "#9fe0c8"], ["бирюзов", "#2a9d9a"], ["голуб", "#7fb0d0"], ["син", "#2a5fb0"],
  ["тёмно-син", "#1d2a4a"], ["фиолетов", "#6a3aa0"], ["лавандов", "#b9a6e0"], ["розов", "#e8609a"], ["пудров", "#e8c8c0"], ["лимонн", "#e8e04a"],
];
const METALS = [["золотая", "#e2ad3e"], ["серебряная", "#cfd3d8"], ["розовое золото", "#d98f73"], ["чёрная сталь", "#16171a"], ["белое золото", "#e6e4de"]];
const SHAPE = { "Шляпа": "fedora", "Очки-авиаторы": "aviator", "Очки спортивные": "sport", "Очки горные": "sport" };
// окончание прилагательного по роду вещи
const GENDER = { Худи: "n", Пальто: "n", Шорты: "p", Карго: "p", Брюки: "p", Джинсы: "p", Спортивки: "p", Чиносы: "p", Кроссовки: "p", Кеды: "p", Очки: "p", "Очки-авиаторы": "p", Лоферы: "p", Оксфорды: "p", Ботинки: "p", Казаки: "p",
  Футболка: "f", Олимпийка: "f", Рубашка: "f", Кепка: "f", Шапка: "f", Панама: "f", Бейсболка: "f", Флиска: "f", Парка: "f", Кожанка: "f", Цепь: "f", Цепочка: "f", Шляпа: "f" };
const END = { m: "ый", f: "ая", n: "ое", p: "ые" };
const SOFT = { син: { m: "ий", f: "яя", n: "ее", p: "ие" }, "тёмно-син": { m: "ий", f: "яя", n: "ее", p: "ие" }, голуб: { m: "ой", f: "ая", n: "ое", p: "ые" }, сер: { m: "ый", f: "ая", n: "ое", p: "ые" } };
function colorWord(stem, type) {
  if (stem === "хаки") return "хаки";
  const first = type.split(" ")[0];
  const g = GENDER[first] || "m";
  return stem + (SOFT[stem] || END)[g];
}

export function hash(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const BRANDS = BRAND_LIST.map(([name, tier, style], b) => {
  const count = 10 + Math.floor(hash(b, 1) * 71);
  const types = TYPES[style];
  const items = [];
  const used = new Set();
  for (let k = 0; items.length < count && k < count * 6; k++) {
    const t = types[Math.floor(hash(b, k * 3 + 2) * types.length)];
    const c = COLORS[Math.floor(hash(b, k * 7 + 5) * COLORS.length)];
    const key = t[0] + c[0];
    if (used.has(key)) continue;
    used.add(key);
    const price = Math.max(10, Math.round((t[3] * TIER_MUL[tier] * (0.8 + hash(b, k + 99) * 0.6)) / 10) * 10);
    // у цепей не краска, а металл; номера вещей те же, что на телефоне, поэтому гардероб общий
    const mt = t[1] === "chain" ? METALS[Math.floor(hash(b, k * 11 + 3) * METALS.length)] : null;
    items.push({ id: `${b}-${items.length}`, brand: b, name: `${t[0]}, ${mt ? mt[0] : colorWord(c[0], t[0])}`, slot: t[1], look: SHAPE[t[0]] || t[2], color: mt ? mt[1] : c[1], price, style: 1 + tier * 2 + (t[1] === "top" ? 2 : 0) });
  }
  return { id: b, name, tier, style, items };
});
// какой моделью одежды показать вещь: по названию типа. Второй вариант для женской фигуры
const MODEL = {
  "Рубашка": ["shirt", "shirt"], "Рубашка с принтом": ["shirt", "shirt"], "Свитер": ["sweater", "sweater"], "Флиска": ["fleece", "fleece"], "Футболка": ["tee", "tee"], "Футболка оверсайз": ["tee", "tee"], "Бомбер": ["bomber", "bomber"], "Олимпийка": ["tracktop", "tracktop"], "Кожанка": ["leather", "leather"], "Парка": ["parka", "parka"], "Пиджак": ["suit2", "suit"], "Пиджак бархатный": ["suit", "suit"],
  "Карго": ["cargo", "tight"], "Карго утеплённые": ["cargo", "tight"], "Джинсы широкие": ["jeans", "jeans1"], "Джинсы рваные": ["jeans5", "ripped"], "Спортивки": ["track", "tight"], "Брюки": ["trousers", "tight"], "Чиносы": ["trousers", "tight"], "Брюки клёш": ["trousers", "jeans1"],
  "Кроссовки беговые": ["run", "comfy"], "Кроссовки": ["run", "tennis"], "Кеды": ["tennis", "tennis"], "Кроссовки на платформе": ["tennis", "comfy"], "Лоферы": ["oxford", "flat"], "Оксфорды": ["oxford", "flat"], "Ботинки": ["boots", "boots"], "Казаки": ["boots", "boots"],
};
export const modelOf = (it, female) => (it ? MODEL[it.name.split(",")[0]]?.[female ? 1 : 0] : undefined);
export const ITEM_BY_ID = new Map(BRANDS.flatMap((b) => b.items.map((it) => [it.id, it])));
export const SLOTS = [["top", "Верх"], ["pants", "Низ"], ["shoes", "Обувь"], ["hat", "Голова"], ["glasses", "Очки"], ["chain", "Цепь"]];
export const brandLine = (b) => [TIERS[b.tier], STYLE_WORDS[b.style]].filter((v, i, A) => !i || v !== A[0].toLowerCase()).join(", "); // «Люкс, тусовка»; «спорт» второй раз не пишем
export const STYLE_WORDS = { street: "улица", sport: "спорт", classic: "классика", outdoor: "на мороз", party: "тусовка" };

// стиль от 0 до 100: сумма надетого
export function styleScore(wear) {
  let s = 0;
  for (const id of Object.values(wear || {})) { const it = ITEM_BY_ID.get(id); if (it) s += it.style; }
  return Math.min(100, Math.round(s * 1.6));
}

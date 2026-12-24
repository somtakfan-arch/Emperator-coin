// Какая клавиша нажата, в любой раскладке и с любым регистром: E с Caps Lock, «у» по-русски, Shift+E на бегу.
// Буквы и цифры берём по месту на клавиатуре (e.code), остальное по имени. У геймпада кода нет, там только имя.
const RU = { й: "q", ц: "w", у: "e", к: "r", е: "t", н: "y", г: "u", ш: "i", щ: "o", з: "p", ф: "a", ы: "s", в: "d", а: "f", п: "g", р: "h", о: "j", л: "k", д: "l", я: "z", ч: "x", с: "c", м: "v", и: "b", т: "n", ь: "m" };
export function keyOf(e) {
  const c = e.code || "", k = (e.key || "").toLowerCase(); if (/^Key[A-Z]$/.test(c)) return c[3].toLowerCase(); if (/^(Digit|Numpad)\d$/.test(c)) return c.slice(-1);
  return k === "process" || k === "unidentified" ? c.toLowerCase() : RU[k] || k;
}

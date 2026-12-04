// Тайный Санта класса: /tainisanta Имя → бот просит 5-значный код → говорит, кому даришь.
// Пары лежат зашифрованными (santa-data.json): ключ — код участника, без кода пару не узнать.
import { readFileSync } from 'node:fs';
import { scryptSync, createDecipheriv } from 'node:crypto';

const DATA = JSON.parse(readFileSync(new URL('./santa-data.json', import.meta.url), 'utf8'));
export const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
export const NAMES = Object.values(DATA).map((x) => x.name);
const pending = new Map(); // чат → { key, until } — ждём код
const tries = new Map(); // имя → { n, since } — защита от перебора кодов

export function open(nameKey, code) {
  const d = DATA[nameKey];
  if (!d) return null;
  try {
    const key = scryptSync(String(code), `santa:${nameKey}`, 32, { N: 2 ** 15, maxmem: 64 * 1024 * 1024 });
    const dc = createDecipheriv('aes-256-gcm', key, Buffer.from(d.iv, 'base64'));
    dc.setAuthTag(Buffer.from(d.tag, 'base64'));
    return Buffer.concat([dc.update(Buffer.from(d.ct, 'base64')), dc.final()]).toString('utf8');
  } catch { return null; } // код не подошёл
}

// ответ бота на сообщение; null — сообщение не про Санту
export function handle(chat, text) {
  text = String(text || '').trim();
  const cmd = text.match(/^\/tainisanta(?:@\w+)?(?:\s+(.*))?$/i);
  if (cmd) {
    const rest = (cmd[1] || '').trim();
    const m = rest.match(/^(.*?)\s*(\d{5})$/); // можно сразу: /tainisanta Дуня 12345
    const nameKey = norm(m ? m[1] : rest);
    if (!nameKey) return `🎅 Тайный Санта\n\nНапиши: /tainisanta Имя\nНапример: /tainisanta Дуня\n\nИмена: ${NAMES.join(', ')}`;
    if (!DATA[nameKey]) return `Нет такого участника. Пиши имя как в списке:\n${NAMES.join(', ')}`;
    if (m) return check(nameKey, m[2]);
    pending.set(chat, { key: nameKey, until: Date.now() + 10 * 60000 });
    return `🎅 ${DATA[nameKey].name}, введи свой код из 5 цифр:`;
  }
  const p = pending.get(chat);
  if (p && p.until > Date.now() && /^\d{5}$/.test(text)) { pending.delete(chat); return check(p.key, text); }
  return null;
}

function check(nameKey, code) {
  const t = tries.get(nameKey);
  if (t && t.n >= 5 && Date.now() - t.since < 3600000) return 'Слишком много неверных кодов. Попробуй через час.';
  const to = open(nameKey, code);
  if (!to) {
    tries.set(nameKey, t && Date.now() - t.since < 3600000 ? { n: t.n + 1, since: t.since } : { n: 1, since: Date.now() });
    return 'Код не подошёл. Проверь цифры и попробуй ещё раз: /tainisanta Имя';
  }
  tries.delete(nameKey);
  return `🎁 Ты — тайный Санта для: ${to}\n\nНикому не говори! 🤫`;
}

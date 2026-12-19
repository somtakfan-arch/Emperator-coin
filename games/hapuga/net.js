// Общая таблица недели и призраки через Firebase (тот же проект, что у биржи).
// Работает только для вошедших в аккаунт, иначе игра офлайн.
const V = "12.19.0";
const CDN = `https://www.gstatic.com/firebasejs/${V}`;

let api = null;
let ready = null;

export function init() {
  if (ready) return ready;
  ready = (async () => {
    try {
      const { fb } = await import("./account.js");
      const { fs, db, auth } = await fb();
      const user = auth.currentUser;
      if (!user) throw new Error("нужен вход");
      api = { fs, db, uid: user.uid };
      return true;
    } catch (e) {
      console.warn("[hapuga] онлайн недоступен:", e?.code || e);
      api = null;
      return false;
    }
  })();
  return ready;
}

export const online = () => !!api;

export async function top(week, n = 20) {
  if (!(await init())) return null;
  const { fs, db } = api;
  try {
    const q = fs.query(fs.collection(db, "hapuga_weeks", week, "scores"), fs.orderBy("score", "desc"), fs.limit(n));
    const snap = await fs.getDocs(q);
    return snap.docs.map((d) => ({ uid: d.id, me: d.id === api.uid, ...d.data() }));
  } catch (e) {
    console.warn("[hapuga] таблица не загрузилась:", e?.code || e);
    return null;
  }
}

export async function submit(week, entry) {
  if (!(await init())) return false;
  const { fs, db } = api;
  try {
    await fs.setDoc(fs.doc(db, "hapuga_weeks", week, "scores", api.uid), {
      nick: entry.nick,
      score: entry.score,
      dist: entry.dist,
      skin: entry.skin,
      ghost: entry.ghost,
      at: fs.serverTimestamp(),
    });
    return true;
  } catch (e) {
    console.warn("[hapuga] результат не отправлен:", e?.code || e);
    return false;
  }
}

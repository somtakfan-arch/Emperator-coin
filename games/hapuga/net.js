// Общая таблица недели и призраки через Firebase (тот же проект, что у биржи).
// Если Firebase недоступен или анонимный вход выключен, игра работает офлайн.
const V = "12.19.0";
const CDN = `https://www.gstatic.com/firebasejs/${V}`;

let api = null;
let ready = null;

export function init() {
  if (ready) return ready;
  ready = (async () => {
    try {
      const { firebaseConfig } = await import("../../exchange/firebase-config.js");
      const [{ initializeApp }, authMod, fs] = await Promise.all([
        import(`${CDN}/firebase-app.js`),
        import(`${CDN}/firebase-auth.js`),
        import(`${CDN}/firebase-firestore.js`),
      ]);
      const app = initializeApp(firebaseConfig, "hapuga");
      const auth = authMod.getAuth(app);
      const user = auth.currentUser || (await authMod.signInAnonymously(auth)).user;
      api = { fs, db: fs.getFirestore(app), uid: user.uid };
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

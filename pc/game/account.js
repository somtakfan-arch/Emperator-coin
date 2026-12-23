// Аккаунт игрока: вход по почте или через Google, сохранение в облаке.
// Без входа игра работает как раньше, сохранение только на этом устройстве.
import { firebaseConfig } from "./firebase-config.js";

const V = "12.19.0";
const CDN = `https://www.gstatic.com/firebasejs/${V}`;

let base = null;
// Общий Firebase для всех модулей игры: приложение, вход и база.
export function fb() {
  if (base) return base;
  base = (async () => {
    const [{ initializeApp, getApps }, authMod, fs] = await Promise.all([
      import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-auth.js`), import(`${CDN}/firebase-firestore.js`),
    ]);
    const app = getApps().find((a) => a.name === "hapuga") || initializeApp(firebaseConfig, "hapuga");
    const auth = authMod.getAuth(app);
    await authMod.setPersistence(auth, authMod.browserLocalPersistence).catch(() => {});
    await auth.authStateReady();
    return { app, auth, authMod, fs, db: fs.getFirestore(app) };
  })();
  base.catch(() => { base = null; });
  return base;
}

// Текущий игрок, null, если он точно вышел, и undefined, если до Firebase не достучались. Ждёт, пока Firebase вспомнит прошлый вход.
export async function user() {
  try { return (await fb()).auth.currentUser; } catch { return undefined; }
}

const ERR = {
  "auth/invalid-email": "Почта написана с ошибкой.",
  "auth/missing-password": "Введи пароль.",
  "auth/weak-password": "Пароль слишком простой, нужно минимум 6 символов.",
  "auth/email-already-in-use": "Эта почта уже занята. Нажми «Войти».",
  "auth/invalid-credential": "Неверная почта или пароль.",
  "auth/wrong-password": "Неверная почта или пароль.",
  "auth/user-not-found": "Такого аккаунта нет. Нажми «Создать аккаунт».",
  "auth/too-many-requests": "Слишком много попыток. Подожди пару минут.",
  "auth/popup-blocked": "Браузер не открыл окно Google. Разреши всплывающие окна или войди по почте.",
  "auth/popup-closed-by-user": "Окно Google закрыто.",
  "auth/unauthorized-domain": "Вход через Google на этом сайте ещё не разрешён. Войди по почте.",
  "auth/operation-not-allowed": "Этот способ входа выключен в настройках проекта.",
  "auth/network-request-failed": "Нет интернета.",
  "auth/configuration-not-found": "Вход ещё не настроен в Firebase.",
};
export const errText = (e) => ERR[e?.code] || "Не получилось. Попробуй ещё раз.";

export async function signUp(email, pass) {
  const { auth, authMod } = await fb();
  return (await authMod.createUserWithEmailAndPassword(auth, email.trim(), pass)).user;
}
export async function signIn(email, pass) {
  const { auth, authMod } = await fb();
  return (await authMod.signInWithEmailAndPassword(auth, email.trim(), pass)).user;
}
export async function google() {
  const { auth, authMod } = await fb();
  return (await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider())).user;
}
export async function resetPass(email) {
  const { auth, authMod } = await fb();
  auth.languageCode = "ru";
  await authMod.sendPasswordResetEmail(auth, email.trim());
}
export async function signOut() {
  const { auth, authMod } = await fb();
  await authMod.signOut(auth);
}

// ───────── облачное сохранение ─────────
// Документ hapuga_saves/{uid}: data — всё сохранение строкой, coins и cash отдельно,
// чтобы правила базы могли проверить, что деньги не выросли из ниоткуда.
const MAX = 900000;
const money = (s) => ({ coins: Math.max(0, Math.floor(s.coins || 0)), cash: Math.max(0, Math.floor(s.city?.cash || 0)) });

// аккаунт общий с телефоном: графику компа в него не пишем, у телефона остаётся своя
let phone = { gfx: "high", gfxAuto: true };
export async function loadCloud(uid) {
  const { fs, db } = await fb();
  const snap = await fs.getDoc(fs.doc(db, "hapuga_saves", uid));
  if (!snap.exists()) return null;
  const d = snap.data(); last = d.at?.toMillis?.() || Date.now(); lastSum = (d.coins || 0) + (d.cash || 0);
  let data = {};
  try { data = JSON.parse(d.data || "{}"); } catch {}
  const st = data.city?.settings; if (st && st.gfx !== "ultra") phone = { gfx: st.gfx, gfxAuto: st.gfxAuto };
  // деньги берём из проверенных полей, а не из строки
  data.coins = d.coins || 0;
  if (data.city) data.city.cash = d.cash || 0;
  return data;
}

let last = 0;
let lastSum = 0;
let busy = false;
// сколько ещё денег база примет сейчас: правила пускают 600 000 за раз и 1 500 за каждую секунду с прошлого сохранения
export const moneyRoom = (sum) => Math.max(0, Math.floor(580000 + 1.5 * (Date.now() - last) - (sum - lastSum)));
// first: первое сохранение нового аккаунта, тогда деньги не больше стартового потолка.
export async function saveCloud(uid, save, first = false) {
  if (busy) return false;
  busy = true;
  try {
    const { fs, db } = await fb();
    const m = money(save);
    const data = JSON.stringify({ ...save, uid: undefined, pc: undefined, city: save.city && { ...save.city, settings: { ...save.city.settings, ...phone } } });
    if (data.length > MAX) { console.warn("[hapuga] сохранение слишком большое"); return false; }
    const doc = { data, coins: m.coins, cash: m.cash, v: 1, at: fs.serverTimestamp() };
    await fs.setDoc(fs.doc(db, "hapuga_saves", uid), doc);
    last = Date.now(); lastSum = m.coins + m.cash;
    return true;
  } catch (e) {
    console.warn("[hapuga] облако не сохранило:", e?.code || e);
    return false;
  } finally { busy = false; }
}
export const lastCloud = () => last;
export const START_CAP = 100000;

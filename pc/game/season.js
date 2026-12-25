// Время года: по календарю Москвы или как выбрал игрок в настройках.
// winter — лежит снег, вода во льду, люди в зимнем; bare — на деревьях нет листьев (поздняя осень и ранняя весна тоже)
// огни, ёлки и каток стоят с 15 декабря по 14 января
export const holidays = (now = new Date()) => { const m = now.getMonth(), d = now.getDate(); return (m === 11 && d >= 15) || (m === 0 && d <= 14); };
export function seasonOf(S, now = new Date()) {
  const m = now.getMonth(), d = now.getDate(), w = S?.weather, pick = S?.season === "winter" || S?.season === "summer" ? S.season : w === "snow" || w === "blizzard" ? "winter" : w === "hot" ? "summer" : "";
  const winter = pick ? pick === "winter" : m === 11 || m <= 2, bare = pick ? winter : winter || m === 10 || (m === 3 && d < 25);
  return { winter, bare, key: winter ? "winter" : !pick && (m < 5 || m > 7) ? "mid" : "summer" };
}

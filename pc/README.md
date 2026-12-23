# Хапуга для компьютера

Отдельная версия игры для Windows. Сайт для телефона (`games/hapuga`) живёт сам по себе и от этой папки не зависит.

- `main.cjs`, `preload.cjs`, `files.cjs` — окно приложения на Electron
- `game/` — код игры, своя копия. Карта и часть картинок берутся из `games/hapuga`
- `assets/` — люди и их движения, предметы, звуки
- `tools/` — чем это собрано: `people` (люди и анимации), `tex` (материалы 2K), `sound` (звуки), `dev.mjs` (запуск в браузере)
- `LICENSES.md` — чьё что и на каких условиях

Посмотреть в браузере: `node pc/tools/dev.mjs`, потом http://localhost:8140

Собрать для Windows: `npm i --prefix <папка> resedit@3.1.1`, потом `NODE_TOOLS=<папка> node pc/build.mjs <куда>`. На выходе zip с `Hapuga.exe`.

Сохранения лежат в `%APPDATA%\Hapuga`.

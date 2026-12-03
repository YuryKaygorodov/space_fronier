# Handover: Data-Driven Ship + Weapon Constructor (FRONTIER-2D)

## Контекст
Браузерная 2D-космоигра (Vite + Canvas 2D + ванильный JS/ESM). Data-driven конструктор: каталог модулей, корпуса из JSON, статы, внутриигровая верфь + standalone дизайнер. В этой ветке добавлена **полноценная система оружия**: каталог оружия из JSON, дизайнер оружия, рендер установленных орудий на корпусе с покадровой анимацией, оружие-луч (beam), генератор кадров из видео.

**Репозиторий:** `E:\Games\frontier2` (локально, **не git**).
**Стек:** Vite 6 (multi-page), vanilla JS/ESM, Canvas 2D (НЕ WebGL/Three), CSS-переменные (`--acc`,`--warn`,`--bad`,`--ok`,`--line`,`--bgp`), JetBrains Mono. `src/game/fitting/reactor.js` — **не трогать** (потребитель статов).

---

## ⚠ КОНВЕНЦИЯ ОРИЕНТАЦИИ — NOSE-UP (общая для кораблей и оружия)

Нос/дуло смотрит **ВВЕРХ** (`y→0`), корма/основание внизу (`y→1`).
- Ось **Y (`bbox.h`) = длина** (нос↔корма / дуло↔крепление), ось **X (`bbox.w`) = ширина**.
- Для вытянутого объекта **`bbox.h > bbox.w`** (портрет).
- Согласовано с рендером: `physics.js: forward(a)={sin a, −cos a}` (a=0 → вверх), `render.js: drawShipShape` — `translate+rotate(angle)`, нос в `(0,−pxH/2)`.

**Единицы — МЕТРЫ.** И `bbox` корпуса, и `bbox` оружия — в метрах. 1 world-unit = 1 км, рендер: `px = (метры/1000)*camera.scale`. PNG рисуется nose-up, `bbox.w:bbox.h = PNG Wpx:Hpx`.

---

## Архитектура (актуальная)

```
src/
├── shipyard-core/            # ЯДРО — чистый JS, БЕЗ импортов из игры/DOM
│   ├── catalog.js            # модули + динамическая загрузка оружия (glob), canFit/effective, listWeapons/getWeapon/registerWeapon
│   ├── hulls.js              # glob('../data/ships/*.json') + getHull/listHulls
│   └── stats.js              # computeShipStats, applyShipToReactor
├── game/
│   ├── weapons.js            # бой игрока: снаряды из дул, зарядные beam-пушки, горный лазер, fireMissile
│   ├── combat.js             # damageShip, hitAsteroid, spawnParticles
│   ├── shipyard/editor.js    # Верфь — ЕДИНСТВЕННЫЙ игровой UI
│   ├── fitting/reactor.js    # НЕ ТРОГАТЬ
│   └── state.js              # player.ship={hullId,fit}, STARTER_SHIP, player.weaponFireTime/weaponFxApplied/beamSlots
├── render/
│   ├── render.js             # drawShipShape + drawInstalledWeapons + drawBeams + weaponFrameForSlot + getWeaponFrames
│   └── beam.js               # drawBeam() — многослойный энерголуч (чистый Canvas 2D)
├── designer/main.js          # STANDALONE дизайнер: корпус + оружие (слоты/контур/оружейный режим)
├── data/
│   ├── ships/*.json          # корпуса (+ _TEMPLATE.json, _PROMPT.md)
│   └── weapons/*.json        # оружие (+ _TEMPLATE.json)
└── main.js                   # WM define + refs
public/
├── ships/<id>.png            # спрайты корпусов
└── weapons/
    ├── <id>.png              # спрайт-листы оружия (один горизонтальный PNG)
    └── <id>/{1..N}.png       # ИЛИ папка кадров (framesDir)
designer.html, extract.html, index.html   # multi-page entries (extract — утилита MP4→кадры, не входит в build)
vite.config.js                # rollupOptions.input = {main, designer}
_gen_weapon_sprites.mjs       # dev: генератор плейсхолдер-спрайт-листов оружия (zero-dep PNG-энкодер)
_test_hulls_node.mjs          # node-тест ядра (грузит JSON оружия через registerWeapon, т.к. import.meta.glob — Vite-only)
```

**Принцип:** ядро (`shipyard-core/`) не знает об игре. `editor.js` привязан к игре; `designer/main.js` — отдельное приложение (импорты только из ядра). `extract.html` — отдельная утилита, без сборки.

---

## Схема данных КОРПУСА (`src/data/ships/<id>.json`)

```jsonc
{
  "id":"string", "name":"", "role":"multirole|hauler|fighter|miner|explorer",
  "techTier":1..5,            // модули tier>techTier+1 не входят (canFit)
  "sprite":"ships/x.png",     // ОПЦ: авто = ships/<basename>.png
  "bbox":{"w":м,"h":м},       // w=ширина, h=длина (nose-up). метры. аспект = PNG
  "outline":[[x,y],...],      // ОПЦ: контур [0..1,0..1], нос y→0
  "slots":[
    {"id":"W1","type":"weapon|external|internal|software","pos":[x,y],
     "cat?":"","facing?":"aft|fore|port|starboard|omni","size?":"small|medium|large","variant?":"fixed|turret|missile|universal"}
  ],
  "base":{"mass","hullHP","structureBudget","cargoBase","fuelBase","sigBase","crewMin","shieldBase"},
  "cost":0, "desc":""
}
```
`pos`/`outline` нормализованы [0..1] по bbox. Оружейный слот: `size` ограничивает `module.slotSize`, `variant` — тип крепления (`missile` → только `cat:missilelauncher`). Автоподхват спрайта в `hulls.js`. **bbox драйвит рендер/зум/коллизии:** `shipW/shipH` (м) → размер в мире, `radius=max(w,h)/2/1000` (км).

---

## Схема данных ОРУЖИЯ (`src/data/weapons/<id>.json`)

Совместима со схемой модулей каталога (canFit/effective/computeShipStats не менялись) + визуальные поля.

```jsonc
{
  "id":"lazer_canon",            // = имени файла
  "name":"Боевой луч", "cat":"laser|cannon|mininglaser|missilelauncher",
  "techTier":1..5, "slotType":"weapon",
  "slotSize":"small|medium|large", "variant":"fixed|turret|missile|universal",
  "size":3,"mass":4,"cost":6000,
  "effects":{"dmg":120},          // mininglaser: {"dmg":0,"miningRate":25}
  "req":{"power":3,"cpu":3,"crew":0,"structure":0},
  // --- визуальные поля ---
  "sprite":"weapons/x.png",      // режим 1: один ГОРИЗОНТАЛЬНЫЙ спрайт-лист (N кадров в ряд, nose-up)
  "framesDir":"weapons/lazer_canon", // режим 2: ПАПКА кадров 1.png..N.png (ПРИОРИТЕТ над sprite)
  "bbox":{"w":м,"h":м},          // габариты ОДНОГО кадра в МЕТРАХ. аспект = кадр PNG. ЭТО РЕАЛЬНЫЙ размер пушки на корабле
  "mountPoint":[0.5,0.8],        // [x,y] нормализов [0..1] — точка, совмещаемая с позицией слота на корпусе
  "muzzlePoints":[[0.5,0.08]],   // массив дул [x,y] — откуда летят снаряды/луч. у дула y→0
  "frameCount":240,              // всего кадров
  "fps":30,                      // скорость проигрывания → длительность = frameCount/fps
  "effectStartFrame":72,         // кадр ВКЛ спецэффекта (луч/вспышка/урон)
  "effectEndFrame":120,          // кадр ВЫКЛ спецэффекта
  // --- beam-оружие (hitscan) — только если "beam":true ---
  "beam":true,
  "range":1200,                  // км
  "beamColor":"#ff8a18","beamCore":"#ffffff",
  "desc":""
}
```

### ДВА режима хранения спрайта
1. **Спрайт-лист** (`sprite`): один PNG, N кадров в ряд слева, каждый nose-up. Рендер режет по горизонтали. Годится для малого N (≤32).
2. **Папка кадров** (`framesDir`): `public/weapons/<id>/1.png .. N.png` (1-индексация). Приоритет над `sprite`. Для больших N (240) и тяжёлых кадров (1080×1920) — единственный рабочий вариант (лист 240×1080px нереалистичен). Загрузчик `render.js: getWeaponFrames()` кеш-лит грузит N `Image`.

### МОДЕЛЬ АНИМАЦИИ (важно)
- **Один проход на выстрел.** По выстрелу анимация играет 0→N-1 на `fps`, затем возврат к **кадру 0 = idle**. Перезапуск пока не доиграет — заблокирован (`beamAnimating`).
- **Спецэффект активен только пока текущий кадр ∈ [effectStartFrame, effectEndFrame].** Окно авторing-выбирается в дизайнере.
- Текущий кадр = `floor((game.time − fireTime) · fps)` (clamp), см. `render.js: weaponFrameForSlot`.
- **Синхрон:** и анимация пушки, и луч живут одно окно — `weapons.js: recordFire(slotId)` ставит `weaponFireTime`, `weaponFrameForSlot` и `drawBeams` оба от него считают.

### РЕШЕНИЕ ПО СХЕМЕ
Не стали вводить новую схему (`slotRequirements`/`stats.damage`/`req.mass`) — она ломала бы `canFit`/`effective`/`computeShipStats`/верфь. Оставили существующие имена полей каталога + добавили визуальные. `effective()` сохраняет все новые поля через `...module`.

---

## Динамическая загрузка оружия (`catalog.js`)
- `weaponGlob = import.meta.glob('../data/weapons/*.json', {eager:true})`. Файлы с `_` пропускаются.
- `normalizeWeapon(raw, fname)` — белый список полей + дефолты. **`effective()` и `canFit` не менялись.**
- Экспорты: `listWeapons()`, `getWeapon(id)`, `registerWeapon(raw, fname)` (для node-тестов).
- `import.meta.glob` — **Vite-only**. В чистом node даёт `{}` → `_test_hulls_node.mjs` регистрирует оружие через `registerWeapon` из JSON на диске.

---

## Стрельба и логика (`weapons.js`)
- **Быстрые пушки** (pulse/cannon, не beam): общий `fireCd` (~0.28с), снаряды из `muzzleWorld(slot,mod)` вдоль `forward(angle)`, `recordFire(slotId)` для анимации.
- **Beam/зарядные** (`mod.beam===true`): стейт-машина «заряд → эмит в окне → сброс»:
  - `startBeamCharge(slot)` — по нажатию (если не `beamAnimating`), ставит `weaponFireTime[slot]`.
  - `updateBeamWeapons(f)` (каждый кадр) — крутит анимацию; при переходе текущего кадра через `effectStartFrame` вызывает `emitBeam` (рейкаст + урон + визуал луча), ставит `weaponFxApplied[slot]`. По достижении `frameCount/fps` — сброс (готов к новому выстрелу).
  - `emitBeam`: `raycastBeam(src,dir,range)` → первая цель (ships/activeAst) → `damageShip`/`hitAsteroid`; `player.beamSlots[slot]={sx,sy,hx,hy,start,dur,glow,core}`; `dur=(effectEnd−effectStart+1)/fps`.
- **Урон Applied в момент effectStartFrame** (не по нажатию) — т.к. пушка сначала раскручивается; рейкаст берёт актуальные позицию/угол игрока в этот момент.
- `muzzleWorld(slot,mod)` — мировые координаты первого дула: slot.pos (метры) + смещение дула от mountPoint, local→world (`right=(cos,sin)`, `forward=(sin,−cos)`), метры→км.
- Горный лазер и `fireMissile` — без изменений (ракета тоже из дула ракетной установки).

## Рендер (`render/render.js`)
- `drawShipShape` рисует корпус (PNG nose-up + rotate), внутри же вызывает **`drawInstalledWeapons(s, pxW, pxH)`** — до щит-кольца, в системе rotated-координат корабля.
- `drawInstalledWeapons`: по оружейным слотам с установленным модулем → `getWeaponFrames(mod)` → кадр = `weaponFrameForSlot` → `drawImage` с anchor по `mountPoint` в позиции слота. **`bbox` пушки — в метрах, размер 1:1**. При sprite-рендере (useSprite) масштаб 1:1; когда корпус рисуется fallback-геометрией (`clamp` 8..240px, напр. системный зум), оружие масштабируется вместе с корпусом (`dispScale = size/max(pxW,pxH)` — позиции слотов и размеры умножаются) и не пропадает в субпиксель (skip `<0.4px` действует только при `f<=1`). Незагруженный кадр папки заменяется на любой загруженный (idle), чтобы пушка не мигала.
- `getWeaponFrames(mod)`: кеш; `framesDir` → массив N `Image` (`/dir/1.png`), иначе один лист.
- `drawBeams()` — после `drawProjectiles`: по `player.beamSlots` рисует активные лучи с затуханием по `game.time` через `drawBeam()`.
- `weaponFrameForSlot(s, slot, mod)` — fps-модель (см. выше).

## Луч (`render/beam.js`)
`drawBeam(ctx, src, hit, {coreColor,glowColor,power,time,alphaScale})` — screen-space, между двумя точками: 4 слоя stroke (glow→ядро) + бегущий пунктир энергии + радиальные вспышки на концах, `globalCompositeOperation='lighter'`. **`time` передаётся снаружи (`game.time`)** — чтобы замирал на паузе. Не знает о мире/камере.

---

## Дизайнер (`designer.html` + `src/designer/main.js`)
Standalone. Переключатель **[Корпуса]/[Оружие]** сверху.
- **Корпус:** режимы Слоты/Контур (drag pos, add/remove, Shift+клик, ←↑↓→, контур-полигон, ×2, клик по ребру → вставка), зум колесом, JSON + Копировать.
- **Оружие:** список оружия, поля (id/name/cat/tier/size/variant/bbox/fps/frames/frameCount/fxStart/fxEnd/mass/cost/sprite/framesDir/dmg), перетаскиваемые маркеры — **синий mountPoint**, **оранжевые muzzlePoints** (+/− дуло, Shift+клик). **Таймлайн** под спрайтом: N кадров @ fps = длительность, оранжевым подсвечено окно [fxStart..fxEnd], белый маркер текущего кадра, **скраббер** по всем кадрам, **▶ Тест** играет на fps (0.5×/1×/2×). Поддерживает оба режима спрайта (лист — сдвиг `<img>`; папка — предзагрузка N картинок, swap src).
- `buildExport`/`buildWeaponExport` → чистый JSON (без комментариев) в `src/data/<ships|weapons>/<id>.json`.

## Генератор кадров (`extract.html`, утилита, не входит в build)
MP4 → кадры для оружия. Два режима вывода: **Папка кадров** (`1.png..N.png`, по умолч.) / **Спрайт-лист**.
- **💾 В папку…** — File System Access API: выбор `public/weapons/`, создание подпапки `<name>/`, запись всех кадров напрямую (Chrome/Edge).
- **⤓ ZIP** — фоллбэк через JSZip (CDN).
- Даунскейл до «Высота кадра» (по умолч. 192), chroma key (фон→прозрачность, видео без альфы), idle PNG опционально (станет `1.png`).
- N до 600 (раньше был лимит 32 — снят).
- Выводит **подсказку параметров** (frameCount/fps/framesDir/аспект) — **НЕ генерирует weapon-JSON** (это делает дизайнер; ранний баг: `extract.html` писал `//`-комментарий в JSON → Vite падал, убрано).

---

## Корпуса / Оружие (данные)
| Файл | Состояние |
|------|-----------|
| `ships/apogee-frontier.json` (+ `.png` 793×1815) | **Стартовый корпус.** techTier 4, 16 слотов, outline 71 точка. |
| `ships/kestrel-mk2.json` | Эталон (bbox 18×30, без PNG → вектор). |
| `ships/_TEMPLATE.json`, `_PROMPT.md` | Схема/промпт корпуса. |
| `weapons/_TEMPLATE.json` | Схема оружия (со всеми полями). |
| `weapons/pulse-laser-t1/t2.json`, `cannon-t1.json`, `missile-rack-t1.json`, `mining-laser-t1.json` | Базовое оружие (перенесено из хардкода catalog.js). Спрайт-листы. |
| `weapons/beam-laser-t1.json` | Beam-пушка-эталон: 240 кадров @ 30fps, fx[90..120], range 1200, спрайт-лист. |
| `weapons/lazer_canon.json` | Пушка пользователя: 240 кадров, fps 30, fx[72..120], `framesDir:weapons/lazer_canon` (папка). |

**STARTER_SHIP** (`state.js`): `apogee-frontier`, W3 = `beam-laser-t1` (для теста beam), W4 = `pulse-laser-t1`, и т.д.

---

## Принятые решения (лог)
| Вопрос | Решение |
|--------|---------|
| Схема оружия | Существующие поля каталога + визуальные (`sprite/framesDir/bbox/mountPoint/muzzlePoints/frameCount/fps/effectStartFrame/effectEndFrame/beam/range/beamColor/beamCore`). Новую не вводили — не ломать canFit/effective/stats. |
| Хранение спрайта | Папка кадров `1.png..N.png` (`framesDir`, приоритет) ИЛИ горизонтальный лист (`sprite`). Для 240 кадров/1080×1920 — только папка. |
| Анимация | Один проход на выстрел, fps, кадр 0 = idle, эффект в authored-окне [fxStart..fxEnd]. Урон/рейкаст — в момент fxStart (не по нажатию). |
| Beam | Hitscan в окне эффекта; drawBeam — чистый Canvas 2D, `time` снаружи. Никаких видео/частиц на всю длину. |
| Габариты пушки | `bbox` в метрах, рендер 1:1. **Без бутафории/флора** — автор сам ставит реальный размер (на крейсере пушка — десятки м). |
| JSON | Чистый, без `//` (Vite строгий). Дизайнер = единственный источник weapon-JSON. |
| Node-тесты | `import.meta.glob` Vite-only → `_test_hulls_node.mjs` регистрирует оружие через `registerWeapon`. |
| Nose-up | Общее для кораблей и оружия (y→0 = нос/дуло). |

---

## Как запускать / проверять
```bash
cd E:\Games\frontier2
npm run dev              # игра: /  · дизайнер: /designer.html · кадры: /extract.html
npm run build            # multi-page (index + designer); extract.html не входит
node _test_hulls_node.mjs
node _gen_weapon_sprites.mjs   # перегенерить плейсхолдер-спрайт-листы оружия
```
**Ручная проверка оружия:**
1. `/extract.html` → MP4 → «Папка кадров» → выбрать `public/weapons/` → `public/weapons/<name>/1.png..N.png`.
2. `/designer.html` → Оружие → выбрать/создать → выставить `bbox` (метры, реальный размер!), `fps`, `fxStart/fxEnd` (видно на таймлайне), точки → Копировать → `src/data/weapons/<id>.json`.
3. Игра → верфь → поставить в оружейный слот → выйти в космос → **J**: орудие на корпусе, проигрывает кадры, в окне эффекта — снаряды из дула / луч.

---

## Known issues / TODO (на следующую сессию)

### Видимость оружия на крупных кораблях — РЕШЕНО (fallback-зум)
`bbox` пушки — в метрах, рендер 1:1 при sprite. Раньше при системном зуме корпус рисовался fallback-clamp (8..240px), а пушка оставалась строго в метрах → субпиксель и «исчезала» (`skip <0.4px`). Теперь в fallback-режиме (`drawInstalledWeapons` получает `dispScale = size/max(pxW,pxH,1)`) позиции слотов и размеры оружия масштабируются вместе с корпусом — пушка видна пропорционально кораблю на любом зуме, при sprite-зуме поведение прежнее (1:1, реальные метры). Полноразмерный вид малых пушек на крейсере по-прежнему ограничен честным `bbox` (на «Апогее» 4-м пушка = ~2px на maxScale) — это не флор, автор ставит реальный размер.

### Не реализовано
- **Оружие стреляет по `player.angle`** (нос корабля), а не по направлению слота/турели. Прицеливание турелей на слот — отдельная задача. То же для NPC (нет `ship.fit` → оружие не рисуется).
- **Коллизии — точка-vs-круг** (`radius` из bbox), без `outline`. Попадания в конкретный слот/модуль, локальные зоны брони — нет. `damageShip` снимает щит→корпус равномерно.
- **Beam — one-shot урон** в fxStart (не DPS по окну). Геометрия луча фиксируется в момент эмита (не трекает цель в окне).
- **Кулдаун beam = вся анимация** (8 с для 240 кадров) — тяжёлая зарядная. Баланс (`dmg`, `range`, стоимость энергии) — правится в JSON.
- **Кэш кадров папки** — N `Image` на тип оружия (240 запросов); для многих типов/NPC умножится.
- **Удаление вершины контура** в дизайнере (только drag/«Очистить»).
- **Топливо** — 0–100% (не absolute units).

### Мелочи
- `weaponFireDuration` в `state.js` есть, но не используется (fps-модель; оставить как есть или убрать).
- `extract.html` подсказывает параметры, но не генерирует JSON (дизайнер — источник).

---

## Файлы для быстрой ориентации
| Путь | Что |
|------|-----|
| `src/shipyard-core/catalog.js` | модули + glob оружия, `normalizeWeapon`, `effective`/`canFit`, `listWeapons`/`getWeapon`/`registerWeapon` |
| `src/game/weapons.js` | бой: `muzzleWorld`, `raycastBeam`, `emitBeam`, `updateBeamWeapons`, `playerCombat`, `fireMissile` |
| `src/render/render.js` | `drawShipShape`, `drawInstalledWeapons`, `drawBeams`, `weaponFrameForSlot`, `getWeaponFrames` |
| `src/render/beam.js` | `drawBeam` (Canvas 2D) |
| `src/designer/main.js` | дизайнер: корпус + оружие (mount/muzzle маркеры, таймлайн, скраббер, framesDir) |
| `src/data/weapons/_TEMPLATE.json` | полная схема оружия |
| `src/data/weapons/beam-laser-t1.json`, `lazer_canon.json` | эталоны beam (лист / папка) |
| `extract.html`, `_gen_weapon_sprites.mjs` | утилиты кадров/спрайтов |
| `src/game/state.js` | `player.ship`, `STARTER_SHIP` (W3=beam-laser-t1), `weaponFireTime`/`weaponFxApplied`/`beamSlots` |

---

*Сессия: система оружия — каталог из JSON, дизайнер оружия, рендер орудий на корпусе с покадровой анимацией (fps + authored-окно эффекта), beam-оружие (hitscan + drawBeam), папка кадров `framesDir`, `extract.html` (MP4→кадры через FS Access API/ZIP). Сборка зелёная, node-тест проходит. Открытый пункт: видимость оружия на крупных кораблях решается реальным `bbox` (флор отклонён).*

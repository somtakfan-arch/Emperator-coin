# Что внутри чужого

Игра написана нами. Ниже то, что сделали другие люди и чем можно пользоваться по их лицензиям.

## Люди и одежда

Тела и лица собраны в MakeHuman / MPFB (makehumancommunity.org), основа под CC0. Вещи и кожа ниже, посадка вещей и одна картинка кожи изменены под игру; волосы и борода свои, их делает `tools/people/hair.py`:

- DressUpDoc, CC-BY 4.0: dressupdoc_balletflat1 (makehumancommunity.org/node/2651)
- Elvaerwyn, CC-BY 4.0: elvs_hooded_sweat_jacket1 (makehumancommunity.org/node/1450), elvs_male_shirt_tie_tucked1 (makehumancommunity.org/node/1799), elvs_male_shirt_untucked_bd1 (makehumancommunity.org/node/1800), elvs_male_trouser (makehumancommunity.org/node/1796)
- janexx, CC-BY 4.0: janexx_old_female_sweater (makehumancommunity.org/node/2767)
- Mindfront, CC-BY 4.0: mindfront_cardigan_long_open_front (makehumancommunity.org/node/1528), mindfront_female_trousers_1 (makehumancommunity.org/node/790), mindfront_knitted_sweater_01 (makehumancommunity.org/node/660), mindfront_knitted_sweater_02 (makehumancommunity.org/node/661), mindfront_male_trousers_1 (makehumancommunity.org/node/746), mindfront_male_trousers_2 (makehumancommunity.org/node/1497)
- punkduck, CC-BY 4.0: punkduck_female_tight_jeans (makehumancommunity.org/node/391), punkduck_lace_up_blouse (makehumancommunity.org/node/1775), punkduck_male_classic_jeans (makehumancommunity.org/node/1655)
- jartur69, CC0: jartur69_middleage_slavic_male_with_genitals_and_beard (makehumancommunity.org/node/1508)
- MakeHuman, CC0: eyebrow001, eyebrow002, eyebrow003, eyebrow004, eyebrow005, eyebrow006, eyebrow007, eyebrow008, eyebrow009, eyebrow010, eyebrow011, eyebrow012, eyelashes01, eyelashes02, female_casualsuit01, female_elegantsuit01, low-poly, male_casualsuit01, male_casualsuit03, male_casualsuit05, male_casualsuit06, male_elegantsuit01, male_worksuit01, middleage_caucasian_female, middleage_caucasian_male, old_caucasian_female, old_caucasian_male, shoes04, young_african_female, young_african_male, young_asian_female, young_asian_male, young_caucasian_female, young_caucasian_female2, young_caucasian_male, young_caucasian_male2
- MargaretToigo, CC0: toigo_female_double-breasted_suit (makehumancommunity.org/node/1742), toigo_fisherman_sweater (makehumancommunity.org/node/1187), toigo_light_skin_male_bronze (makehumancommunity.org/node/1136), toigo_male_suit_3 (makehumancommunity.org/node/1733)
- Mindfront, CC0: mindfront_aksel_skin (makehumancommunity.org/node/850)
- namuhekam, CC0: namuhekam_male_polo_shirt (makehumancommunity.org/node/2909)

Модели переделаны: пересажены на скелет игры, упрощены, часть текстур перекрашивается в игре.

## Движения

- 100STYLE Dataset, Ian Mason, Sebastian Starke, Taku Komura, CC BY 4.0: zenodo.org/records/8127870. Походки и стойки, переложены на скелет игры.
- CMU Graphics Lab Motion Capture Database: mocap.cs.cmu.edu. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Перевод в BVH: Bruce Hahne, cgspeed.com.

## Карта

- © OpenStreetMap contributors, ODbL: openstreetmap.org/copyright

## Материалы и предметы

- Poly Haven (polyhaven.com), CC0: текстуры, панорамы, предметы двора и улиц, лошадь для конных памятников (horse_statue_01)
- ambientCG (ambientcg.com), CC0: текстуры

## Звуки

Все с opengameart.org под CC0:

- qubodup: шаги, удары, двери
- rubberduck: 100 CC0 SFX, 100 CC0 SFX 2
- Tabasco: выстрелы
- domasx2: мотор
- Ylmir: дождь
- IgnasD: шум дороги
- StarNinjas: гул толпы
- Wolfgang_: сверчки
- looneybits: двери машины, зажигание
- TinyWorlds: бьющееся стекло
- zer0_sol, SpringySpringo: перезарядка
- Vinrax: монета
- Spring Spring: касса
- rubberduck: 75 CC0 breaking / falling / hit sfx (аварии, обломки)
- bmaczero: удары по металлу
- bart: напильник по железу (скрежет)
- ezwa: всплески
- joth, NenadSimic: взрывы
- WuxiaScrub, nocturnalvanguard: женские крики
- haeldb, qubodup: мужские крики и вскрики
- Reactorcore: ругань

Музыка из бара и треск огня посчитаны кодом игры, визг шин и гудки машин — `tools/sound/build_crash.py`.

## Шрифты

- Golos Text, Russo One, Sofia Sans Extra Condensed: SIL Open Font License 1.1
- в знаках брендов одежды: Rubik (Wet Paint, Mono One, Glitch, Bubbles, Spray Paint, 80s Fade, Dirt), Press Start 2P, Ruslan Display, Stalinist One, Poiret One, Neucha, Caveat, Dela Gothic One, Amatic SC, Bad Script, Tektur, Cormorant, Seymour One, Prosto One, PT Mono, Podkova, Underdog, Kurale, Oi. SIL Open Font License 1.1, файлы из набора Fontsource (fontsource.org), сами буквы в игру не входят: знаки напечатаны картинками, `tools/people/brands`
- на вывесках: Montserrat, Oswald, Rubik, Unbounded, Golos Text, Playfair Display, Yeseva One, Forum, Lobster, Pacifico, Marck Script, Comfortaa, Russo One, Tenor Sans, Kelly Slab, Ruslan Display. SIL Open Font License 1.1, авторы и текст лицензии в `assets/fonts/OFL.txt`

## Программы

- Electron, MIT; Chromium: список лицензий в LICENSES.chromium.html
- three.js, MIT
- meshoptimizer, MIT: `vendor/meshoptimizer`

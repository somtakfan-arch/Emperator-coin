# Сборка карты Москвы

Данные: OpenStreetMap, © участники OpenStreetMap, лицензия ODbL.

Нужен Python 3 и `pip install osmium shapely`.

1. Скачай выгрузку Москвы в формате `.osm.pbf` (например, с download.geofabrik.de или BBBike).
2. Вырежи нужный кусок в промежуточный файл:
   `python3 extract.py moscow.osm.pbf center.pkl 55.70,37.53,55.80,37.72`
   Рамка задаётся как юг,запад,север,восток.
3. Если кусков несколько (например, центр и Рублёвка), собери их вместе:
   `python3 pack.py center.pkl,rublevka.pkl ../../map`
   Получатся `index.txt`, `graph.txt`, `addr.txt` и куски `s_*.txt` по 1,6 км. Внутри каждого gzip в base64:
   так файлы отдаёт любой хостинг, в том числе артефакты Claude.

`merge.py` склеивает папку скачанных `.osm`-кусков в один `.osm.pbf`: `python3 merge.py куски/ rublevka.osm.pbf`.

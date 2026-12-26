#!/bin/bash
# Люди целиком, по порядку: тело и одежда, телосложение, причёски, ногти, пальцы, шов на предплечье, целость простых моделей, худи, юбка и пальто, штаны, обувь, пуховик, края кожи. all.sh <python с numpy, scipy и bpy> <куда>
# Первый шаг берёт исходники MakeHuman из BL_DATA (см. build_people.py), остальные правят people.bin и people.json на месте. Каждый запускать один раз.
set -e; cd "$(dirname "$0")"; PY=$1; OUT=$(realpath "$2")
$PY build_people.py; for s in reshape hair nails hands forearm lodfix hoodie skirt legs sneakers puffer skinpad; do echo "— $s"; $PY $s.py "$OUT"; done
# форменные брюки для женщин из мужских
$PY cargo.py "$OUT"
# одежда, сшитая по выкройкам: пальто, парка, куртки, свитер, рубашка, поло, футболка, форма полиции и ОМОНа, ушанка, шлем. Нужны numba и meshoptimizer; SEWN — папка, где хранить готовую примерку
$PY wearpack.py "$OUT"
# подкладка женского худи, что торчала пятном на пояснице
$PY unfold.py "$OUT" f_hoodie --box=-0.2,0.2,0.88,1.12,0.0,0.3

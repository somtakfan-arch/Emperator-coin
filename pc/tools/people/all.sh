#!/bin/bash
# Люди целиком, по порядку: тело и одежда, телосложение, причёски, ногти, пальцы. all.sh <python с numpy, scipy и bpy> <куда>
# Первый шаг берёт исходники MakeHuman из BL_DATA (см. build_people.py), остальные правят people.bin и people.json на месте. Каждый запускать один раз.
set -e; cd "$(dirname "$0")"; PY=$1; OUT=$(realpath "$2")
$PY build_people.py; for s in reshape hair nails hands; do echo "— $s"; $PY $s.py "$OUT"; done

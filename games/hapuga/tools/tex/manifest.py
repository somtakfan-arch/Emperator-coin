# Откуда взята каждая текстура. ph — Poly Haven, acg — ambientCG; обе библиотеки отдают материалы по CC0.
# имя: (источник, id, метров на один повтор, пикселей, настройки)
#   gray — цвет сводится к яркости: оттенок даёт игра (цвет дома из карты, цвет одежды, краска)
#   tone — желаемая средняя яркость 0..1, sat — насыщенность, hue — сдвиг к цвету
GROUND = {
    "asphalt": ("acg", "Asphalt031", 2.4, 1024, dict(tone=0.30, sat=0.25)),
    "asphalt2": ("ph", "asphalt_02", 3.0, 1024, dict(tone=0.29, sat=0.25)),
    "slab": ("ph", "granite_tile_04", 2.0, 1024, dict(tone=0.52, sat=0.3)),
    "foot": ("ph", "concrete_tiles_02", 1.825, 1024, dict(tone=0.50, sat=0.35)),
    "ped": ("ph", "granite_tile", 2.0, 512, dict(tone=0.46, sat=0.4)),
    "cobble": ("ph", "cobblestone_pavement", 2.5, 1024, dict(tone=0.38, sat=0.35)),
    "gravel": ("ph", "gravel_floor_02", 2.0, 512, dict(tone=0.52, sat=0.8)),
    "ballast": ("ph", "gravel_stones", 2.0, 512, dict(tone=0.33, sat=0.6)),
    "lawn": ("acg", "Grass005", 1.8, 1024, dict(tone=0.34, sat=0.72)),
    "meadow": ("ph", "leafy_grass", 2.0, 512, dict(tone=0.38, sat=0.9, hue=(0.86, 1.05, 0.9))),
    "forest": ("ph", "forrest_ground_01", 2.6, 512, dict(tone=0.36, sat=0.9, hue=(0.88, 1.05, 0.9))),
    "soil": ("ph", "brown_mud_leaves_01", 2.0, 512, dict(tone=0.30, sat=0.9)),
    "rubber": ("ph", "rubberized_track", 1.6, 512, dict(gray=1, tone=0.5)),
    "step": ("ph", "granite_tile_03", 1.8, 512, dict(tone=0.48, sat=0.4)),
    "snow": ("ph", "snow_02", 2.0, 512, dict(tone=0.86, sat=0.4)),
}
# стены и крыши: слои одного массива, все 512
WALL = {
    "plaster": ("acg", "PaintedPlaster017", 2.6, 512, dict(gray=1)),
    "stucco": ("acg", "Plaster002", 1.6, 512, dict(gray=1)),
    "peeling": ("ph", "white_rough_plaster", 3.0, 512, dict(gray=0.6)),
    "brick": ("ph", "red_brick", 1.4, 512, dict(gray=0.7)),
    "brickold": ("ph", "brick_wall_006", 3.0, 512, dict(gray=0.7)),
    "panel": ("ph", "concrete_wall_008", 2.71, 512, dict(gray=1)),
    "ceramic": ("acg", "Tiles133A", 1.0, 512, dict(gray=1)),
    "lime": ("ph", "sandstone_blocks_08", 3.0, 512, dict(gray=0.85)),
    "granite": ("acg", "Granite002A", 1.2, 512, dict(gray=0.7)),
    "plank": ("ph", "weathered_brown_planks", 2.0, 512, dict(gray=0.6)),
    "seam": ("ph", "box_profile_metal_sheet", 2.0, 512, dict(gray=1)),
    "bitumen": ("ph", "tarred_gravel", 2.0, 512, dict(gray=0.8)),
    "claytile": ("ph", "clay_roof_tiles_03", 2.6, 512, dict(gray=0.7)),
    "rubble": ("ph", "rough_block_wall", 2.4, 512, dict(gray=0.8)),
    "shutter": ("ph", "painted_metal_shutter", 1.6, 512, dict(gray=1)),
    "concrete": ("ph", "concrete_wall_007", 2.7, 512, dict(gray=0.9)),
}
# ткани и кожа: слои одного массива
CLOTH = {
    "jersey": ("ph", "cotton_jersey", 0.3, 512, dict(gray=1)),
    "denim": ("ph", "denim_fabric_04", 0.27, 512, dict(gray=1)),
    "leather": ("acg", "Leather037", 0.4, 512, dict(gray=1)),
    "knit": ("ph", "knitted_fleece", 0.3, 512, dict(gray=1)),
    "nylon": ("ph", "terlenka", 0.3, 512, dict(gray=1)),
    "wool": ("ph", "poly_wool_herringbone", 0.3, 512, dict(gray=1)),
    "fleece": ("ph", "polar_fleece", 0.3, 512, dict(gray=1)),
    "teddy": ("ph", "curly_teddy_natural", 0.4, 512, dict(gray=1)),
}
# квартиры, гараж, деревья, мелочи
ROOM = {
    "parquet": ("ph", "herringbone_parquet", 3.4, 1024, dict(sat=0.95)),
    "laminate": ("ph", "laminate_floor_03", 2.0, 1024, dict(sat=0.9)),
    "marble": ("acg", "Marble012", 2.0, 1024, dict()),
    "marbledark": ("acg", "Marble016", 2.0, 512, dict()),
    "checker": ("ph", "floor_tiles_06", 2.0, 512, dict(sat=0.8)),
    "tilewhite": ("acg", "Tiles107", 1.2, 512, dict()),
    "garage": ("ph", "concrete_floor_worn_001", 3.0, 1024, dict()),
    "wallpaper": ("acg", "Wallpaper001A", 1.2, 512, dict(gray=1)),
    "wallpaper2": ("acg", "Wallpaper002A", 1.2, 512, dict(gray=1)),
    "carpet": ("acg", "Carpet016", 0.8, 512, dict(gray=1)),
    "oak": ("ph", "oak_veneer_01", 1.2, 512, dict()),
    "walnut": ("ph", "dark_wood", 1.2, 512, dict()),
    "ply": ("ph", "plywood", 1.6, 512, dict()),
    "deck": ("ph", "wood_planks", 2.0, 512, dict()),
    "bark": ("ph", "bark_brown_02", 1.6, 512, dict(sat=0.5)),
    "rust": ("ph", "rusty_metal_02", 1.6, 512, dict()),
}
SETS = dict(ground=GROUND, wall=WALL, cloth=CLOTH, room=ROOM)

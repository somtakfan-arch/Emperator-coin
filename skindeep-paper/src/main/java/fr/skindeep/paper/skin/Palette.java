package fr.skindeep.paper.skin;

import org.bukkit.Material;
import org.bukkit.block.data.BlockData;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Подбирает к цвету пикселя ближайший по цвету блок. BlockDisplay не умеет красить блок
 * в произвольный цвет, поэтому палитра — бетон, терракота, шерсть и всё, что даёт телесные тона.
 */
public final class Palette {
    private record Entry(BlockData block, int r, int g, int b) {
    }

    private static final Object[][] COLORS = {
            // бетон
            {"WHITE_CONCRETE", 207, 213, 214}, {"ORANGE_CONCRETE", 224, 97, 1}, {"MAGENTA_CONCRETE", 169, 48, 159},
            {"LIGHT_BLUE_CONCRETE", 36, 137, 199}, {"YELLOW_CONCRETE", 241, 175, 21}, {"LIME_CONCRETE", 94, 169, 24},
            {"PINK_CONCRETE", 214, 101, 143}, {"GRAY_CONCRETE", 55, 58, 62}, {"LIGHT_GRAY_CONCRETE", 125, 125, 115},
            {"CYAN_CONCRETE", 21, 119, 136}, {"PURPLE_CONCRETE", 100, 32, 156}, {"BLUE_CONCRETE", 45, 47, 143},
            {"BROWN_CONCRETE", 96, 60, 32}, {"GREEN_CONCRETE", 73, 91, 36}, {"RED_CONCRETE", 142, 33, 33},
            {"BLACK_CONCRETE", 8, 10, 15},
            // терракота
            {"TERRACOTTA", 152, 94, 68}, {"WHITE_TERRACOTTA", 210, 178, 161}, {"ORANGE_TERRACOTTA", 162, 84, 38},
            {"MAGENTA_TERRACOTTA", 150, 88, 109}, {"LIGHT_BLUE_TERRACOTTA", 113, 109, 138}, {"YELLOW_TERRACOTTA", 186, 133, 35},
            {"LIME_TERRACOTTA", 104, 118, 53}, {"PINK_TERRACOTTA", 162, 78, 79}, {"GRAY_TERRACOTTA", 58, 42, 36},
            {"LIGHT_GRAY_TERRACOTTA", 135, 107, 98}, {"CYAN_TERRACOTTA", 87, 91, 91}, {"PURPLE_TERRACOTTA", 118, 70, 86},
            {"BLUE_TERRACOTTA", 74, 60, 91}, {"BROWN_TERRACOTTA", 77, 51, 36}, {"GREEN_TERRACOTTA", 76, 83, 42},
            {"RED_TERRACOTTA", 143, 61, 47}, {"BLACK_TERRACOTTA", 37, 23, 16},
            // шерсть
            {"WHITE_WOOL", 234, 236, 237}, {"ORANGE_WOOL", 241, 118, 20}, {"MAGENTA_WOOL", 190, 69, 180},
            {"LIGHT_BLUE_WOOL", 58, 175, 217}, {"YELLOW_WOOL", 249, 198, 40}, {"LIME_WOOL", 112, 185, 26},
            {"PINK_WOOL", 238, 141, 172}, {"GRAY_WOOL", 63, 68, 72}, {"LIGHT_GRAY_WOOL", 142, 142, 135},
            {"CYAN_WOOL", 21, 138, 145}, {"PURPLE_WOOL", 122, 42, 173}, {"BLUE_WOOL", 53, 57, 157},
            {"BROWN_WOOL", 114, 72, 41}, {"GREEN_WOOL", 85, 110, 28}, {"RED_WOOL", 161, 39, 35},
            {"BLACK_WOOL", 21, 21, 26},
            // дерево, камень и прочее — телесные, коричневые и серые тона
            {"SMOOTH_SANDSTONE", 223, 214, 170}, {"SAND", 219, 207, 163}, {"BIRCH_PLANKS", 192, 175, 121},
            {"OAK_PLANKS", 162, 131, 79}, {"SPRUCE_PLANKS", 115, 85, 49}, {"DARK_OAK_PLANKS", 67, 43, 20},
            {"JUNGLE_PLANKS", 160, 115, 81}, {"ACACIA_PLANKS", 168, 90, 50}, {"MANGROVE_PLANKS", 117, 54, 48},
            {"CHERRY_PLANKS", 226, 178, 172}, {"PALE_OAK_PLANKS", 227, 217, 216}, {"CRIMSON_PLANKS", 101, 48, 70},
            {"WARPED_PLANKS", 43, 104, 99}, {"MUSHROOM_STEM", 203, 196, 185}, {"PACKED_MUD", 142, 106, 80},
            {"BONE_BLOCK", 229, 226, 208}, {"SNOW_BLOCK", 249, 254, 254}, {"QUARTZ_BLOCK", 236, 230, 223},
            {"HONEYCOMB_BLOCK", 229, 148, 29}, {"GOLD_BLOCK", 246, 208, 61}, {"IRON_BLOCK", 220, 220, 220},
            {"DIAMOND_BLOCK", 98, 237, 228}, {"EMERALD_BLOCK", 42, 203, 87}, {"LAPIS_BLOCK", 30, 67, 140},
            {"REDSTONE_BLOCK", 175, 24, 5}, {"NETHERRACK", 97, 38, 38}, {"NETHER_WART_BLOCK", 114, 2, 2},
            {"WARPED_WART_BLOCK", 22, 119, 121}, {"OBSIDIAN", 15, 10, 24}, {"COAL_BLOCK", 16, 15, 15},
            {"DRIPSTONE_BLOCK", 134, 107, 92}, {"CALCITE", 223, 224, 220}, {"TUFF", 108, 109, 102},
            {"DEEPSLATE", 80, 80, 82}, {"STONE", 125, 125, 125}, {"ANDESITE", 136, 136, 137},
            {"GRANITE", 149, 103, 85}, {"DIORITE", 188, 188, 188}, {"SMOOTH_STONE", 158, 158, 158},
            {"CLAY", 160, 166, 179}, {"PRISMARINE", 99, 156, 151}, {"DARK_PRISMARINE", 51, 91, 75},
            {"PURPUR_BLOCK", 169, 125, 169}, {"RED_SAND", 190, 102, 33}, {"BROWN_MUSHROOM_BLOCK", 149, 111, 81},
            {"RED_MUSHROOM_BLOCK", 200, 46, 45}, {"MELON", 111, 145, 30}, {"HAY_BLOCK", 166, 136, 38},
            {"DRIED_KELP_BLOCK", 50, 58, 38}, {"MOSS_BLOCK", 89, 109, 45}, {"AMETHYST_BLOCK", 133, 97, 191},
            {"COPPER_BLOCK", 192, 107, 79}, {"OXIDIZED_COPPER", 82, 162, 132}, {"RAW_IRON_BLOCK", 166, 135, 107},
            {"RAW_GOLD_BLOCK", 221, 169, 46}, {"BLACKSTONE", 42, 36, 41}, {"RESIN_BLOCK", 217, 99, 25},
            {"STRIPPED_BIRCH_LOG", 196, 176, 118}, {"STRIPPED_OAK_LOG", 177, 144, 86}, {"STRIPPED_JUNGLE_LOG", 171, 132, 84},
            {"STRIPPED_ACACIA_LOG", 174, 92, 59}, {"STRIPPED_CHERRY_LOG", 215, 145, 148}, {"SMOOTH_RED_SANDSTONE", 181, 98, 31},
            {"MUD_BRICKS", 137, 103, 79}, {"BRICKS", 151, 98, 83}, {"SOUL_SAND", 81, 62, 51},
    };

    private static final List<Entry> ENTRIES = new ArrayList<>();
    private static final Map<Integer, BlockData> CACHE = new ConcurrentHashMap<>();

    static {
        for (Object[] row : COLORS) {
            Material m = Material.matchMaterial((String) row[0]);
            if (m == null || !m.isBlock()) continue;
            ENTRIES.add(new Entry(m.createBlockData(), (int) row[1], (int) row[2], (int) row[3]));
        }
    }

    private Palette() {
    }

    /** Ближайший блок по «redmean» — дёшево и заметно лучше простого RGB-расстояния. */
    public static BlockData nearest(int rgb) {
        int key = rgb & 0xF8F8F8; // 5 бит на канал — хватит, а кэш маленький
        return CACHE.computeIfAbsent(key, k -> {
            int r = (rgb >> 16) & 255, g = (rgb >> 8) & 255, b = rgb & 255;
            Entry best = ENTRIES.getFirst();
            double bestD = Double.MAX_VALUE;
            for (Entry e : ENTRIES) {
                double rm = (r + e.r) / 2.0;
                int dr = r - e.r, dg = g - e.g, db = b - e.b;
                double d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
                if (d < bestD) {
                    bestD = d;
                    best = e;
                }
            }
            return best.block;
        });
    }
}

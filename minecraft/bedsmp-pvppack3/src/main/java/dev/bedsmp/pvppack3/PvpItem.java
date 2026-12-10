package dev.bedsmp.pvppack3;

import org.bukkit.Material;

import java.util.Locale;

/** Все 50 предметов пака. Предмет определяется по PDC-тегу, а не по имени. */
public enum PvpItem {
    // Мечи
    VAMPIRE_SWORD(Material.NETHERITE_SWORD, "<dark_red>Вампирский меч", "Лечит на 25% от нанесённого урона"),
    FROST_SWORD(Material.DIAMOND_SWORD, "<aqua>Ледяной меч", "Замедление II на 3 сек"),
    VENOM_SWORD(Material.IRON_SWORD, "<dark_green>Ядовитый меч", "Яд II на 3 сек"),
    THUNDER_SWORD(Material.DIAMOND_SWORD, "<yellow>Громовой меч", "20% шанс молнии: +4 урона"),
    BLAZE_SWORD(Material.NETHERITE_SWORD, "<gold>Огненный меч", "Поджог на 5 сек, +2 урона"),
    WITHER_SWORD(Material.NETHERITE_SWORD, "<dark_gray>Меч иссушения", "Иссушение II на 3 сек"),
    DASH_SWORD(Material.DIAMOND_SWORD, "<light_purple>Меч рывка", "ПКМ: рывок вперёд (кд 4 сек)"),
    BERSERK_SWORD(Material.NETHERITE_SWORD, "<red>Меч берсерка", "Чем меньше HP, тем больше урон (до +80%)"),
    // Топоры
    SHIELDBREAKER_AXE(Material.NETHERITE_AXE, "<gray>Щитолом", "Отключает щит цели на 5 сек"),
    CLEAVER_AXE(Material.DIAMOND_AXE, "<red>Тесак", "Бьёт всех в 3 блоках от цели (4 урона)"),
    LAUNCHER_AXE(Material.IRON_AXE, "<white>Подбрасыватель", "Подкидывает цель вверх"),
    BLEED_AXE(Material.NETHERITE_AXE, "<dark_red>Кровопуск", "Кровотечение: 1 урон/сек, 5 сек"),
    THROWING_AXE(Material.IRON_AXE, "<gold>Метательный топор", "ПКМ: бросок, 6 урона (кд 2 сек)"),
    // Щиты
    REFLECT_SHIELD(Material.SHIELD, "<aqua>Зеркальный щит", "Блок снаряда: 4 урона стрелку"),
    THORNS_SHIELD(Material.SHIELD, "<green>Шипастый щит", "Блок удара: 3 урона атакующему"),
    BASH_SHIELD(Material.SHIELD, "<yellow>Таранный щит", "Блок удара: отталкивает атакующего"),
    REGEN_SHIELD(Material.SHIELD, "<light_purple>Щит жизни", "Блок: Регенерация II на 3 сек"),
    // Луки
    HOMING_BOW(Material.BOW, "<aqua>Самонаводящийся лук", "Стрела летит в ближайшую цель"),
    EXPLOSIVE_BOW(Material.BOW, "<red>Взрывной лук", "Стрела взрывается"),
    LIGHTNING_BOW(Material.BOW, "<yellow>Лук молний", "Молния в точку попадания"),
    TELEPORT_BOW(Material.BOW, "<dark_purple>Лук телепорта", "Телепорт к месту попадания"),
    POISON_BOW(Material.BOW, "<dark_green>Ядовитый лук", "Яд II на 5 сек"),
    SNIPER_BOW(Material.BOW, "<gray>Снайперский лук", "Быстрая стрела, урон растёт с дистанцией"),
    HARPOON_BOW(Material.BOW, "<blue>Лук-гарпун", "Притягивает цель к тебе"),
    TRIPLE_BOW(Material.BOW, "<gold>Тройной лук", "Три стрелы веером"),
    QUIVER_BOW(Material.BOW, "<white>Лук-колчан", "Не тратит стрелы"),
    // Арбалет
    HEAVY_CROSSBOW(Material.CROSSBOW, "<dark_gray>Тяжёлый арбалет", "+50% урона, Замедление II на 3 сек"),
    // Трезубцы
    THUNDER_TRIDENT(Material.TRIDENT, "<yellow>Трезубец грома", "Молния при попадании в любую погоду"),
    HARPOON_TRIDENT(Material.TRIDENT, "<blue>Трезубец-гарпун", "Притягивает цель к тебе"),
    WARP_TRIDENT(Material.TRIDENT, "<dark_purple>Трезубец перемещения", "Телепорт к трезубцу"),
    // Зелья (ПКМ, мгновенно)
    RAGE_POTION(Material.POTION, "<red>Зелье ярости", "ПКМ: Сила II + Скорость II на 10 сек"),
    HEAL_POTION(Material.POTION, "<light_purple>Зелье лечения", "ПКМ: +4 сердца мгновенно"),
    SHADOW_POTION(Material.POTION, "<dark_gray>Зелье тени", "ПКМ: Невидимость + Скорость на 8 сек"),
    TANK_POTION(Material.POTION, "<gray>Зелье танка", "ПКМ: Сопротивление II + Поглощение II на 10 сек"),
    JUMP_POTION(Material.POTION, "<green>Зелье прыгуна", "ПКМ: Прыгучесть IV + Плавное падение на 10 сек"),
    // Снежки
    FREEZE_BALL(Material.SNOWBALL, "<aqua>Ледяной снежок", "Замедление IV на 3 сек"),
    BLIND_BALL(Material.SNOWBALL, "<dark_gray>Ослепляющий снежок", "Слепота + Тошнота на 4 сек"),
    BOOM_BALL(Material.SNOWBALL, "<red>Снежок-бомба", "Небольшой взрыв"),
    SWAP_BALL(Material.SNOWBALL, "<light_purple>Снежок обмена", "Меняет тебя с целью местами"),
    WEB_BALL(Material.SNOWBALL, "<white>Паутинный снежок", "Паутина на 5 сек"),
    // UHC
    GOLDEN_HEAD(Material.PLAYER_HEAD, "<gold>Золотая голова", "ПКМ: Регенерация II 9 сек + Поглощение 2 мин"),
    BRIDGE_EGG(Material.EGG, "<yellow>Яйцо-мост", "Строит мост под траекторией"),
    INSTANT_WALL(Material.COBBLESTONE_WALL, "<gray>Мгновенная стена", "ПКМ: стена 5x3 перед тобой на 10 сек"),
    DASH_FEATHER(Material.FEATHER, "<white>Перо рывка", "ПКМ: рывок вперёд (кд 3 сек)"),
    HEAL_SOUP(Material.MUSHROOM_STEW, "<gold>Лечебный суп", "ПКМ: +3.5 сердца"),
    // Кровати
    BED_BOMB(Material.RED_BED, "<red>Кровать-бомба", "ПКМ по блоку: взрыв через 1.5 сек"),
    BED_MINE(Material.BLACK_BED, "<dark_red>Кровать-мина", "ПКМ по блоку: мина на 60 сек"),
    // Элитры
    ROCKET_ELYTRA(Material.ELYTRA, "<gold>Реактивные элитры", "Shift в полёте: ускорение (кд 3 сек)"),
    LAUNCH_ELYTRA(Material.ELYTRA, "<aqua>Элитры взлёта", "Shift на земле: взлёт (кд 8 сек)"),
    FEATHER_ELYTRA(Material.ELYTRA, "<white>Перьевые элитры", "Нет урона от падения и удара о стену");

    public final Material material;
    public final String name;
    public final String lore;
    public final String id;

    PvpItem(Material material, String name, String lore) {
        this.material = material;
        this.name = name;
        this.lore = lore;
        this.id = name().toLowerCase(Locale.ROOT);
    }

    public int defaultAmount() {
        return material.getMaxStackSize() >= 16 ? 16 : 1;
    }

    public static PvpItem byId(String id) {
        if (id == null) return null;
        try {
            return valueOf(id.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}

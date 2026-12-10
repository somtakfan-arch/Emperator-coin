package dev.bedsmp.pvppack3;

import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.TextDecoration;
import net.kyori.adventure.text.minimessage.MiniMessage;
import org.bukkit.Color;
import org.bukkit.NamespacedKey;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.ItemMeta;
import org.bukkit.inventory.meta.PotionMeta;
import org.bukkit.persistence.PersistentDataHolder;
import org.bukkit.persistence.PersistentDataType;

import java.util.List;

/** Создание предметов и чтение/запись PDC-тега. */
public final class Items {
    private static final MiniMessage MM = MiniMessage.miniMessage();
    private static NamespacedKey key;

    private Items() {}

    static void init(PvpPack3 plugin) {
        key = new NamespacedKey(plugin, "item");
    }

    public static Component text(String mini) {
        return MM.deserialize(mini).decoration(TextDecoration.ITALIC, false);
    }

    public static ItemStack create(PvpItem item, int amount) {
        ItemStack stack = new ItemStack(item.material, Math.max(1, amount));
        ItemMeta meta = stack.getItemMeta();
        meta.displayName(text(item.name));
        meta.lore(List.of(text("<gray>" + item.lore), text("<dark_gray>bedsmp:" + item.id)));
        meta.setEnchantmentGlintOverride(true);
        if (meta instanceof PotionMeta pm) pm.setColor(potionColor(item));
        meta.getPersistentDataContainer().set(key, PersistentDataType.STRING, item.id);
        stack.setItemMeta(meta);
        return stack;
    }

    /** Тег предмета или null. Имя предмета не важно: переименование на наковальне ничего не ломает. */
    public static PvpItem of(ItemStack stack) {
        if (stack == null || stack.isEmpty() || !stack.hasItemMeta()) return null;
        return PvpItem.byId(stack.getItemMeta().getPersistentDataContainer().get(key, PersistentDataType.STRING));
    }

    /** Тег на сущности (снаряде) или null. */
    public static PvpItem of(PersistentDataHolder holder) {
        if (holder == null) return null;
        return PvpItem.byId(holder.getPersistentDataContainer().get(key, PersistentDataType.STRING));
    }

    public static void tag(PersistentDataHolder holder, PvpItem item) {
        holder.getPersistentDataContainer().set(key, PersistentDataType.STRING, item.id);
    }

    private static Color potionColor(PvpItem item) {
        return switch (item) {
            case RAGE_POTION -> Color.RED;
            case HEAL_POTION -> Color.FUCHSIA;
            case SHADOW_POTION -> Color.fromRGB(0x303030);
            case TANK_POTION -> Color.GRAY;
            case JUMP_POTION -> Color.LIME;
            default -> Color.WHITE;
        };
    }
}

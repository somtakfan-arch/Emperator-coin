package fr.skindeep.paper.item;

import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.TextDecoration;
import net.kyori.adventure.text.minimessage.MiniMessage;
import org.bukkit.Bukkit;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.ShapelessRecipe;
import org.bukkit.inventory.meta.ItemMeta;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.plugin.java.JavaPlugin;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Предметы сил. Предмет узнаётся по метке в PersistentDataContainer, а не по названию,
 * так что переименованный на наковальне обычный предмет силой не станет.
 */
public final class PowerItems {
    private final JavaPlugin plugin;
    private final NamespacedKey key;
    private final Map<Power, NamespacedKey> recipes = new EnumMap<>(Power.class);

    public PowerItems(JavaPlugin plugin) {
        this.plugin = plugin;
        this.key = new NamespacedKey(plugin, "power");
    }

    public Power of(ItemStack item) {
        if (item == null || item.isEmpty() || !item.hasItemMeta()) return null;
        String id = item.getItemMeta().getPersistentDataContainer().get(key, PersistentDataType.STRING);
        return id == null ? null : Power.byId(id);
    }

    public ItemStack create(Power p) {
        ConfigurationSection c = section(p);
        Material m = Material.matchMaterial(c == null ? "" : c.getString("material", ""));
        if (m == null || !m.isItem()) m = Material.AMETHYST_SHARD;
        ItemStack item = new ItemStack(m);
        ItemMeta meta = item.getItemMeta();
        MiniMessage mm = MiniMessage.miniMessage();
        meta.displayName(mm.deserialize(c == null ? p.id() : c.getString("name", p.id())).decoration(TextDecoration.ITALIC, false));
        List<Component> lore = new ArrayList<>();
        if (c != null) for (String line : c.getStringList("lore")) lore.add(mm.deserialize(line).decoration(TextDecoration.ITALIC, false));
        meta.lore(lore);
        meta.setEnchantmentGlintOverride(true);
        meta.setMaxStackSize(1);
        meta.getPersistentDataContainer().set(key, PersistentDataType.STRING, p.id());
        item.setItemMeta(meta);
        return item;
    }

    private ConfigurationSection section(Power p) {
        return plugin.getConfig().getConfigurationSection("items." + p.id());
    }

    /** Крафты из конфига (items.<id>.recipe — список ингредиентов, без формы). */
    public void registerRecipes() {
        unregisterRecipes();
        if (!plugin.getConfig().getBoolean("recipes", true)) return;
        for (Power p : Power.values()) {
            ConfigurationSection c = section(p);
            if (c == null) continue;
            List<String> parts = c.getStringList("recipe");
            if (parts.isEmpty() || parts.size() > 9) continue;
            NamespacedKey rk = new NamespacedKey(plugin, "power_" + p.id());
            ShapelessRecipe r = new ShapelessRecipe(rk, create(p));
            boolean ok = true;
            for (String part : parts) {
                Material m = Material.matchMaterial(part);
                if (m == null || !m.isItem()) {
                    plugin.getLogger().warning("Крафт " + p.id() + ": неизвестный предмет " + part);
                    ok = false;
                    break;
                }
                r.addIngredient(m);
            }
            if (!ok) continue;
            Bukkit.addRecipe(r, true);
            recipes.put(p, rk);
        }
    }

    public void unregisterRecipes() {
        for (NamespacedKey k : recipes.values()) Bukkit.removeRecipe(k, true);
        recipes.clear();
    }

    public NamespacedKey recipeKey(Power p) {
        return recipes.get(p);
    }
}

package fr.skindeep.paper;

import fr.skindeep.paper.item.PowerItems;
import fr.skindeep.paper.power.PowerListener;
import fr.skindeep.paper.power.Powers;
import fr.skindeep.paper.skin.Skins;
import fr.skindeep.paper.swarm.Swarm;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.MiniMessage;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import org.bukkit.Bukkit;
import org.bukkit.NamespacedKey;
import org.bukkit.World;
import org.bukkit.command.CommandSender;
import org.bukkit.command.PluginCommand;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

public final class SkinDeepPlugin extends JavaPlugin {
    private Skins skins;
    private Powers powers;
    private PowerItems items;
    private final Set<UUID> ownTeleports = new HashSet<>();

    @Override
    public void onEnable() {
        saveDefaultConfig();
        Swarm.TAG = new NamespacedKey(this, "swarm");
        skins = new Skins(this);
        powers = new Powers(this);
        items = new PowerItems(this);
        items.registerRecipes();

        PluginCommand cmd = getCommand("skindeep");
        if (cmd != null) {
            SkinDeepCommand c = new SkinDeepCommand(this);
            cmd.setExecutor(c);
            cmd.setTabCompleter(c);
        }
        Bukkit.getPluginManager().registerEvents(new PowerListener(this, powers), this);
        Bukkit.getScheduler().runTaskTimer(this, powers::tick, 1L, 1L);

        for (World w : Bukkit.getWorlds()) Swarm.sweep(w.getEntities());
        for (Player p : Bukkit.getOnlinePlayers()) skins.preload(p);
    }

    @Override
    public void onDisable() {
        if (powers != null) powers.endAll();
        if (items != null) items.unregisterRecipes();
    }

    public void reload() {
        reloadConfig();
        skins.reload();
        items.registerRecipes();
        for (Player p : Bukkit.getOnlinePlayers()) skins.preload(p);
    }

    public Skins skins() {
        return skins;
    }

    public PowerItems items() {
        return items;
    }

    public Powers powers() {
        return powers;
    }

    /** Наш собственный телепорт — его не надо считать внешним (он не ломает маскировку). */
    public void allowTeleport(Player p) {
        ownTeleports.add(p.getUniqueId());
    }

    public boolean consumeAllowedTeleport(Player p) {
        return ownTeleports.remove(p.getUniqueId());
    }

    /** Сообщение из конфига над хотбаром. */
    public void say(CommandSender to, String key) {
        say(to, key, null);
    }

    public void say(CommandSender to, String key, Component name) {
        String raw = getConfig().getString("messages." + key, key);
        Component c = name == null
                ? MiniMessage.miniMessage().deserialize(raw)
                : MiniMessage.miniMessage().deserialize(raw, Placeholder.component("name", name));
        if (to instanceof Player p) p.sendActionBar(c);
        else to.sendMessage(c);
    }
}

package dev.bedsmp.pvppack3;

import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.command.PluginCommand;
import org.bukkit.entity.Entity;
import org.bukkit.entity.LivingEntity;
import org.bukkit.plugin.java.JavaPlugin;

public final class PvpPack3 extends JavaPlugin {
    private Regions regions;
    private TempBlocks tempBlocks;
    private Cooldowns cooldowns;
    private Mines mines;
    private ProjectileListener projectiles;
    private boolean debug;
    /** Защита от рекурсии, когда мы сами наносим урон (тесак, кровотечение, шипы). */
    private boolean internalDamage;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        debug = getConfig().getBoolean("debug", false);
        Items.init(this);
        regions = new Regions();
        tempBlocks = new TempBlocks(this);
        cooldowns = new Cooldowns();
        mines = new Mines(this);

        var pm = getServer().getPluginManager();
        pm.registerEvents(tempBlocks, this);
        pm.registerEvents(new CombatListener(this), this);
        pm.registerEvents(new InteractListener(this), this);
        projectiles = new ProjectileListener(this);
        pm.registerEvents(projectiles, this);
        pm.registerEvents(new ElytraListener(this), this);

        Commands commands = new Commands(this);
        for (String name : new String[]{"pvpitem3", "pvpall3", "p3debug"}) {
            PluginCommand cmd = getCommand(name);
            if (cmd == null) {
                getLogger().severe("Команда /" + name + " не найдена в plugin.yml");
                continue;
            }
            cmd.setExecutor(commands);
            cmd.setTabCompleter(commands);
        }
        mines.start();
        getLogger().info("Загружено предметов: " + PvpItem.values().length
                + ", WorldGuard: " + (regions.hooked() ? "подключён" : "НЕ найден (регионы не проверяются)")
                + ", debug: " + debug);
    }

    @Override
    public void onDisable() {
        if (tempBlocks != null) tempBlocks.revertAll();
        if (mines != null) mines.clear();
    }

    public Regions regions() { return regions; }
    public TempBlocks tempBlocks() { return tempBlocks; }
    public Cooldowns cooldowns() { return cooldowns; }
    public Mines mines() { return mines; }
    public ProjectileListener projectiles() { return projectiles; }

    public boolean debug() { return debug; }

    public void setDebug(boolean value) {
        debug = value;
        getConfig().set("debug", value);
        saveConfig();
    }

    public void debug(String msg) {
        if (debug) getLogger().info("[debug] " + msg);
    }

    public boolean isInternalDamage() { return internalDamage; }

    /** Урон от имени source без повторного срабатывания наших эффектов. */
    public void dealDamage(LivingEntity target, double amount, Entity source) {
        if (target == null || target.isDead()) return;
        internalDamage = true;
        try {
            target.setNoDamageTicks(0);
            if (source != null) target.damage(amount, source);
            else target.damage(amount);
        } finally {
            internalDamage = false;
        }
    }

    /** Взрыв с проверкой регионов WG. false, если взрыв запрещён. */
    public boolean explode(Location loc, float power, Entity source) {
        if (regions.inRegion(loc)) {
            debug("взрыв отменён: регион WG в " + fmt(loc));
            return false;
        }
        boolean fire = getConfig().getBoolean("explosions-set-fire", false);
        boolean breakBlocks = getConfig().getBoolean("explosions-break-blocks", true);
        loc.getWorld().createExplosion(loc, power, fire, breakBlocks, source);
        debug("взрыв " + power + " в " + fmt(loc));
        return true;
    }

    public Material bridgeBlock() {
        Material m = Material.matchMaterial(getConfig().getString("bridge-block", "COBBLESTONE"));
        return m != null && m.isBlock() ? m : Material.COBBLESTONE;
    }

    public static String fmt(Location l) {
        return l.getWorld().getName() + " " + l.getBlockX() + " " + l.getBlockY() + " " + l.getBlockZ();
    }
}

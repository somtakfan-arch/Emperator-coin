package dev.bedsmp.pvppack3;

import org.bukkit.Particle;
import org.bukkit.Sound;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.entity.EntityDamageEvent;
import org.bukkit.event.player.PlayerToggleSneakEvent;
import org.bukkit.util.Vector;

public final class ElytraListener implements Listener {
    private final PvpPack3 plugin;

    ElytraListener(PvpPack3 plugin) {
        this.plugin = plugin;
    }

    @EventHandler(ignoreCancelled = true)
    public void onSneak(PlayerToggleSneakEvent e) {
        if (!e.isSneaking()) return;
        Player p = e.getPlayer();
        PvpItem item = Items.of(p.getInventory().getChestplate());
        if (item == null) return;
        if (item == PvpItem.ROCKET_ELYTRA && p.isGliding()) {
            if (!plugin.cooldowns().use(p, item, 3000)) return;
            Vector v = p.getVelocity().add(p.getLocation().getDirection().multiply(1.5));
            if (v.length() > 3.0) v.normalize().multiply(3.0);
            p.setVelocity(v);
            p.getWorld().spawnParticle(Particle.FIREWORK, p.getLocation(), 15, 0.2, 0.2, 0.2, 0.05);
            p.playSound(p.getLocation(), Sound.ENTITY_FIREWORK_ROCKET_LAUNCH, 1f, 1f);
            plugin.debug("ускорение элитр у " + p.getName());
        } else if (item == PvpItem.LAUNCH_ELYTRA && !p.isGliding() && ((org.bukkit.entity.Entity) p).isOnGround()) {
            if (!plugin.cooldowns().use(p, item, 8000)) return;
            p.setVelocity(new Vector(0, 1.8, 0));
            p.playSound(p.getLocation(), Sound.ENTITY_BREEZE_JUMP, 1f, 1f);
            plugin.getServer().getScheduler().runTaskLater(plugin, () -> {
                if (p.isOnline() && !((org.bukkit.entity.Entity) p).isOnGround()) p.setGliding(true);
            }, 12L);
            plugin.debug("взлёт элитр у " + p.getName());
        }
    }

    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void onDamage(EntityDamageEvent e) {
        if (!(e.getEntity() instanceof Player p)) return;
        if (e.getCause() != EntityDamageEvent.DamageCause.FALL && e.getCause() != EntityDamageEvent.DamageCause.FLY_INTO_WALL) return;
        if (Items.of(p.getInventory().getChestplate()) == PvpItem.FEATHER_ELYTRA) {
            e.setCancelled(true);
            plugin.debug("перьевые элитры: отменён урон " + e.getCause() + " у " + p.getName());
        }
    }
}

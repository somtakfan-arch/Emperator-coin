package dev.bedsmp.pvppack3;

import org.bukkit.Material;
import org.bukkit.Particle;
import org.bukkit.Sound;
import org.bukkit.attribute.Attribute;
import org.bukkit.entity.Entity;
import org.bukkit.entity.LivingEntity;
import org.bukkit.entity.Player;
import org.bukkit.entity.Projectile;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.entity.EntityDamageByEntityEvent;
import org.bukkit.event.entity.EntityDamageEvent.DamageCause;
import org.bukkit.inventory.ItemStack;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.potion.PotionEffect;
import org.bukkit.potion.PotionEffectType;
import org.bukkit.scheduler.BukkitRunnable;
import org.bukkit.util.Vector;

import java.util.concurrent.ThreadLocalRandom;

/** Мечи, топоры, щиты и модификаторы урона снарядов. */
public final class CombatListener implements Listener {
    private final PvpPack3 plugin;

    CombatListener(PvpPack3 plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void onDamage(EntityDamageByEntityEvent e) {
        if (plugin.isInternalDamage()) return;
        if (!(e.getEntity() instanceof LivingEntity victim)) return;

        if (victim instanceof Player vp && vp.isBlocking()) handleShield(vp, e.getDamager());

        if (e.getDamager() instanceof Projectile proj) {
            handleProjectile(e, proj, victim);
            return;
        }
        if (!(e.getDamager() instanceof Player p)) return;
        if (e.getCause() != DamageCause.ENTITY_ATTACK && e.getCause() != DamageCause.ENTITY_SWEEP_ATTACK) return;

        PvpItem item = Items.of(p.getInventory().getItemInMainHand());
        if (item == null) return;
        plugin.debug("удар " + item.id + ": " + p.getName() + " -> " + victim.getName() + ", урон " + e.getDamage());

        switch (item) {
            case VAMPIRE_SWORD -> {
                double max = p.getAttribute(Attribute.MAX_HEALTH).getValue();
                p.setHealth(Math.min(max, p.getHealth() + e.getFinalDamage() * 0.25));
                p.getWorld().spawnParticle(Particle.HEART, p.getLocation().add(0, 2, 0), 2);
            }
            case FROST_SWORD -> effect(victim, PotionEffectType.SLOWNESS, 60, 1);
            case VENOM_SWORD -> effect(victim, PotionEffectType.POISON, 60, 1);
            case THUNDER_SWORD -> {
                if (ThreadLocalRandom.current().nextDouble() < 0.2) {
                    victim.getWorld().strikeLightningEffect(victim.getLocation());
                    e.setDamage(e.getDamage() + 4);
                }
            }
            case BLAZE_SWORD -> {
                victim.setFireTicks(Math.max(victim.getFireTicks(), 100));
                e.setDamage(e.getDamage() + 2);
            }
            case WITHER_SWORD -> effect(victim, PotionEffectType.WITHER, 60, 1);
            case BERSERK_SWORD -> {
                double ratio = p.getHealth() / p.getAttribute(Attribute.MAX_HEALTH).getValue();
                e.setDamage(e.getDamage() * (1 + (1 - ratio) * 0.8));
            }
            case SHIELDBREAKER_AXE -> {
                if (victim instanceof Player vp) {
                    vp.setCooldown(Material.SHIELD, 100);
                    if (vp.isBlocking()) vp.clearActiveItem();
                    vp.getWorld().playSound(vp.getLocation(), Sound.ITEM_SHIELD_BREAK, 1f, 1f);
                }
            }
            case CLEAVER_AXE -> {
                for (Entity n : victim.getNearbyEntities(3, 3, 3)) {
                    if (n instanceof LivingEntity le && n != p && n != victim) plugin.dealDamage(le, 4, p);
                }
                victim.getWorld().spawnParticle(Particle.SWEEP_ATTACK, victim.getLocation().add(0, 1, 0), 3, 1, 0.2, 1);
            }
            case LAUNCHER_AXE -> plugin.getServer().getScheduler().runTask(plugin, () -> {
                Vector v = victim.getVelocity();
                victim.setVelocity(v.setY(1.0));
            });
            case BLEED_AXE -> new BukkitRunnable() {
                int left = 5;

                @Override
                public void run() {
                    if (left-- <= 0 || !victim.isValid() || victim.isDead()) {
                        cancel();
                        return;
                    }
                    victim.getWorld().spawnParticle(Particle.BLOCK, victim.getLocation().add(0, 1, 0), 10,
                            0.2, 0.4, 0.2, Material.REDSTONE_BLOCK.createBlockData());
                    plugin.dealDamage(victim, 1, p.isOnline() ? p : null);
                }
            }.runTaskTimer(plugin, 20L, 20L);
            default -> { }
        }
    }

    private void handleShield(Player vp, Entity damager) {
        PvpItem shield = shieldOf(vp);
        if (shield == null) return;
        LivingEntity attacker = null;
        if (damager instanceof Projectile proj && proj.getShooter() instanceof LivingEntity s) attacker = s;
        else if (damager instanceof LivingEntity le) attacker = le;
        plugin.debug("блок щитом " + shield.id + " у " + vp.getName());

        switch (shield) {
            case REFLECT_SHIELD -> {
                if (damager instanceof Projectile && attacker != null && attacker != vp) plugin.dealDamage(attacker, 4, vp);
            }
            case THORNS_SHIELD -> {
                if (!(damager instanceof Projectile) && attacker != null) plugin.dealDamage(attacker, 3, vp);
            }
            case BASH_SHIELD -> {
                if (!(damager instanceof Projectile) && attacker != null) {
                    LivingEntity a = attacker;
                    plugin.getServer().getScheduler().runTask(plugin, () -> {
                        Vector push = a.getLocation().toVector().subtract(vp.getLocation().toVector());
                        if (push.lengthSquared() < 1e-4) push = vp.getLocation().getDirection();
                        a.setVelocity(push.setY(0).normalize().multiply(1.4).setY(0.45));
                    });
                }
            }
            case REGEN_SHIELD -> effect(vp, PotionEffectType.REGENERATION, 60, 1);
            default -> { }
        }
    }

    private PvpItem shieldOf(Player p) {
        for (ItemStack s : new ItemStack[]{p.getInventory().getItemInOffHand(), p.getInventory().getItemInMainHand()}) {
            if (s.getType() == Material.SHIELD) {
                PvpItem id = Items.of(s);
                if (id != null) return id;
            }
        }
        return null;
    }

    private void handleProjectile(EntityDamageByEntityEvent e, Projectile proj, LivingEntity victim) {
        PvpItem item = Items.of(proj);
        if (item == null) return;
        plugin.debug("урон снарядом " + item.id + " по " + victim.getName() + ", урон " + e.getDamage());
        switch (item) {
            case SNIPER_BOW -> {
                var o = proj.getPersistentDataContainer().get(ProjectileListener.originKey(), PersistentDataType.LIST.doubles());
                if (o != null && o.size() == 3) {
                    double dist = victim.getLocation().toVector().distance(new Vector(o.get(0), o.get(1), o.get(2)));
                    e.setDamage(e.getDamage() * (1 + Math.min(dist / 40.0, 1.0)));
                }
            }
            case HEAVY_CROSSBOW -> {
                e.setDamage(e.getDamage() * 1.5);
                effect(victim, PotionEffectType.SLOWNESS, 60, 1);
            }
            default -> { }
        }
    }

    static void effect(LivingEntity e, PotionEffectType type, int ticks, int amp) {
        e.addPotionEffect(new PotionEffect(type, ticks, amp, false, true, true));
    }
}

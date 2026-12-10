package dev.bedsmp.pvppack3;

import org.bukkit.GameMode;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.Particle;
import org.bukkit.block.Block;
import org.bukkit.entity.AbstractArrow;
import org.bukkit.entity.Arrow;
import org.bukkit.entity.ArmorStand;
import org.bukkit.entity.Egg;
import org.bukkit.entity.Entity;
import org.bukkit.entity.LivingEntity;
import org.bukkit.entity.Player;
import org.bukkit.entity.Projectile;
import org.bukkit.entity.Trident;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.entity.EntityShootBowEvent;
import org.bukkit.event.entity.ProjectileHitEvent;
import org.bukkit.event.entity.ProjectileLaunchEvent;
import org.bukkit.event.player.PlayerEggThrowEvent;
import org.bukkit.event.player.PlayerTeleportEvent;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.potion.PotionEffectType;
import org.bukkit.scheduler.BukkitRunnable;
import org.bukkit.util.Vector;

import java.util.List;

import static dev.bedsmp.pvppack3.CombatListener.effect;

/** Луки, арбалет, трезубцы, снежки, яйцо-мост. Тег предмета копируется в PDC снаряда. */
public final class ProjectileListener implements Listener {
    private static NamespacedKey originKey;
    private final PvpPack3 plugin;

    ProjectileListener(PvpPack3 plugin) {
        this.plugin = plugin;
        originKey = new NamespacedKey(plugin, "origin");
    }

    static NamespacedKey originKey() {
        return originKey;
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onShoot(EntityShootBowEvent e) {
        PvpItem item = Items.of(e.getBow());
        if (item == null) return;
        Entity proj = e.getProjectile();
        Items.tag(proj, item);
        plugin.debug("выстрел " + item.id + " от " + e.getEntity().getName() + ", снаряд " + proj.getType());

        switch (item) {
            case HOMING_BOW -> homing(proj, e.getEntity());
            case SNIPER_BOW -> {
                proj.setVelocity(proj.getVelocity().multiply(2.0));
                Location l = e.getEntity().getLocation();
                proj.getPersistentDataContainer().set(originKey, PersistentDataType.LIST.doubles(),
                        List.of(l.getX(), l.getY(), l.getZ()));
            }
            case TRIPLE_BOW -> {
                if (!(e.getEntity() instanceof Player p)) break;
                for (int angle : new int[]{-10, 10}) {
                    Vector v = proj.getVelocity().clone().rotateAroundY(Math.toRadians(angle));
                    Arrow extra = p.launchProjectile(Arrow.class, v);
                    extra.setPickupStatus(AbstractArrow.PickupStatus.DISALLOWED);
                    if (proj instanceof AbstractArrow a) extra.setCritical(a.isCritical());
                }
            }
            case QUIVER_BOW -> {
                e.setConsumeItem(false);
                if (proj instanceof AbstractArrow a) a.setPickupStatus(AbstractArrow.PickupStatus.CREATIVE_ONLY);
                if (e.getEntity() instanceof Player p) plugin.getServer().getScheduler().runTask(plugin, p::updateInventory);
            }
            default -> { }
        }
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onLaunch(ProjectileLaunchEvent e) {
        if (!(e.getEntity() instanceof Trident t)) return;
        PvpItem item = Items.of(t.getItemStack());
        if (item == null) return;
        Items.tag(t, item);
        plugin.debug("бросок трезубца " + item.id);
    }

    @EventHandler
    public void onEggThrow(PlayerEggThrowEvent e) {
        if (Items.of(e.getEgg()) != null) e.setHatching(false);
    }

    @EventHandler(priority = EventPriority.HIGH)
    public void onHit(ProjectileHitEvent e) {
        Projectile proj = e.getEntity();
        PvpItem item = Items.of(proj);
        if (item == null) return;
        LivingEntity shooter = proj.getShooter() instanceof LivingEntity s ? s : null;
        LivingEntity target = e.getHitEntity() instanceof LivingEntity le && le != shooter ? le : null;
        Location loc = e.getHitBlock() != null && e.getHitBlockFace() != null
                ? e.getHitBlock().getRelative(e.getHitBlockFace()).getLocation().add(0.5, 0, 0.5)
                : proj.getLocation();
        plugin.debug("попадание " + item.id + " в " + PvpPack3.fmt(loc)
                + (target != null ? ", цель " + target.getName() : ""));

        switch (item) {
            case EXPLOSIVE_BOW -> {
                plugin.explode(proj.getLocation(), 2.5f, shooter);
                proj.remove();
            }
            case LIGHTNING_BOW, THUNDER_TRIDENT -> loc.getWorld().strikeLightning(target != null ? target.getLocation() : loc);
            case TELEPORT_BOW, WARP_TRIDENT -> {
                if (shooter instanceof Player p && !proj.getWorld().equals(p.getWorld())) break;
                if (shooter instanceof Player p) {
                    Location to = (target != null ? target.getLocation() : loc).clone();
                    to.setYaw(p.getLocation().getYaw());
                    to.setPitch(p.getLocation().getPitch());
                    p.teleport(to, PlayerTeleportEvent.TeleportCause.PLUGIN);
                    p.setFallDistance(0);
                }
                if (item == PvpItem.TELEPORT_BOW) proj.remove();
            }
            case POISON_BOW -> { if (target != null) effect(target, PotionEffectType.POISON, 100, 1); }
            case HARPOON_BOW, HARPOON_TRIDENT -> { if (target != null && shooter != null) pull(target, shooter); }
            case FREEZE_BALL -> { if (target != null) effect(target, PotionEffectType.SLOWNESS, 60, 3); }
            case BLIND_BALL -> {
                if (target != null) {
                    effect(target, PotionEffectType.BLINDNESS, 80, 0);
                    effect(target, PotionEffectType.NAUSEA, 80, 0);
                }
            }
            case BOOM_BALL -> plugin.explode(proj.getLocation(), 2.0f, shooter);
            case SWAP_BALL -> {
                if (target != null && shooter != null && target.getWorld().equals(shooter.getWorld())) {
                    Location a = shooter.getLocation(), b = target.getLocation();
                    shooter.teleport(b);
                    target.teleport(a);
                }
            }
            case WEB_BALL -> {
                Block b = target != null ? target.getLocation().getBlock() : loc.getBlock();
                plugin.tempBlocks().place(b, Material.COBWEB, 100);
            }
            case THROWING_AXE -> { if (target != null) plugin.dealDamage(target, 6, shooter); }
            default -> { }
        }
    }

    private void pull(LivingEntity target, LivingEntity to) {
        plugin.getServer().getScheduler().runTask(plugin, () -> {
            Vector d = to.getLocation().toVector().subtract(target.getLocation().toVector());
            double dist = d.length();
            if (dist < 0.5) return;
            target.setVelocity(d.normalize().multiply(Math.min(2.5, 0.6 + dist * 0.12)).setY(0.45));
        });
    }

    private void homing(Entity proj, LivingEntity shooter) {
        new BukkitRunnable() {
            int ticks;
            LivingEntity target;

            @Override
            public void run() {
                if (ticks++ > 100 || !proj.isValid() || (proj instanceof AbstractArrow a && a.isInBlock())) {
                    cancel();
                    return;
                }
                if (target == null || !target.isValid() || target.isDead()) target = findTarget(proj, shooter);
                if (target == null) return;
                Vector to = target.getBoundingBox().getCenter().subtract(proj.getLocation().toVector());
                Vector vel = proj.getVelocity();
                double speed = Math.max(vel.length(), 1.2);
                proj.setVelocity(vel.normalize().multiply(0.7).add(to.normalize().multiply(0.3)).normalize().multiply(speed));
                proj.getWorld().spawnParticle(Particle.END_ROD, proj.getLocation(), 1, 0, 0, 0, 0);
            }
        }.runTaskTimer(plugin, 2L, 1L);
    }

    private static LivingEntity findTarget(Entity proj, LivingEntity shooter) {
        Vector dir = proj.getVelocity().clone().normalize();
        LivingEntity best = null;
        double bestDist = Double.MAX_VALUE;
        for (Entity n : proj.getNearbyEntities(25, 25, 25)) {
            if (!(n instanceof LivingEntity le) || le == shooter || le instanceof ArmorStand || le.isDead()) continue;
            if (le instanceof Player p && (p.getGameMode() == GameMode.CREATIVE || p.getGameMode() == GameMode.SPECTATOR)) continue;
            Vector to = le.getBoundingBox().getCenter().subtract(proj.getLocation().toVector());
            double dist = to.length();
            if (dist < 0.01 || to.normalize().dot(dir) < 0.5) continue; // только впереди, конус ~60°
            if (!le.hasLineOfSight(proj)) continue;
            if (dist < bestDist) {
                bestDist = dist;
                best = le;
            }
        }
        return best;
    }

    /** Мост: ставит блоки под летящим яйцом, только в воздух и вне регионов WG. */
    void bridge(Egg egg) {
        Material mat = plugin.bridgeBlock();
        new BukkitRunnable() {
            int ticks, placed;

            @Override
            public void run() {
                if (ticks++ > 60 || placed >= 40 || !egg.isValid()) {
                    cancel();
                    return;
                }
                Block b = egg.getLocation().subtract(0, 2, 0).getBlock();
                if (!b.getType().isAir()) return;
                if (plugin.regions().inRegion(b.getLocation())) {
                    plugin.debug("мост: регион WG в " + PvpPack3.fmt(b.getLocation()));
                    return;
                }
                b.setType(mat);
                placed++;
            }
        }.runTaskTimer(plugin, 2L, 1L);
    }
}

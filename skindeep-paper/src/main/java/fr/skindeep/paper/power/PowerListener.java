package fr.skindeep.paper.power;

import fr.skindeep.paper.SkinDeepPlugin;
import fr.skindeep.paper.swarm.Swarm;
import org.bukkit.Location;
import org.bukkit.entity.*;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.block.Action;
import org.bukkit.event.entity.*;
import org.bukkit.event.player.*;
import org.bukkit.event.vehicle.VehicleDamageEvent;
import org.bukkit.event.vehicle.VehicleDestroyEvent;
import org.bukkit.event.vehicle.VehicleExitEvent;
import org.bukkit.event.world.EntitiesLoadEvent;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.util.Vector;

/** Перевод событий сервера в силы роя. Клавиши мода заменены тем, что сервер видит сам. */
public final class PowerListener implements Listener {
    private final SkinDeepPlugin plugin;
    private final Powers powers;

    public PowerListener(SkinDeepPlugin plugin, Powers powers) {
        this.plugin = plugin;
        this.powers = powers;
    }

    // ───────── управление ─────────

    /** F: с Shift — форма роя, без Shift в рое — перенос. */
    @EventHandler(ignoreCancelled = true)
    public void onSwap(PlayerSwapHandItemsEvent e) {
        Player p = e.getPlayer();
        if (p.isSneaking()) {
            if (!p.hasPermission("skindeep.use")) return;
            e.setCancelled(true);
            powers.toggle(p);
            return;
        }
        if (powers.inSwarm(p)) {
            e.setCancelled(true);
            powers.transferKey(p);
        }
    }

    @EventHandler(priority = EventPriority.LOW)
    public void onInteract(PlayerInteractEvent e) {
        Player p = e.getPlayer();
        if (!powers.inSwarm(p)) return;
        Action a = e.getAction();
        if (a == Action.PHYSICAL) return;
        if (powers.aiming(p)) {
            if (e.getHand() != EquipmentSlot.HAND) {
                e.setCancelled(true);
                return;
            }
            if (a == Action.LEFT_CLICK_AIR || a == Action.LEFT_CLICK_BLOCK) powers.cancelAim(p);
            else powers.confirmAim(p);
            e.setCancelled(true);
            return;
        }
        if (!p.isSneaking() || e.getHand() != EquipmentSlot.HAND) return;
        if (a != Action.RIGHT_CLICK_AIR && a != Action.RIGHT_CLICK_BLOCK) return;
        if (p.getInventory().getItemInMainHand().isEmpty() && powers.leaveMob(p)) {
            e.setCancelled(true);
            return;
        }
        if (powers.useItem(p, p.getInventory().getItemInMainHand())) e.setCancelled(true);
    }

    @EventHandler(priority = EventPriority.LOW, ignoreCancelled = true)
    public void onInteractEntity(PlayerInteractEntityEvent e) {
        Player p = e.getPlayer();
        if (e.getHand() != EquipmentSlot.HAND || !p.isSneaking() || !powers.inSwarm(p)) return;
        if (powers.form(p) != Form.CUBE) return;
        if (powers.mobForm(p, e.getRightClicked())) e.setCancelled(true);
    }

    @EventHandler
    public void onInput(PlayerInputEvent e) {
        // Ввод читается в тике через getCurrentInput(); событие нужно только чтобы сразу отцепиться по Shift
        Player p = e.getPlayer();
        if (e.getInput().isSneak() && powers.form(p) == Form.CLIMB) powers.climbCommand(p);
    }

    /** В формах блока, жидкости и в полёте игрок стоит на месте, но может крутить головой. */
    @EventHandler(ignoreCancelled = true)
    public void onMove(PlayerMoveEvent e) {
        Session s = powers.session(e.getPlayer());
        if (s == null || !s.frozen()) return;
        Location from = e.getFrom(), to = e.getTo();
        if (from.getX() != to.getX() || from.getY() != to.getY() || from.getZ() != to.getZ()) {
            Location back = from.clone();
            back.setYaw(to.getYaw());
            back.setPitch(to.getPitch());
            e.setTo(back);
        }
    }

    @EventHandler(ignoreCancelled = true)
    public void onTeleport(PlayerTeleportEvent e) {
        Player p = e.getPlayer();
        if (plugin.consumeAllowedTeleport(p)) return;
        Session s = powers.session(p);
        if (s == null) return;
        if (s.form == Form.BLOCK || s.form == Form.FLUID) powers.undisguise(s, true);
        else if (s.form == Form.BOAT) powers.unboat(s, true);
    }

    // ───────── урон ─────────

    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void onDamage(EntityDamageEvent e) {
        Entity victim = e.getEntity();

        // Копия моба неуязвима, урон идёт игроку
        if (Swarm.isOurs(victim) && !(victim instanceof Player)) {
            e.setCancelled(true);
            Player owner = powers.copyOwner(victim);
            if (owner != null && e instanceof EntityDamageByEntityEvent by && by.getDamager() != owner) {
                owner.damage(e.getDamage(), by.getDamager());
            }
            return;
        }
        if (!(victim instanceof Player p) || !powers.inSwarm(p)) return;

        switch (e.getCause()) {
            case FALL -> {
                double factor = plugin.getConfig().getDouble("fall.damage-factor", 0.5);
                double minHealth = plugin.getConfig().getDouble("fall.min-health", 1.0);
                double dmg = e.getDamage() * factor;
                dmg = Math.min(dmg, Math.max(0, p.getHealth() - minHealth));
                if (dmg <= 0) e.setCancelled(true);
                else e.setDamage(dmg);
                return;
            }
            case BLOCK_EXPLOSION, ENTITY_EXPLOSION -> {
                Vector push = null;
                if (e instanceof EntityDamageByEntityEvent by) push = p.getLocation().toVector().subtract(by.getDamager().getLocation().toVector());
                powers.hit(p, 1.0, push, true);
            }
            default -> {
                if (e instanceof EntityDamageByEntityEvent by) {
                    Vector push = p.getLocation().toVector().subtract(by.getDamager().getLocation().toVector());
                    powers.hit(p, 0.25, push, false);
                }
            }
        }
        powers.damaged(p);
    }

    /** Снаряды пролетают сквозь рой. */
    @EventHandler(ignoreCancelled = true)
    public void onProjectile(ProjectileHitEvent e) {
        if (!(e.getHitEntity() instanceof Player p)) return;
        Form f = powers.form(p);
        if (f == Form.CUBE || f == Form.CLIMB || f == Form.TRANSFER || f == Form.ENTERING) {
            e.setCancelled(true);
            powers.parted(p);
        }
    }

    /** Мобы не охотятся на копию моба — только на самого игрока. */
    @EventHandler(ignoreCancelled = true)
    public void onTarget(EntityTargetEvent e) {
        if (e.getTarget() != null && Swarm.isOurs(e.getTarget()) && !(e.getTarget() instanceof Player)) e.setCancelled(true);
    }

    // ───────── лодка ─────────

    @EventHandler
    public void onVehicleExit(VehicleExitEvent e) {
        if (e.getExited() instanceof Player p && Swarm.isOurs(e.getVehicle())) powers.boatExited(p, e.getVehicle());
    }

    @EventHandler(ignoreCancelled = true)
    public void onVehicleDamage(VehicleDamageEvent e) {
        if (Swarm.isOurs(e.getVehicle())) e.setCancelled(true);
    }

    @EventHandler(ignoreCancelled = true)
    public void onVehicleDestroy(VehicleDestroyEvent e) {
        if (Swarm.isOurs(e.getVehicle())) e.setCancelled(true);
    }

    // ───────── жизненный цикл ─────────

    @EventHandler
    public void onJoin(PlayerJoinEvent e) {
        plugin.skins().preload(e.getPlayer());
    }

    @EventHandler
    public void onQuit(PlayerQuitEvent e) {
        powers.end(e.getPlayer());
        plugin.skins().forget(e.getPlayer().getUniqueId());
    }

    @EventHandler
    public void onDeath(PlayerDeathEvent e) {
        powers.end(e.getEntity());
    }

    @EventHandler
    public void onGameMode(PlayerGameModeChangeEvent e) {
        if (e.getNewGameMode() == org.bukkit.GameMode.SPECTATOR) powers.end(e.getPlayer());
    }

    @EventHandler
    public void onEntitiesLoad(EntitiesLoadEvent e) {
        Swarm.sweep(e.getEntities());
    }
}

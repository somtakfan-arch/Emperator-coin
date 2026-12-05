package fr.skindeep.paper.power;

import fr.skindeep.paper.SkinDeepPlugin;
import fr.skindeep.paper.item.Power;
import fr.skindeep.paper.swarm.Swarm;
import org.bukkit.Location;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.inventory.PrepareItemCraftEvent;
import org.bukkit.inventory.ItemStack;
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

/** Перевод событий сервера в силы роя. Каждая сила включается своим предметом. */
public final class PowerListener implements Listener {
    private final SkinDeepPlugin plugin;
    private final Powers powers;

    public PowerListener(SkinDeepPlugin plugin, Powers powers) {
        this.plugin = plugin;
        this.powers = powers;
    }

    // ───────── управление: только предметами ─────────

    @EventHandler(priority = EventPriority.LOW)
    public void onInteract(PlayerInteractEvent e) {
        if (e.getAction() == Action.PHYSICAL) return;
        Player p = e.getPlayer();
        boolean left = e.getAction() == Action.LEFT_CLICK_AIR || e.getAction() == Action.LEFT_CLICK_BLOCK;

        // ЛКМ любым предметом отменяет прицел переноса
        if (left && powers.aiming(p)) {
            powers.cancelAim(p);
            e.setCancelled(true);
            return;
        }
        Power power = plugin.items().of(e.getItem());
        if (power == null) return;
        // Предмет силы не ставится, не бросается и не используется по-обычному
        e.setCancelled(true);
        if (left) return;
        if (!p.hasPermission("skindeep.use")) {
            plugin.say(p, "no-permission");
            return;
        }
        // ПКМ приходит дважды (по разу на руку) — берём одну
        if (e.getHand() == EquipmentSlot.OFF_HAND && power == plugin.items().of(p.getInventory().getItemInMainHand())) return;

        switch (power) {
            case SWARM -> powers.toggle(p);
            case TRANSFER -> powers.transferKey(p);
            case CLIMB -> powers.climbItem(p);
            case BLOCK -> powers.blockItem(p, e.getAction() == Action.RIGHT_CLICK_BLOCK ? e.getClickedBlock() : null);
            case FLUID -> powers.fluidItem(p, p.isSneaking());
            case MOB -> {
                if (!powers.leaveMob(p) && powers.form(p) != Form.MOB) plugin.say(p, powers.inSwarm(p) ? "mob-unusable" : "need-swarm");
            }
            case BOAT -> powers.boatItem(p);
            case SQUEEZE -> powers.squeezeItem(p);
        }
    }

    @EventHandler(priority = EventPriority.LOW)
    public void onInteractEntity(PlayerInteractEntityEvent e) {
        Player p = e.getPlayer();
        ItemStack item = p.getInventory().getItem(e.getHand());
        Power power = plugin.items().of(item);
        if (power == null) return;
        e.setCancelled(true);
        if (e.getHand() != EquipmentSlot.HAND || !p.hasPermission("skindeep.use")) return;
        if (power == Power.MOB) powers.mobForm(p, e.getRightClicked());
        else if (power == Power.SWARM) powers.toggle(p);
    }

    /** Предмет силы не ставится как блок (на случай, если материал — блок). */
    @EventHandler(ignoreCancelled = true)
    public void onPlace(BlockPlaceEvent e) {
        if (plugin.items().of(e.getItemInHand()) != null) e.setCancelled(true);
    }

    /** И не тратится в крафтах как обычный предмет. */
    @EventHandler(ignoreCancelled = true)
    public void onCraft(PrepareItemCraftEvent e) {
        for (ItemStack it : e.getInventory().getMatrix()) {
            if (plugin.items().of(it) != null) {
                e.getInventory().setResult(null);
                return;
            }
        }
    }

    @EventHandler
    public void onInput(PlayerInputEvent e) {
        if (e.getInput().isSneak() && powers.form(e.getPlayer()) == Form.CLIMB) powers.detach(e.getPlayer());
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

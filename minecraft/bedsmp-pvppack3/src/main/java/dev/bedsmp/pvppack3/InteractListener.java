package dev.bedsmp.pvppack3;

import org.bukkit.GameMode;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.Particle;
import org.bukkit.Sound;
import org.bukkit.attribute.Attribute;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.entity.Egg;
import org.bukkit.entity.Player;
import org.bukkit.entity.Snowball;
import org.bukkit.event.Event;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.block.Action;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.bukkit.potion.PotionEffectType;
import org.bukkit.scheduler.BukkitRunnable;
import org.bukkit.util.Vector;

import static dev.bedsmp.pvppack3.CombatListener.effect;

/** Все предметы на ПКМ. */
public final class InteractListener implements Listener {
    private final PvpPack3 plugin;

    InteractListener(PvpPack3 plugin) {
        this.plugin = plugin;
    }

    // ignoreCancelled НЕ ставим: клик по воздуху Bukkit присылает уже "отменённым".
    @EventHandler(priority = EventPriority.HIGH)
    public void onInteract(PlayerInteractEvent e) {
        Action a = e.getAction();
        if (a != Action.RIGHT_CLICK_AIR && a != Action.RIGHT_CLICK_BLOCK) return;
        if (e.useItemInHand() == Event.Result.DENY || e.getHand() == null) return;
        PvpItem item = Items.of(e.getItem());
        if (item == null) return;
        Player p = e.getPlayer();
        // не мешаем открывать сундуки/двери, кроме кроватей (им нужен блок)
        if (a == Action.RIGHT_CLICK_BLOCK && !p.isSneaking() && e.getClickedBlock().getType().isInteractable()
                && item != PvpItem.BED_BOMB && item != PvpItem.BED_MINE) return;

        boolean handled = handle(p, item, e.getHand(), e);
        plugin.debug("ПКМ " + item.id + " от " + p.getName() + " (" + e.getHand() + ", " + a + "): "
                + (handled ? "обработан" : "пропущен"));
        if (handled) {
            e.setUseItemInHand(Event.Result.DENY);
            e.setUseInteractedBlock(Event.Result.DENY);
        }
    }

    /** Защита: головы, кровати и стены из пака нельзя поставить как обычный блок. */
    @EventHandler(ignoreCancelled = true)
    public void onPlace(BlockPlaceEvent e) {
        if (Items.of(e.getItemInHand()) != null) e.setCancelled(true);
    }

    private boolean handle(Player p, PvpItem item, EquipmentSlot hand, PlayerInteractEvent e) {
        switch (item) {
            case DASH_SWORD -> { if (plugin.cooldowns().use(p, item, 4000)) dash(p); }
            case DASH_FEATHER -> { if (plugin.cooldowns().use(p, item, 3000)) dash(p); }
            case THROWING_AXE -> {
                if (!plugin.cooldowns().use(p, item, 2000)) return true;
                Snowball s = p.launchProjectile(Snowball.class, p.getLocation().getDirection().multiply(1.8));
                s.setItem(new ItemStack(item.material));
                Items.tag(s, item);
                p.playSound(p.getLocation(), Sound.ENTITY_WITCH_THROW, 1f, 0.8f);
            }
            case FREEZE_BALL, BLIND_BALL, BOOM_BALL, SWAP_BALL, WEB_BALL -> {
                if (!plugin.cooldowns().use(p, item, 250)) return true;
                Snowball s = p.launchProjectile(Snowball.class);
                s.setItem(new ItemStack(Material.SNOWBALL));
                Items.tag(s, item);
                p.playSound(p.getLocation(), Sound.ENTITY_SNOWBALL_THROW, 1f, 1f);
                consume(p, hand);
            }
            case BRIDGE_EGG -> {
                if (!plugin.cooldowns().use(p, item, 500)) return true;
                Egg egg = p.launchProjectile(Egg.class);
                Items.tag(egg, item);
                plugin.projectiles().bridge(egg);
                p.playSound(p.getLocation(), Sound.ENTITY_EGG_THROW, 1f, 1f);
                consume(p, hand);
            }
            case RAGE_POTION -> drink(p, hand, () -> {
                effect(p, PotionEffectType.STRENGTH, 200, 1);
                effect(p, PotionEffectType.SPEED, 200, 1);
            });
            case HEAL_POTION -> drink(p, hand, () -> heal(p, 8));
            case SHADOW_POTION -> drink(p, hand, () -> {
                effect(p, PotionEffectType.INVISIBILITY, 160, 0);
                effect(p, PotionEffectType.SPEED, 160, 0);
            });
            case TANK_POTION -> drink(p, hand, () -> {
                effect(p, PotionEffectType.RESISTANCE, 200, 1);
                effect(p, PotionEffectType.ABSORPTION, 200, 1);
            });
            case JUMP_POTION -> drink(p, hand, () -> {
                effect(p, PotionEffectType.JUMP_BOOST, 200, 3);
                effect(p, PotionEffectType.SLOW_FALLING, 200, 0);
            });
            case GOLDEN_HEAD -> {
                if (!plugin.cooldowns().use(p, item, 1000)) return true;
                effect(p, PotionEffectType.REGENERATION, 180, 1);
                effect(p, PotionEffectType.ABSORPTION, 2400, 0);
                p.playSound(p.getLocation(), Sound.ENTITY_PLAYER_BURP, 1f, 1f);
                consume(p, hand);
            }
            case HEAL_SOUP -> {
                heal(p, 7);
                p.playSound(p.getLocation(), Sound.ENTITY_GENERIC_EAT, 1f, 1f);
                if (p.getGameMode() != GameMode.CREATIVE) p.getInventory().setItem(hand, new ItemStack(Material.BOWL));
            }
            case INSTANT_WALL -> {
                if (!plugin.cooldowns().use(p, item, 1000)) return true;
                if (wall(p)) consume(p, hand);
            }
            case BED_BOMB, BED_MINE -> {
                if (e.getAction() != Action.RIGHT_CLICK_BLOCK || e.getClickedBlock() == null) {
                    p.sendActionBar(Items.text("<yellow>Кликни по блоку"));
                    return true;
                }
                Block at = e.getClickedBlock().getRelative(e.getBlockFace());
                Location loc = at.getLocation().add(0.5, 0.5, 0.5);
                if (plugin.regions().inRegion(loc)) {
                    p.sendActionBar(Items.text("<red>Здесь нельзя (регион)"));
                    plugin.debug(item.id + " отменён: регион WG в " + PvpPack3.fmt(loc));
                    return true;
                }
                if (!plugin.cooldowns().use(p, item, 1000)) return true;
                consume(p, hand);
                if (item == PvpItem.BED_MINE) {
                    plugin.mines().add(p, loc, 60_000);
                    p.sendActionBar(Items.text("<dark_red>Мина установлена на 60 сек"));
                } else {
                    bedBomb(p, loc);
                }
            }
            default -> {
                return false; // мечи/луки/щиты/трезубцы/элитры: ванильное ПКМ
            }
        }
        return true;
    }

    private void dash(Player p) {
        Vector dir = p.getLocation().getDirection();
        Vector v = dir.clone().multiply(1.6);
        v.setY(Math.max(0.25, Math.min(0.9, dir.getY() * 1.6 + 0.2)));
        p.setVelocity(v);
        p.setFallDistance(0);
        p.getWorld().spawnParticle(Particle.CLOUD, p.getLocation(), 10, 0.3, 0.1, 0.3, 0.02);
        p.playSound(p.getLocation(), Sound.ENTITY_BREEZE_WIND_BURST, 1f, 1.2f);
    }

    private void drink(Player p, EquipmentSlot hand, Runnable effects) {
        effects.run();
        p.playSound(p.getLocation(), Sound.ENTITY_GENERIC_DRINK, 1f, 1f);
        consume(p, hand);
    }

    private static void heal(Player p, double amount) {
        double max = p.getAttribute(Attribute.MAX_HEALTH).getValue();
        p.setHealth(Math.min(max, p.getHealth() + amount));
    }

    private boolean wall(Player p) {
        BlockFace facing = p.getFacing();
        BlockFace side = switch (facing) {
            case NORTH, SOUTH -> BlockFace.EAST;
            default -> BlockFace.SOUTH;
        };
        Block base = p.getLocation().getBlock().getRelative(facing, 2);
        if (plugin.regions().inRegion(base.getLocation())) {
            p.sendActionBar(Items.text("<red>Здесь нельзя (регион)"));
            plugin.debug("стена отменена: регион WG в " + PvpPack3.fmt(base.getLocation()));
            return false;
        }
        int placed = 0;
        for (int dx = -2; dx <= 2; dx++) {
            for (int dy = 0; dy <= 2; dy++) {
                Block b = base.getRelative(side, dx).getRelative(BlockFace.UP, dy);
                if (plugin.tempBlocks().place(b, Material.COBBLESTONE, 200)) placed++;
            }
        }
        if (placed > 0) p.playSound(p.getLocation(), Sound.BLOCK_STONE_PLACE, 1f, 0.8f);
        return placed > 0;
    }

    private void bedBomb(Player p, Location loc) {
        new BukkitRunnable() {
            int t;

            @Override
            public void run() {
                if (t >= 30) {
                    cancel();
                    plugin.explode(loc, 4.0f, p.isOnline() ? p : null);
                    return;
                }
                if (t % 5 == 0) {
                    loc.getWorld().spawnParticle(Particle.FLAME, loc, 8, 0.3, 0.2, 0.3, 0.01);
                    loc.getWorld().playSound(loc, Sound.BLOCK_NOTE_BLOCK_HAT, 1f, 1.5f + t / 60f);
                }
                t++;
            }
        }.runTaskTimer(plugin, 0L, 1L);
    }

    private static void consume(Player p, EquipmentSlot hand) {
        if (p.getGameMode() == GameMode.CREATIVE) return;
        ItemStack it = p.getInventory().getItem(hand);
        it.setAmount(it.getAmount() - 1);
        p.getInventory().setItem(hand, it.getAmount() > 0 ? it : null);
    }
}

package dev.bedsmp.pvppack3;

import org.bukkit.Color;
import org.bukkit.GameMode;
import org.bukkit.Location;
import org.bukkit.Particle;
import org.bukkit.entity.Player;
import org.bukkit.scheduler.BukkitTask;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.UUID;

/** Кровати-мины: невидимая точка, взрывается, когда рядом чужой игрок. */
public final class Mines {
    private record Mine(UUID owner, Location loc, long expireAt) {}

    private static final Particle.DustOptions RED = new Particle.DustOptions(Color.RED, 1.2f);
    private final PvpPack3 plugin;
    private final List<Mine> mines = new ArrayList<>();
    private BukkitTask task;

    Mines(PvpPack3 plugin) {
        this.plugin = plugin;
    }

    public void add(Player owner, Location loc, long millis) {
        mines.add(new Mine(owner.getUniqueId(), loc, System.currentTimeMillis() + millis));
    }

    void start() {
        task = plugin.getServer().getScheduler().runTaskTimer(plugin, this::tick, 5L, 5L);
    }

    void clear() {
        if (task != null) task.cancel();
        mines.clear();
    }

    private void tick() {
        long now = System.currentTimeMillis();
        Iterator<Mine> it = mines.iterator();
        while (it.hasNext()) {
            Mine m = it.next();
            if (!m.loc.isWorldLoaded() || now > m.expireAt) {
                it.remove();
                continue;
            }
            m.loc.getWorld().spawnParticle(Particle.DUST, m.loc, 2, 0.2, 0.05, 0.2, 0, RED);
            for (Player p : m.loc.getNearbyPlayers(2.0)) {
                if (p.getUniqueId().equals(m.owner)) continue;
                if (p.getGameMode() == GameMode.CREATIVE || p.getGameMode() == GameMode.SPECTATOR) continue;
                it.remove();
                plugin.debug("мина сработала на " + p.getName());
                plugin.explode(m.loc, 3.0f, plugin.getServer().getPlayer(m.owner));
                break;
            }
        }
    }
}

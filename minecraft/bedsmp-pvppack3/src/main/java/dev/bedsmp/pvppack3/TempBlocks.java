package dev.bedsmp.pvppack3;

import org.bukkit.Material;
import org.bukkit.block.Block;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.block.BlockBreakEvent;

import java.util.HashMap;
import java.util.Map;

/** Временные блоки (стена, паутина): ставятся только в воздух и вне регионов WG. */
public final class TempBlocks implements Listener {
    private final PvpPack3 plugin;
    private final Map<Block, Material> placed = new HashMap<>();

    TempBlocks(PvpPack3 plugin) {
        this.plugin = plugin;
    }

    public boolean place(Block b, Material m, long ticks) {
        if (!b.getType().isAir()) return false;
        if (plugin.regions().inRegion(b.getLocation())) {
            plugin.debug("блок не поставлен: регион WG в " + PvpPack3.fmt(b.getLocation()));
            return false;
        }
        b.setType(m, false);
        placed.put(b, m);
        plugin.getServer().getScheduler().runTaskLater(plugin, () -> revert(b), ticks);
        return true;
    }

    private void revert(Block b) {
        Material m = placed.remove(b);
        if (m != null && b.getType() == m) b.setType(Material.AIR, false);
    }

    void revertAll() {
        for (var e : placed.entrySet()) {
            if (e.getKey().getType() == e.getValue()) e.getKey().setType(Material.AIR, false);
        }
        placed.clear();
    }

    @EventHandler(ignoreCancelled = true)
    public void onBreak(BlockBreakEvent e) {
        if (placed.remove(e.getBlock()) != null) e.setDropItems(false);
    }
}

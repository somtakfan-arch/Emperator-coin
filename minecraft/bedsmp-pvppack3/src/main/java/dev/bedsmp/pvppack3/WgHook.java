package dev.bedsmp.pvppack3;

import com.sk89q.worldedit.bukkit.BukkitAdapter;
import com.sk89q.worldguard.WorldGuard;
import com.sk89q.worldguard.protection.ApplicableRegionSet;
import com.sk89q.worldguard.protection.regions.ProtectedRegion;
import org.bukkit.Location;

/** Отдельный класс, чтобы без WorldGuard плагин не падал с NoClassDefFoundError. */
final class WgHook {
    private WgHook() {}

    static boolean inRegion(Location loc) {
        ApplicableRegionSet set = WorldGuard.getInstance().getPlatform().getRegionContainer()
                .createQuery().getApplicableRegions(BukkitAdapter.adapt(loc));
        for (ProtectedRegion r : set.getRegions()) {
            if (!ProtectedRegion.GLOBAL_REGION.equalsIgnoreCase(r.getId())) return true;
        }
        return false;
    }
}

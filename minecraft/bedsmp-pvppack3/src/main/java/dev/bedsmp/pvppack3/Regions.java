package dev.bedsmp.pvppack3;

import org.bukkit.Bukkit;
import org.bukkit.Location;

/** Проверка регионов WorldGuard. Если WG не стоит, всё разрешено. */
public final class Regions {
    private final boolean hooked;

    Regions() {
        hooked = Bukkit.getPluginManager().isPluginEnabled("WorldGuard");
    }

    public boolean hooked() {
        return hooked;
    }

    /** true, если точка внутри любого региона WG (кроме __global__). */
    public boolean inRegion(Location loc) {
        if (!hooked || loc == null || loc.getWorld() == null) return false;
        return WgHook.inRegion(loc);
    }
}

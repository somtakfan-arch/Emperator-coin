package dev.bedsmp.pvppack3;

import org.bukkit.entity.Player;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

public final class Cooldowns {
    private final Map<UUID, Map<PvpItem, Long>> map = new HashMap<>();

    /** true и ставит кд, если можно использовать; иначе пишет в экшн-бар. */
    public boolean use(Player p, PvpItem item, long millis) {
        long now = System.currentTimeMillis();
        Map<PvpItem, Long> m = map.computeIfAbsent(p.getUniqueId(), k -> new HashMap<>());
        long until = m.getOrDefault(item, 0L);
        if (until > now) {
            p.sendActionBar(Items.text(String.format("<red>Перезарядка: %.1f сек", (until - now) / 1000.0)));
            return false;
        }
        m.put(item, now + millis);
        return true;
    }
}

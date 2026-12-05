package fr.skindeep.paper.item;

import java.util.Locale;

/** Предмет на каждую силу. id — ключ в конфиге и в /skindeep give. */
public enum Power {
    SWARM, TRANSFER, CLIMB, BLOCK, FLUID, MOB, BOAT, SQUEEZE;

    public String id() {
        return name().toLowerCase(Locale.ROOT);
    }

    public static Power byId(String id) {
        for (Power p : values()) if (p.id().equalsIgnoreCase(id)) return p;
        return null;
    }
}

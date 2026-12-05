package fr.skindeep.paper.swarm;

import fr.skindeep.paper.skin.VoxelModel;
import io.papermc.paper.entity.TeleportFlag;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.NamespacedKey;
import org.bukkit.entity.BlockDisplay;
import org.bukkit.entity.Display;
import org.bukkit.entity.Entity;
import org.bukkit.entity.ItemDisplay;
import org.bukkit.entity.Player;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.util.Transformation;
import org.joml.AxisAngle4f;
import org.joml.Vector3f;

import java.util.ArrayList;
import java.util.List;

/**
 * Видимый рой одного игрока. Невидимый ItemDisplay-якорь ездит за игроком (с интерполяцией телепорта
 * на клиенте), а все воксели — его пассажиры: у Display нулевой размер, поэтому пассажиры сидят ровно
 * в точке якоря, и положение каждого вокселя задаётся только трансформацией. Так за тик уходит
 * один пакет движения на весь рой, а смена формы интерполируется самим клиентом.
 */
public final class Swarm {
    public static NamespacedKey TAG;

    private final JavaPlugin plugin;
    private final Player owner;
    private final VoxelModel model;
    private final ItemDisplay anchor;
    private final List<BlockDisplay> voxels = new ArrayList<>();
    private Frame current;
    private int generation;
    private Location last;

    public Swarm(JavaPlugin plugin, Player owner, VoxelModel model, Location at, Frame start, boolean showOwner, float viewRange) {
        this.plugin = plugin;
        this.owner = owner;
        this.model = model;
        Location base = at.clone();
        base.setYaw(0);
        base.setPitch(0);
        this.anchor = base.getWorld().spawn(base, ItemDisplay.class, a -> {
            a.setPersistent(false);
            a.setTeleportDuration(2);
            a.setViewRange(viewRange);
            a.getPersistentDataContainer().set(TAG, PersistentDataType.BYTE, (byte) 1);
        });
        for (int i = 0; i < model.size(); i++) {
            int idx = i;
            BlockDisplay d = base.getWorld().spawn(base, BlockDisplay.class, v -> {
                v.setBlock(model.voxels().get(idx).block());
                v.setPersistent(false);
                v.setViewRange(viewRange);
                v.setShadowRadius(0);
                v.setTransformation(transform(start.pos()[idx], start.scale()[idx]));
                v.getPersistentDataContainer().set(TAG, PersistentDataType.BYTE, (byte) 1);
            });
            anchor.addPassenger(d);
            voxels.add(d);
        }
        if (!showOwner) {
            owner.hideEntity(plugin, anchor);
            for (BlockDisplay d : voxels) owner.hideEntity(plugin, d);
        }
        this.current = start.copy();
        this.last = base;
    }

    public VoxelModel model() {
        return model;
    }

    public Frame current() {
        return current;
    }

    public Location location() {
        return anchor.getLocation();
    }

    public boolean valid() {
        return anchor.isValid();
    }

    /** Переставить якорь. ticks — сколько тиков клиент плавно ведёт рой до точки (0 — мгновенно, до 59). */
    @SuppressWarnings("removal") // в новых версиях пассажиры сохраняются и без флага; флаг — для старых сборок
    public void follow(Location loc, int ticks) {
        if (!anchor.isValid()) return;
        if (loc.getWorld() != anchor.getWorld()) return;
        Location to = loc.clone();
        to.setYaw(0);
        to.setPitch(0);
        if (last != null && last.getWorld() == to.getWorld() && last.distanceSquared(to) < 1e-6) return;
        int t = Math.max(0, Math.min(59, ticks));
        if (anchor.getTeleportDuration() != t) anchor.setTeleportDuration(t);
        anchor.teleport(to, TeleportFlag.EntityState.RETAIN_PASSENGERS);
        last = to;
    }

    /** Плавно перевести рой в новую форму. delays — задержка старта для каждого вокселя (волна), может быть null. */
    public void morph(Frame target, int duration, int[] delays) {
        int gen = ++generation;
        current = target.copy();
        if (delays == null) {
            for (int i = 0; i < voxels.size(); i++) apply(i, target, duration);
            return;
        }
        int maxDelay = 0;
        for (int d : delays) maxDelay = Math.max(maxDelay, d);
        List<List<Integer>> byDelay = new ArrayList<>();
        for (int i = 0; i <= maxDelay; i++) byDelay.add(new ArrayList<>());
        for (int i = 0; i < voxels.size(); i++) byDelay.get(Math.max(0, delays[i])).add(i);
        for (int i : byDelay.getFirst()) apply(i, target, duration);
        for (int d = 1; d <= maxDelay; d++) {
            List<Integer> group = byDelay.get(d);
            if (group.isEmpty()) continue;
            Bukkit.getScheduler().runTaskLater(plugin, () -> {
                if (gen != generation) return; // форму уже сменили — эта волна устарела
                for (int i : group) apply(i, target, duration);
            }, d);
        }
    }

    /** Короткий разлёт и возврат в текущую форму. */
    public void jolt(Frame scattered, int out, int hold, int back) {
        Frame restore = current.copy();
        int gen = ++generation;
        for (int i = 0; i < voxels.size(); i++) apply(i, scattered, out);
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (gen != generation) return;
            generation++;
            for (int i = 0; i < voxels.size(); i++) apply(i, restore, back);
        }, out + hold);
    }

    private void apply(int i, Frame f, int duration) {
        BlockDisplay d = voxels.get(i);
        if (!d.isValid()) return;
        d.setInterpolationDelay(0);
        d.setInterpolationDuration(duration);
        d.setTransformation(transform(f.pos()[i], f.scale()[i]));
    }

    private static Transformation transform(Vector3f center, Vector3f scale) {
        Vector3f t = new Vector3f(center).sub(scale.x / 2f, scale.y / 2f, scale.z / 2f);
        return new Transformation(t, new AxisAngle4f(), new Vector3f(scale), new AxisAngle4f());
    }

    public void remove() {
        generation++;
        for (BlockDisplay d : voxels) d.remove();
        voxels.clear();
        anchor.remove();
    }

    /** Наш ли это объект (воксель, якорь, лодка, копия моба). */
    public static boolean isOurs(Entity e) {
        return e.getPersistentDataContainer().has(TAG, PersistentDataType.BYTE);
    }

    public static void tag(Entity e) {
        e.getPersistentDataContainer().set(TAG, PersistentDataType.BYTE, (byte) 1);
    }

    /** Убрать мусор, оставшийся после падения сервера (сущности не сохраняются, но на всякий случай). */
    public static void sweep(Iterable<? extends Entity> entities) {
        for (Entity e : entities) {
            if ((e instanceof Display || e instanceof org.bukkit.entity.Boat || e instanceof org.bukkit.entity.LivingEntity)
                    && !(e instanceof Player) && isOurs(e)) {
                e.remove();
            }
        }
    }
}

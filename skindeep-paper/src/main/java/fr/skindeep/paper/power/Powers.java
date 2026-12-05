package fr.skindeep.paper.power;

import fr.skindeep.paper.SkinDeepPlugin;
import fr.skindeep.paper.skin.VoxelModel;
import fr.skindeep.paper.swarm.Frame;
import fr.skindeep.paper.swarm.Layouts;
import fr.skindeep.paper.swarm.Swarm;
import net.kyori.adventure.text.Component;
import org.bukkit.*;
import org.bukkit.attribute.Attribute;
import org.bukkit.attribute.AttributeInstance;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.TileState;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.*;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.bukkit.potion.PotionEffect;
import org.bukkit.potion.PotionEffectType;
import org.bukkit.util.BoundingBox;
import org.bukkit.util.RayTraceResult;
import org.bukkit.util.Transformation;
import org.bukkit.util.Vector;
import org.bukkit.util.VoxelShape;
import org.joml.AxisAngle4f;
import org.joml.Vector3f;

import java.util.*;

/**
 * Силы роя. Все размеры — как в моде: куб 0,9 блока, лазание 0,6, перенос до 50 блоков,
 * пол ищется на 6 блоков вниз, преграда для просачивания — до 0,5 блока толщиной.
 * Хитбокс меняется атрибутом scale (ширина 0,6 × рост 1,8 игрока умножаются на него).
 */
public final class Powers {
    static final double CUBE_SCALE = 0.5;      // хитбокс 0,3 × 0,9
    static final double CLIMB_SCALE = 1 / 3.0; // хитбокс 0,2 × 0,6
    static final double BLOCK_SCALE = 0.55;    // рост ~1 блок
    static final double WALL_MARGIN = 0.31;

    private static final EquipmentSlot[] GEAR = {
            EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET,
            EquipmentSlot.HAND, EquipmentSlot.OFF_HAND};

    private final SkinDeepPlugin plugin;
    private final Map<UUID, Session> sessions = new HashMap<>();
    private final Random rnd = new Random();

    public Powers(SkinDeepPlugin plugin) {
        this.plugin = plugin;
    }

    Session session(Player p) {
        return sessions.get(p.getUniqueId());
    }

    public boolean inSwarm(Player p) {
        return sessions.containsKey(p.getUniqueId());
    }

    public Form form(Player p) {
        Session s = session(p);
        return s == null ? null : s.form;
    }

    // ═════════ форма роя ═════════

    public void toggle(Player p) {
        Session s = session(p);
        if (s == null) enter(p);
        else if (s.busy <= 0 && s.form != Form.LEAVING && s.form != Form.TRANSFER) leave(s);
    }

    public void enter(Player p) {
        if (sessions.containsKey(p.getUniqueId())) return;
        if (!p.hasPermission("skindeep.use")) {
            plugin.say(p, "no-permission");
            return;
        }
        if (p.getGameMode() == GameMode.SPECTATOR || p.isDead() || p.isInsideVehicle() || p.isGliding()) return;

        VoxelModel model = plugin.skins().model(p);
        Session s = new Session(p);
        Frame body = Layouts.body(model, p.getLocation().getYaw());
        s.swarm = newSwarm(p, model, p.getLocation(), body);
        sessions.put(p.getUniqueId(), s);

        AttributeInstance scale = p.getAttribute(Attribute.SCALE);
        if (scale != null) {
            s.baseScale = scale.getBaseValue();
            scale.setBaseValue(CUBE_SCALE);
        }
        AttributeInstance grav = p.getAttribute(Attribute.GRAVITY);
        if (grav != null) s.baseGravity = grav.getBaseValue();
        if (!p.hasPotionEffect(PotionEffectType.INVISIBILITY)) {
            p.addPotionEffect(new PotionEffect(PotionEffectType.INVISIBILITY, PotionEffect.INFINITE_DURATION, 0, false, false, false));
            s.addedInvisibility = true;
        }
        hideGear(p);

        // Тело рассыпается сверху вниз и собирается в куб (MORPH_IN 0,9 с, волна 0,5 с)
        s.swarm.morph(Layouts.cube(model), 18, Layouts.wave(body, 10, true));
        s.busy = 26;
        s.form = Form.ENTERING;
        p.getWorld().playSound(p.getLocation(), Sound.BLOCK_AMETHYST_BLOCK_RESONATE, 0.8f, 1.6f);
        plugin.say(p, "on");
    }

    /** Обратно в человека, с анимацией. Нужна высота 1,8 над ногами. */
    public void leave(Session s) {
        Player p = s.player;
        if (s.form == Form.BLOCK || s.form == Form.FLUID) undisguise(s, false);
        if (s.form == Form.MOB) unmob(s, false);
        if (s.form == Form.BOAT) unboat(s, false);
        if (s.form == Form.CLIMB) unclimb(s, false);
        s.aiming = false;
        if (!fits(p.getWorld(), p.getLocation(), 0.6, 1.8)) {
            plugin.say(p, "no-room");
            return;
        }
        s.form = Form.LEAVING;
        AttributeInstance scale = p.getAttribute(Attribute.SCALE);
        if (scale != null) scale.setBaseValue(s.baseScale);
        Frame body = Layouts.body(s.swarm.model(), p.getLocation().getYaw());
        s.swarm.morph(body, 20, Layouts.wave(body, 9, false));
        p.getWorld().playSound(p.getLocation(), Sound.BLOCK_AMETHYST_BLOCK_RESONATE, 0.8f, 1.1f);
        plugin.say(p, "off");
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (sessions.get(p.getUniqueId()) == s && s.form == Form.LEAVING) end(s);
        }, 31);
    }

    /** Мгновенно вернуть игрока в обычный вид и всё убрать (выход с сервера, смерть, выключение). */
    public void end(Session s) {
        Player p = s.player;
        sessions.remove(p.getUniqueId());
        if (s.blockDisplay != null) s.blockDisplay.remove();
        if (s.fluid != null) restoreFluid(s);
        if (s.mob != null) s.mob.remove();
        if (s.boat != null) {
            s.boat.eject();
            s.boat.remove();
        }
        if (s.swarm != null) s.swarm.remove();
        AttributeInstance scale = p.getAttribute(Attribute.SCALE);
        if (scale != null) scale.setBaseValue(s.baseScale);
        AttributeInstance grav = p.getAttribute(Attribute.GRAVITY);
        if (grav != null) grav.setBaseValue(s.baseGravity);
        if (s.addedInvisibility) p.removePotionEffect(PotionEffectType.INVISIBILITY);
        showGear(p);
    }

    public void end(Player p) {
        Session s = session(p);
        if (s != null) end(s);
    }

    public void endAll() {
        for (Session s : new ArrayList<>(sessions.values())) end(s);
    }

    private Swarm newSwarm(Player p, VoxelModel model, Location at, Frame start) {
        return new Swarm(plugin, p, model, at, start,
                plugin.getConfig().getBoolean("show-own-swarm", false),
                (float) plugin.getConfig().getDouble("view-range", 1.0));
    }

    // ═════════ тик ═════════

    public void tick() {
        for (Session s : new ArrayList<>(sessions.values())) {
            Player p = s.player;
            if (!p.isOnline() || p.isDead()) {
                end(s);
                continue;
            }
            s.age++;
            if (s.busy > 0) s.busy--;
            if (s.boatCooldown > 0) s.boatCooldown--;

            // Сменился мир — пересобрать рой там
            if (s.swarm.location().getWorld() != p.getWorld() || !s.swarm.valid()) {
                Frame keep = s.swarm.current();
                s.swarm.remove();
                s.swarm = newSwarm(p, s.swarm.model(), p.getLocation(), keep);
            }

            switch (s.form) {
                case ENTERING -> {
                    follow(s, p.getLocation());
                    if (s.busy <= 0) s.form = Form.CUBE;
                }
                case CUBE -> tickCube(s);
                case CLIMB -> tickClimb(s);
                case BOAT -> tickBoat(s);
                case BLOCK, FLUID -> tickDisguise(s);
                case MOB -> tickMob(s);
                case LEAVING -> follow(s, p.getLocation());
                case TRANSFER -> { /* якорем управляет полёт */ }
            }
            if (s.age % 10 == 0 && s.form != Form.LEAVING) hideGear(p);
        }
    }

    private void follow(Session s, Location loc) {
        Location cur = s.swarm.location();
        boolean far = cur.getWorld() != loc.getWorld() || cur.distanceSquared(loc) > 36;
        s.swarm.follow(loc, far ? 0 : 2);
    }

    private void tickCube(Session s) {
        Player p = s.player;
        follow(s, p.getLocation());
        boolean onGround = onGround(p);

        // Жёсткое приземление — рой расплёскивается лужей и стекается обратно
        if (!s.wasOnGround && onGround && s.lastFall >= 3.5f && s.busy <= 0) splash(s, Math.min(1f, s.lastFall / 14f));
        s.lastFall = p.getFallDistance();
        s.wasOnGround = onGround;

        if (s.aiming) tickAim(s);
    }

    /** Сила с предмета работает только в форме роя; иначе подсказка. */
    private Session swarmOnly(Player p) {
        Session s = session(p);
        if (s == null) plugin.say(p, "need-swarm");
        return s;
    }

    // ═════════ жёсткое приземление и удары ═════════

    private void splash(Session s, float impact) {
        Player p = s.player;
        float radius = 0.55f + (1.7f - 0.55f) * impact;
        Frame puddle = Layouts.splash(s.swarm.current(), radius, rnd);
        s.swarm.jolt(puddle, 3, 24, 9);
        s.busy = Math.max(s.busy, 30);
        p.getWorld().playSound(p.getLocation(), Sound.ENTITY_SLIME_SQUISH, 1f, 0.7f + 0.4f * (1 - impact));
        p.getWorld().spawnParticle(Particle.BLOCK, p.getLocation().add(0, 0.1, 0), (int) (20 + 40 * impact), radius / 2, 0.05, radius / 2,
                p.getLocation().subtract(0, 0.2, 0).getBlock().getBlockData());
    }

    /** Удар или взрыв: воксели разлетаются и стягиваются обратно. */
    public void hit(Player p, double strength, Vector push, boolean blast) {
        Session s = session(p);
        if (s == null || s.swarm == null) return;
        if (s.form != Form.CUBE && s.form != Form.CLIMB && s.form != Form.BOAT) return;
        if (s.age - s.lastJolt < 6) return;
        s.lastJolt = s.age;
        Vector3f dir = push == null ? new Vector3f() : new Vector3f((float) push.getX(), (float) push.getY(), (float) push.getZ());
        if (dir.lengthSquared() > 1e-6) dir.normalize();
        Frame f = Layouts.scatter(s.swarm.current(), (float) strength, dir, rnd);
        if (blast) s.swarm.jolt(f, 4, 40, 18);
        else s.swarm.jolt(f, 2, 4, 6);
    }

    /** Снаряд прошёл насквозь: рой расступается. */
    public void parted(Player p) {
        hit(p, 0.12, null, false);
    }

    // ═════════ перенос ═════════

    public void transferKey(Player p) {
        Session s = swarmOnly(p);
        if (s == null) return;
        if (s.form != Form.CUBE || s.busy > 0 || !onGround(p)) {
            if (s.aiming) go(s);
            else plugin.say(p, "transfer-needs-swarm");
            return;
        }
        if (s.aiming) go(s);
        else {
            s.aiming = true;
            s.aimHint = 0;
            plugin.say(p, "transfer-aim");
        }
    }

    public boolean aiming(Player p) {
        Session s = session(p);
        return s != null && s.aiming;
    }

    public void cancelAim(Player p) {
        Session s = session(p);
        if (s != null) s.aiming = false;
    }

    public void confirmAim(Player p) {
        Session s = session(p);
        if (s != null && s.aiming) go(s);
    }

    private void tickAim(Session s) {
        Player p = s.player;
        if (s.age % 2 == 0) s.aimTarget = findDestination(p);
        if (++s.aimHint % 40 == 0) plugin.say(p, "transfer-aim");
        if (s.aimTarget == null) return;
        // Призрак куба в точке приземления (видит только сам игрок)
        Location t = s.aimTarget;
        Particle.DustOptions dust = new Particle.DustOptions(Color.fromRGB(0x80C8FF), 0.7f);
        double h = Layouts.CUBE_SIZE / 2;
        for (int i = 0; i < 12; i++) {
            double a = i / 12.0 * Math.PI * 2;
            p.spawnParticle(Particle.DUST, t.getX() + Math.cos(a) * h, t.getY() + 0.02, t.getZ() + Math.sin(a) * h, 1, 0, 0, 0, 0, dust);
        }
        p.spawnParticle(Particle.DUST, t.clone().add(0, Layouts.CUBE_SIZE, 0), 2, h / 2, 0.05, h / 2, 0, dust);
    }

    /** Точка, куда можно перенестись: луч взгляда до 50 блоков, отступ от стены 0,31, пол ниже не дальше 6 блоков. */
    Location findDestination(Player p) {
        double max = plugin.getConfig().getDouble("transfer.max-distance", 50);
        double floor = plugin.getConfig().getDouble("transfer.floor-search", 6);
        Location eye = p.getEyeLocation();
        Vector dir = eye.getDirection();
        RayTraceResult hit = p.getWorld().rayTraceBlocks(eye, dir, max, FluidCollisionMode.NEVER, true);
        Vector point;
        if (hit != null && hit.getHitBlockFace() != null) {
            point = hit.getHitPosition().add(hit.getHitBlockFace().getDirection().multiply(WALL_MARGIN));
        } else {
            point = eye.toVector().add(dir.multiply(max));
        }
        Location found = standingSpot(p.getWorld(), point.getX(), point.getY(), point.getZ(), floor, 0.5, 0.3, 0.9);
        if (found == null) return null;
        if (found.distance(p.getLocation()) > max + 1) return null;
        return found;
    }

    private void go(Session s) {
        Player p = s.player;
        s.aiming = false;
        Location dest = findDestination(p);
        if (dest == null) {
            plugin.say(p, "transfer-no-target");
            return;
        }
        dest.setYaw(p.getLocation().getYaw());
        dest.setPitch(p.getLocation().getPitch());
        Location from = p.getLocation();
        double dist = from.distance(dest);
        double speed = plugin.getConfig().getDouble("transfer.speed", 45);
        int flight = (int) Math.max(6, Math.min(58, Math.round((0.35 + dist / speed) * 20)));
        s.form = Form.TRANSFER;
        s.busy = flight + 20;

        Frame cube = Layouts.cube(s.swarm.model());
        Vector d = dest.toVector().subtract(from.toVector());
        Vector3f dirF = new Vector3f((float) d.getX(), (float) d.getY(), (float) d.getZ());
        s.swarm.morph(Layouts.stream(cube, dirF, rnd), 6, Layouts.wave(cube, 6, true));
        p.getWorld().playSound(from, Sound.ENTITY_PHANTOM_FLAP, 0.8f, 1.6f);

        // Дуга: сначала в приподнятую середину, потом в точку
        Location mid = from.clone().add(d.clone().multiply(0.5)).add(0, 0.12 * dist, 0);
        int half = flight / 2;
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (session(p) != s) return;
            s.swarm.follow(mid, half);
        }, 6);
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (session(p) != s) return;
            s.swarm.follow(dest, flight - half);
        }, 6 + half);
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (session(p) != s || s.form != Form.TRANSFER) return;
            boolean ok = fits(dest.getWorld(), dest, 0.3, 0.9);
            Location land = ok ? dest : from;
            plugin.allowTeleport(p);
            p.teleport(land);
            p.setFallDistance(0);
            s.swarm.follow(land, ok ? 0 : 4);
            s.swarm.morph(cube, 8, Layouts.wave(cube, 6, false));
            s.form = Form.CUBE;
            s.busy = 10;
            s.wasOnGround = true;
            p.getWorld().playSound(land, Sound.ENTITY_SLIME_SQUISH_SMALL, 1f, 1.3f);
        }, 6 + flight);
    }

    // ═════════ лазание ═════════

    private void climb(Session s) {
        Player p = s.player;
        s.form = Form.CLIMB;
        s.lastClimbVy = 0;
        setScale(p, CLIMB_SCALE);
        AttributeInstance grav = p.getAttribute(Attribute.GRAVITY);
        if (grav != null) grav.setBaseValue(0);
        float size = 0.6f;
        s.swarm.morph(Layouts.box(s.swarm.model(), size, size, size, 0, Layouts.CUBE_FILL, false, 0), 8, null);
        plugin.say(p, "climb-on");
    }

    /** Липкая мембрана: прицепиться к стене или потолку, повторно — отцепиться. */
    public void climbItem(Player p) {
        Session s = swarmOnly(p);
        if (s == null) return;
        if (s.form == Form.CLIMB) {
            unclimb(s, true);
            return;
        }
        if (s.form != Form.CUBE || s.busy > 0) {
            plugin.say(p, "climb-needs-swarm");
            return;
        }
        if (wallContact(p) == null && !touches(p, 0, 0.12, 0)) {
            plugin.say(p, "climb-no-wall");
            return;
        }
        climb(s);
    }

    /** Отцепиться (Shift). */
    public void detach(Player p) {
        Session s = session(p);
        if (s != null && s.form == Form.CLIMB) unclimb(s, true);
    }

    private void unclimb(Session s, boolean say) {
        Player p = s.player;
        AttributeInstance grav = p.getAttribute(Attribute.GRAVITY);
        if (grav != null) grav.setBaseValue(s.baseGravity);
        setScale(p, CUBE_SCALE);
        s.form = Form.CUBE;
        s.swarm.morph(Layouts.cube(s.swarm.model()), 8, null);
        if (say) plugin.say(p, "climb-off");
    }

    private void tickClimb(Session s) {
        Player p = s.player;
        follow(s, p.getLocation());
        org.bukkit.Input in = p.getCurrentInput();
        if (in.isSneak()) {
            unclimb(s, true);
            return;
        }
        BlockFace wall = wallContact(p);
        boolean ceiling = touches(p, 0, 0.12, 0);
        if (wall == null && !ceiling) {
            // Стена кончилась на подъёме — перевалиться через край
            if (s.lastClimbVy > 0) {
                Vector fwd = p.getLocation().getDirection().setY(0);
                if (fwd.lengthSquared() > 1e-4) fwd.normalize();
                p.setVelocity(fwd.multiply(0.22).setY(0.32));
            }
            unclimb(s, false);
            return;
        }
        double speed = plugin.getConfig().getDouble("climb.speed", 0.16);
        double vy = 0;
        if (wall != null) {
            Vector look = p.getLocation().getDirection().setY(0);
            boolean facingWall = look.lengthSquared() > 1e-4
                    && look.normalize().dot(wall.getDirection()) > 0.3;
            if ((in.isForward() && facingWall) || in.isJump()) vy = speed;
            else if (in.isBackward() && facingWall) vy = -speed;
        } else {
            vy = 0.03; // прижаться к потолку
        }
        if (vy != 0 || s.lastClimbVy != 0) {
            Vector v = p.getVelocity();
            p.setVelocity(new Vector(v.getX(), vy, v.getZ()));
        }
        s.lastClimbVy = vy;
        p.setFallDistance(0);
    }

    // ═════════ лодка ═════════

    /** Вёсла роя: у воды — лодка, в лодке — на берег. */
    public void boatItem(Player p) {
        Session s = swarmOnly(p);
        if (s == null) return;
        if (s.form == Form.BOAT) {
            unboat(s, true);
            return;
        }
        if (s.form != Form.CUBE || s.busy > 0) return;
        Block water = nearWater(p);
        if (water == null) {
            plugin.say(p, "boat-no-water");
            return;
        }
        board(s, water);
    }

    /** Вода под ногами, вокруг или там, куда смотрит игрок (до 4 блоков). */
    private Block nearWater(Player p) {
        Block feet = p.getLocation().getBlock();
        if (feet.getType() == Material.WATER) return feet;
        if (feet.getRelative(BlockFace.DOWN).getType() == Material.WATER) return feet.getRelative(BlockFace.DOWN);
        RayTraceResult hit = p.getWorld().rayTraceBlocks(p.getEyeLocation(), p.getEyeLocation().getDirection(), 4,
                FluidCollisionMode.SOURCE_ONLY, true);
        if (hit != null && hit.getHitBlock() != null && hit.getHitBlock().getType() == Material.WATER) return hit.getHitBlock();
        return null;
    }

    private void board(Session s, Block water) {
        Player p = s.player;
        Block b = water;
        int guard = 0;
        while (b.getRelative(BlockFace.UP).getType() == Material.WATER && guard++ < 8) b = b.getRelative(BlockFace.UP);
        if (!b.getRelative(BlockFace.UP).isPassable()) return;
        Location at = b.getLocation().add(0.5, 0.95, 0.5);
        at.setYaw(p.getLocation().getYaw());
        if (at.distanceSquared(p.getLocation()) > 0.25) {
            Location seat = at.clone().add(0, 0.2, 0);
            seat.setPitch(p.getLocation().getPitch());
            plugin.allowTeleport(p);
            p.teleport(seat);
        }
        Boat boat = (Boat) p.getWorld().spawnEntity(at, EntityType.OAK_BOAT);
        boat.setPersistent(false);
        boat.setInvisible(true);
        Swarm.tag(boat);
        if (!boat.addPassenger(p)) {
            boat.remove();
            s.boatCooldown = 20;
            return;
        }
        s.boat = boat;
        s.form = Form.BOAT;
        s.boatYaw = boat.getLocation().getYaw();
        s.offWater = 0;
        s.swarm.morph(Layouts.boat(s.swarm.model(), s.boatYaw), 10, null);
        p.getWorld().playSound(at, Sound.ENTITY_BOAT_PADDLE_WATER, 1f, 1.2f);
        plugin.say(p, "boat-on");
    }

    private void tickBoat(Session s) {
        Player p = s.player;
        if (s.boat == null || !s.boat.isValid() || !s.boat.getPassengers().contains(p)) {
            unboat(s, true);
            return;
        }
        Location loc = s.boat.getLocation();
        follow(s, loc);
        float yaw = loc.getYaw();
        float diff = Math.abs(((yaw - s.boatYaw) % 360 + 540) % 360 - 180);
        if (diff > 12) {
            s.boatYaw = yaw;
            s.swarm.morph(Layouts.boat(s.swarm.model(), yaw), 3, null);
        }
        boolean water = loc.getBlock().getType() == Material.WATER
                || loc.clone().subtract(0, 0.3, 0).getBlock().getType() == Material.WATER;
        s.offWater = water ? 0 : s.offWater + 1;
        if (s.offWater > 10) unboat(s, true);
    }

    /** Вылез из лодки (Shift) или лодка на берегу — снова куб. */
    void unboat(Session s, boolean morph) {
        if (s.boat != null) {
            Boat b = s.boat;
            s.boat = null;
            b.eject();
            b.remove();
        }
        if (s.form == Form.BOAT) s.form = Form.CUBE;
        s.boatCooldown = 30;
        if (morph) s.swarm.morph(Layouts.cube(s.swarm.model()), 8, null);
    }

    public void boatExited(Player p, Entity vehicle) {
        Session s = session(p);
        if (s != null && s.boat == vehicle) {
            s.boatCooldown = 30;
            Bukkit.getScheduler().runTask(plugin, () -> {
                if (session(p) == s && s.form == Form.BOAT) unboat(s, true);
            });
        }
    }

    // ═════════ просачивание сквозь тонкие преграды ═════════

    /** Сито: просочиться сквозь тонкую преграду, к которой игрок стоит вплотную. */
    public void squeezeItem(Player p) {
        Session s = swarmOnly(p);
        if (s == null) return;
        if (s.form != Form.CUBE || s.busy > 0 || !onGround(p)) return;
        if (!trySqueeze(s)) plugin.say(p, "squeeze-nothing");
    }

    private boolean trySqueeze(Session s) {
        Player p = s.player;
        BlockFace face = p.getFacing();
        if (!face.isCartesian() || face.getModY() != 0) return false;
        Location loc = p.getLocation();
        Block front = loc.getBlock().getRelative(face);
        double[] extent = obstacle(front, face);
        if (extent == null) return false;
        // Упираемся ли вплотную: расстояние от центра игрока до ближней стороны преграды
        double pos = face.getModX() != 0 ? loc.getX() : loc.getZ();
        int sign = face.getModX() + face.getModZ();
        double near = sign > 0 ? extent[0] : extent[1];
        double gap = (near - pos) * sign;
        if (gap > 0.3) return false;

        double far = sign > 0 ? extent[1] : extent[0];
        double along = far + sign * 0.2;
        double x = face.getModX() != 0 ? along : loc.getX();
        double z = face.getModZ() != 0 ? along : loc.getZ();
        Location land = standingSpot(p.getWorld(), x, loc.getY() + 1, z, 4, 0.0625, 0.3, 0.9);
        if (land == null || land.getY() > loc.getY() + 1.01 || land.getY() < loc.getY() - 3) return false;
        land.setYaw(loc.getYaw());
        land.setPitch(loc.getPitch());

        Frame cube = Layouts.cube(s.swarm.model());
        boolean axisX = face.getModX() != 0;
        s.busy = 16;
        s.form = Form.TRANSFER;
        s.swarm.morph(Layouts.flatten(cube, axisX), 4, null);
        p.getWorld().playSound(loc, Sound.BLOCK_HONEY_BLOCK_SLIDE, 1f, 1.4f);
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (session(p) != s) return;
            s.swarm.follow(land, 6);
        }, 4);
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (session(p) != s || s.form != Form.TRANSFER) return;
            plugin.allowTeleport(p);
            p.teleport(land);
            s.form = Form.CUBE;
            s.swarm.morph(cube, 6, null);
        }, 10);
        return true;
    }

    /** Протяжённость преграды по оси движения [min, max] в мировых координатах, если она тоньше лимита. */
    private double[] obstacle(Block b, BlockFace face) {
        VoxelShape shape = b.getCollisionShape();
        Collection<BoundingBox> boxes = shape.getBoundingBoxes();
        if (boxes.isEmpty()) return null;
        boolean x = face.getModX() != 0;
        double min = Double.MAX_VALUE, max = -Double.MAX_VALUE;
        for (BoundingBox bb : boxes) {
            min = Math.min(min, x ? bb.getMinX() : bb.getMinZ());
            max = Math.max(max, x ? bb.getMaxX() : bb.getMaxZ());
        }
        if (max - min > plugin.getConfig().getDouble("squeeze.max-thickness", 0.5) + 1e-6) return null;
        double base = x ? b.getX() : b.getZ();
        return new double[]{base + min, base + max};
    }

    // ═════════ блок и жидкость ═════════

    /** Слепок: ПКМ по блоку — стать им, повторно — обратно в куб. */
    public void blockItem(Player p, Block clicked) {
        Session s = swarmOnly(p);
        if (s == null || s.busy > 0) return;
        if (s.form == Form.BLOCK || s.form == Form.FLUID) {
            undisguise(s, true);
            return;
        }
        if (s.form != Form.CUBE) return;
        if (clicked == null || clicked.getType().isAir()) {
            plugin.say(p, "disguise-need-block");
            return;
        }
        disguiseBlock(s, clicked.getBlockData().clone());
    }

    /** Капля: вода (с Shift — лава), повторно — обратно в куб. */
    public void fluidItem(Player p, boolean lava) {
        Session s = swarmOnly(p);
        if (s == null || s.busy > 0) return;
        if (s.form == Form.BLOCK || s.form == Form.FLUID) {
            undisguise(s, true);
            return;
        }
        if (s.form != Form.CUBE) return;
        disguiseFluid(s, lava ? Material.LAVA : Material.WATER);
    }

    private Block disguiseCell(Session s) {
        Player p = s.player;
        if (!onGround(p)) {
            plugin.say(p, "disguise-no-ground");
            return null;
        }
        Block cell = p.getLocation().getBlock();
        if (!(cell.getType().isAir() || cell.isReplaceable()) || cell.isLiquid()) {
            plugin.say(p, "disguise-no-room");
            return null;
        }
        if (!cell.getRelative(BlockFace.DOWN).getType().isSolid()) {
            plugin.say(p, "disguise-no-ground");
            return null;
        }
        return cell;
    }

    private void disguiseBlock(Session s, BlockData data) {
        Player p = s.player;
        Material m = data.getMaterial();
        if (!m.isSolid() || !m.isOccluding() || data.createBlockState() instanceof TileState) {
            plugin.say(p, "disguise-unusable");
            return;
        }
        Block cell = disguiseCell(s);
        if (cell == null) return;
        s.cell = cell.getLocation();
        s.form = Form.BLOCK;
        s.busy = 18;
        Location center = s.cell.clone().add(0.5, 0, 0.5);
        center.setYaw(p.getLocation().getYaw());
        center.setPitch(p.getLocation().getPitch());
        plugin.allowTeleport(p);
        p.teleport(center);
        setScale(p, BLOCK_SCALE);
        s.swarm.follow(center, 3);
        Frame box = Layouts.box(s.swarm.model(), 1, 1, 1, 0, Layouts.BLOCK_FILL, false, 0);
        s.swarm.morph(box, 8, Layouts.wave(box, 8, true));
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (session(p) != s || s.form != Form.BLOCK) return;
            s.blockDisplay = p.getWorld().spawn(s.cell, BlockDisplay.class, d -> {
                d.setBlock(data);
                d.setPersistent(false);
                Swarm.tag(d);
                // Чуть больше блока, чтобы не мерцать с соседями
                d.setTransformation(new Transformation(new Vector3f(-0.0005f), new AxisAngle4f(), new Vector3f(1.001f), new AxisAngle4f()));
            });
            if (!plugin.getConfig().getBoolean("show-own-swarm", false)) p.hideEntity(plugin, s.blockDisplay);
            s.swarm.morph(Layouts.hidden(box, new Vector3f(0, 0.5f, 0)), 3, null);
        }, 16);
        p.getWorld().playSound(center, data.getSoundGroup().getPlaceSound(), 1f, 1f);
        plugin.say(p, "disguise-on", Component.translatable(m.translationKey()));
    }

    private void disguiseFluid(Session s, Material fluid) {
        Player p = s.player;
        if (fluid == Material.WATER && p.getWorld().getEnvironment() == World.Environment.NETHER) {
            plugin.say(p, "fluid-evaporates");
            return;
        }
        Block cell = disguiseCell(s);
        if (cell == null) return;
        s.cell = cell.getLocation();
        s.fluid = fluid.createBlockData();
        s.form = Form.FLUID;
        s.busy = 18;
        Location center = s.cell.clone().add(0.5, 0, 0.5);
        center.setYaw(p.getLocation().getYaw());
        center.setPitch(p.getLocation().getPitch());
        plugin.allowTeleport(p);
        p.teleport(center);
        setScale(p, BLOCK_SCALE);
        s.swarm.follow(center, 3);
        Frame box = Layouts.box(s.swarm.model(), 1, 0.88f, 1, 0, Layouts.BLOCK_FILL, false, 0);
        s.swarm.morph(box, 12, Layouts.wave(box, 12, true));
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (session(p) != s || s.form != Form.FLUID) return;
            showFluid(s);
            s.swarm.morph(Layouts.hidden(box, new Vector3f(0, 0.4f, 0)), 4, null);
        }, 20);
        p.getWorld().playSound(center, fluid == Material.WATER ? Sound.ITEM_BUCKET_EMPTY : Sound.ITEM_BUCKET_EMPTY_LAVA, 1f, 1f);
        plugin.say(p, "fluid-on", Component.translatable(fluid.translationKey()));
    }

    /** Жидкость — фальшивый блок, который видят только клиенты рядом. Мир не меняется. */
    private void showFluid(Session s) {
        if (s.fluid == null || s.cell == null) return;
        for (Player viewer : s.cell.getWorld().getPlayers()) {
            if (viewer == s.player) continue;
            if (viewer.getLocation().distanceSquared(s.cell) > 96 * 96) continue;
            viewer.sendBlockChange(s.cell, s.fluid);
            s.fluidViewers.add(viewer.getUniqueId());
        }
    }

    private void restoreFluid(Session s) {
        if (s.cell == null) return;
        BlockData real = s.cell.getBlock().getBlockData();
        for (UUID id : s.fluidViewers) {
            Player v = Bukkit.getPlayer(id);
            if (v != null && v.getWorld() == s.cell.getWorld()) v.sendBlockChange(s.cell, real);
        }
        s.fluidViewers.clear();
        s.fluid = null;
    }

    private void tickDisguise(Session s) {
        if (s.cell == null) return;
        s.swarm.follow(s.cell.clone().add(0.5, 0, 0.5), 2);
        Block real = s.cell.getBlock();
        // Кто-то поставил сюда блок — маскировка ломается
        if (!(real.getType().isAir() || real.isReplaceable()) && s.busy <= 0) {
            undisguise(s, true);
            return;
        }
        if (s.form == Form.FLUID && s.age % 10 == 0 && s.busy <= 0) showFluid(s);
    }

    /** Обратно в куб. morph=false — без анимации (перед выходом из роя). */
    void undisguise(Session s, boolean morph) {
        Player p = s.player;
        boolean wasFluid = s.form == Form.FLUID;
        if (s.blockDisplay != null) {
            s.blockDisplay.remove();
            s.blockDisplay = null;
        }
        if (s.fluid != null) restoreFluid(s);
        s.form = Form.CUBE;
        setScale(p, CUBE_SCALE);
        if (morph) {
            Frame box = Layouts.box(s.swarm.model(), 1, wasFluid ? 0.88f : 1, 1, 0, Layouts.BLOCK_FILL, false, 0);
            s.swarm.morph(box, 1, null);
            Bukkit.getScheduler().runTaskLater(plugin, () -> {
                if (session(p) == s && s.form == Form.CUBE) {
                    Frame cube = Layouts.cube(s.swarm.model());
                    s.swarm.morph(cube, 10, Layouts.wave(cube, 7, false));
                }
            }, 2);
            s.busy = 12;
            plugin.say(p, "disguise-off");
        }
        s.cell = null;
    }

    /** Урон по замаскированному игроку ломает маскировку. */
    public void damaged(Player p) {
        Session s = session(p);
        if (s != null && (s.form == Form.BLOCK || s.form == Form.FLUID) && s.busy <= 0) undisguise(s, true);
    }

    // ═════════ форма моба ═════════

    public boolean mobForm(Player p, Entity target) {
        Session s = swarmOnly(p);
        if (s == null) return true;
        if (s.form == Form.MOB) {
            leaveMob(p);
            return true;
        }
        if (s.form != Form.CUBE || s.busy > 0) return true;
        if (!(target instanceof LivingEntity living) || target instanceof Player || target instanceof EnderDragon
                || target instanceof Wither || target instanceof ArmorStand || Swarm.isOurs(target)) {
            plugin.say(p, "mob-unusable");
            return true;
        }
        double w = clamp(living.getWidth(), 0.1, 16), h = clamp(living.getHeight(), 0.1, 16);
        if (!fits(p.getWorld(), p.getLocation(), w, h)) {
            plugin.say(p, "mob-no-room");
            return true;
        }
        EntitySnapshot snap = living.createSnapshot();
        if (snap == null) {
            plugin.say(p, "mob-unusable");
            return true;
        }
        s.form = Form.MOB;
        s.busy = 14;
        Frame box = Layouts.box(s.swarm.model(), (float) w, (float) h, (float) w, 0, 0.9f, false, 0);
        s.swarm.morph(box, 10, Layouts.wave(box, 6, true));
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (session(p) != s || s.form != Form.MOB) return;
            Entity copy = snap.createEntity(p.getLocation());
            if (!(copy instanceof LivingEntity mob)) {
                copy.remove();
                unmob(s, true);
                return;
            }
            prepareCopy(mob);
            s.mob = mob;
            if (!plugin.getConfig().getBoolean("show-own-swarm", false)) p.hideEntity(plugin, mob);
            setScale(p, clamp(h / 1.8, 0.0625, 16));
            s.swarm.morph(Layouts.hidden(box, new Vector3f(0, (float) h / 2, 0)), 3, null);
        }, 11);
        p.getWorld().playSound(p.getLocation(), Sound.ENTITY_ILLUSIONER_MIRROR_MOVE, 0.8f, 1.2f);
        plugin.say(p, "mob-on", Component.translatable(target.getType().translationKey()));
        return true;
    }

    private static void prepareCopy(LivingEntity mob) {
        Swarm.tag(mob);
        mob.setPersistent(false);
        mob.setInvulnerable(true);
        mob.setSilent(true);
        mob.setGravity(false);
        mob.setCollidable(false);
        mob.setAI(false);
        mob.setCanPickupItems(false);
        mob.setRemoveWhenFarAway(false);
        mob.eject();
        mob.leaveVehicle();
        if (mob instanceof Mob m) m.setTarget(null);
    }

    private void tickMob(Session s) {
        Player p = s.player;
        follow(s, p.getLocation());
        if (s.busy > 0 && s.mob == null) return;
        if (s.mob == null || !s.mob.isValid()) {
            unmob(s, true);
            return;
        }
        Location loc = p.getLocation();
        if (s.mob.getWorld() != loc.getWorld() || s.mob.getLocation().distanceSquared(loc) > 1e-4
                || Math.abs(s.mob.getLocation().getYaw() - loc.getYaw()) > 0.5f) {
            s.mob.teleport(loc);
            s.mob.setRotation(loc.getYaw(), loc.getPitch());
        }
        s.mob.setFireTicks(p.getFireTicks());
    }

    public boolean leaveMob(Player p) {
        Session s = session(p);
        if (s == null || s.form != Form.MOB || s.busy > 0) return false;
        unmob(s, true);
        return true;
    }

    void unmob(Session s, boolean morph) {
        Player p = s.player;
        double w = s.mob != null ? clamp(s.mob.getWidth(), 0.1, 16) : 0.9;
        double h = s.mob != null ? clamp(s.mob.getHeight(), 0.1, 16) : 0.9;
        if (s.mob != null) {
            s.mob.remove();
            s.mob = null;
        }
        s.form = Form.CUBE;
        setScale(p, CUBE_SCALE);
        if (morph) {
            Frame box = Layouts.box(s.swarm.model(), (float) w, (float) h, (float) w, 0, 0.9f, false, 0);
            s.swarm.morph(box, 1, null);
            Bukkit.getScheduler().runTaskLater(plugin, () -> {
                if (session(p) == s && s.form == Form.CUBE) s.swarm.morph(Layouts.cube(s.swarm.model()), 10, null);
            }, 2);
            s.busy = 12;
            plugin.say(p, "disguise-off");
        }
    }

    /** Владелец копии моба (для перенаправления урона). */
    public Player copyOwner(Entity e) {
        for (Session s : sessions.values()) if (s.mob == e) return s.player;
        return null;
    }

    // ═════════ общее ═════════

    private void setScale(Player p, double value) {
        AttributeInstance a = p.getAttribute(Attribute.SCALE);
        if (a != null) a.setBaseValue(value);
    }

    /** Прячет броню и предметы в руках у тех, кто видит игрока (невидимость их не прячет). */
    public void hideGear(Player p) {
        Map<EquipmentSlot, ItemStack> air = new EnumMap<>(EquipmentSlot.class);
        for (EquipmentSlot slot : GEAR) air.put(slot, ItemStack.empty());
        for (Player viewer : p.getTrackedBy()) viewer.sendEquipmentChange(p, air);
    }

    private void showGear(Player p) {
        Map<EquipmentSlot, ItemStack> real = new EnumMap<>(EquipmentSlot.class);
        for (EquipmentSlot slot : GEAR) real.put(slot, p.getEquipment().getItem(slot));
        for (Player viewer : p.getTrackedBy()) viewer.sendEquipmentChange(p, real);
    }

    /** Стена вплотную по горизонтали (ближайшая в сторону взгляда — первой). */
    BlockFace wallContact(Player p) {
        BlockFace facing = p.getFacing();
        List<BlockFace> order = new ArrayList<>(List.of(BlockFace.NORTH, BlockFace.EAST, BlockFace.SOUTH, BlockFace.WEST));
        if (order.remove(facing)) order.addFirst(facing);
        for (BlockFace f : order) if (touches(p, f.getModX() * 0.12, 0, f.getModZ() * 0.12)) return f;
        return null;
    }

    /** Стоит ли на опоре — по коллизиям мира, а не по флагу от клиента. */
    static boolean onGround(Player p) {
        if (p.isInsideVehicle()) return false;
        BoundingBox box = p.getBoundingBox();
        return p.getWorld().hasCollisionsIn(new BoundingBox(box.getMinX() + 0.01, box.getMinY() - 0.05, box.getMinZ() + 0.01,
                box.getMaxX() - 0.01, box.getMinY() + 0.001, box.getMaxZ() - 0.01));
    }

    private boolean touches(Player p, double dx, double dy, double dz) {
        BoundingBox box = p.getBoundingBox().clone().expand(-0.01).shift(dx, dy, dz);
        return p.getWorld().hasCollisionsIn(box);
    }

    static boolean fits(World w, Location at, double width, double height) {
        return fits(w, at.getX(), at.getY(), at.getZ(), width, height);
    }

    static boolean fits(World w, double x, double y, double z, double width, double height) {
        double r = width / 2;
        return !w.hasCollisionsIn(new BoundingBox(x - r, y + 0.001, z - r, x + r, y + height, z + r));
    }

    /**
     * Ищет, где можно стоять, начиная с высоты y и вниз не дальше depth: хитбокс свободен, под ним опора.
     * Высота уточняется до 1/64 блока.
     */
    static Location standingSpot(World w, double x, double y, double z, double depth, double step, double width, double height) {
        double r = width / 2;
        for (double dy = 0; dy <= depth; dy += step) {
            double yy = y - dy;
            if (yy < w.getMinHeight()) return null;
            if (!fits(w, x, yy, z, width, height)) continue;
            if (!w.hasCollisionsIn(new BoundingBox(x - r, yy - step, z - r, x + r, yy, z + r))) continue;
            double lo = yy - step, hi = yy;
            for (int i = 0; i < 8; i++) {
                double mid = (lo + hi) / 2;
                if (fits(w, x, mid, z, width, height)) hi = mid;
                else lo = mid;
            }
            return new Location(w, x, hi, z);
        }
        return null;
    }

    private static double clamp(double v, double lo, double hi) {
        return Math.max(lo, Math.min(hi, v));
    }
}

package fr.skindeep.paper.power;

import fr.skindeep.paper.swarm.Swarm;
import org.bukkit.Location;
import org.bukkit.block.BlockFace;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Boat;
import org.bukkit.entity.BlockDisplay;
import org.bukkit.entity.LivingEntity;
import org.bukkit.entity.Player;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/** Всё, что сервер помнит про игрока в форме роя. */
final class Session {
    final Player player;
    Form form = Form.ENTERING;
    Swarm swarm;
    int busy;
    int age;

    // что вернуть при выходе
    double baseScale = 1;
    double baseGravity = 0.08;
    boolean addedInvisibility;

    // падение
    float lastFall;
    boolean wasOnGround = true;

    // перенос
    boolean aiming;
    Location aimTarget;
    int aimHint;

    // лазание
    int jumpHold;
    double lastClimbVy;

    // просачивание
    BlockFace pushFace;
    int pushTicks;

    // блок / жидкость
    Location cell;
    BlockDisplay blockDisplay;
    BlockData fluid;
    final Set<UUID> fluidViewers = new HashSet<>();

    // моб
    LivingEntity mob;

    // лодка
    Boat boat;
    float boatYaw;
    int boatCooldown;
    int offWater;

    int lastJolt;

    Session(Player player) {
        this.player = player;
    }

    boolean frozen() {
        return form == Form.BLOCK || form == Form.FLUID || form == Form.TRANSFER;
    }
}

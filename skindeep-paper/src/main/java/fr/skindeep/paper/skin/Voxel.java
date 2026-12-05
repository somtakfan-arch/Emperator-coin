package fr.skindeep.paper.skin;

import org.bukkit.block.data.BlockData;
import org.joml.Vector3f;

/**
 * Один воксель тела. pos — центр в блоках относительно ступней, в позе стоя лицом к +Z
 * (правая рука персонажа — к -X). part — часть тела, нужна для волн анимации.
 */
public record Voxel(Vector3f pos, float size, int rgb, BlockData block, Part part) {
    public enum Part { HEAD, BODY, RIGHT_ARM, LEFT_ARM, RIGHT_LEG, LEFT_LEG }
}

package fr.skindeep.paper.skin;

import java.util.List;

/** Тело игрока из вокселей. height — рост в блоках, нужен для волн по высоте. */
public record VoxelModel(List<Voxel> voxels, float height, boolean fromSkin) {
    public int size() {
        return voxels.size();
    }
}

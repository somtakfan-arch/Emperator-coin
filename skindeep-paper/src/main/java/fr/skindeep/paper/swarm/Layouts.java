package fr.skindeep.paper.swarm;

import fr.skindeep.paper.skin.Voxel;
import fr.skindeep.paper.skin.VoxelModel;
import org.joml.Vector3f;

import java.util.*;

/**
 * Формы, в которые складывается рой. Все координаты — в блоках относительно якоря
 * (якорь стоит в ступнях игрока, без поворота), поэтому поворот по yaw считается здесь.
 */
public final class Layouts {
    public static final float CUBE_SIZE = 0.9f;
    public static final float CUBE_FILL = 0.92f;
    public static final float BLOCK_FILL = 0.7f;
    public static final float BOAT_FILL = 0.92f;

    private Layouts() {
    }

    /** Тело стоя, повёрнутое по взгляду игрока. */
    public static Frame body(VoxelModel m, float yaw) {
        Frame f = Frame.of(m.size());
        double rad = Math.toRadians(yaw);
        float cos = (float) Math.cos(rad), sin = (float) Math.sin(rad);
        for (int i = 0; i < m.size(); i++) {
            Voxel v = m.voxels().get(i);
            f.pos()[i].set(rotate(v.pos(), cos, sin));
            f.scale()[i].set(v.size() * 1.02f);
        }
        return f;
    }

    /** Куб 0,9 блока: оболочка заполняется первой, лишние воксели уходят внутрь. Голова — наверху. */
    public static Frame cube(VoxelModel m) {
        return box(m, CUBE_SIZE, CUBE_SIZE, CUBE_SIZE, 0, CUBE_FILL, false, 0);
    }

    /** Коробка w×h×d над якорем (для блока, моба, лодки). openTop — без крышки (корпус лодки). */
    public static Frame box(VoxelModel m, float w, float h, float d, float y0, float fill, boolean openTop, float yaw) {
        int n = m.size();
        // Ищем размер клетки, при котором оболочка коробки впервые вмещает все воксели, и берём шаг крупнее
        float s = Math.max(w, Math.max(h, d)) / 2f;
        int[] dims = dims(w, h, d, s);
        while (shell(dims, openTop) <= n && s > 0.02f) {
            float next = s * 0.96f;
            int[] nd = dims(w, h, d, next);
            if (shell(nd, openTop) > n) break;
            s = next;
            dims = nd;
        }
        int nx = dims[0], ny = dims[1], nz = dims[2];
        float cx = w / nx, cy = h / ny, cz = d / nz;

        List<int[]> shellCells = new ArrayList<>();
        List<int[]> inner = new ArrayList<>();
        for (int y = 0; y < ny; y++) {
            for (int x = 0; x < nx; x++) {
                for (int z = 0; z < nz; z++) {
                    boolean onShell = x == 0 || z == 0 || x == nx - 1 || z == nz - 1 || y == 0 || (!openTop && y == ny - 1);
                    (onShell ? shellCells : inner).add(new int[]{x, y, z});
                }
            }
        }
        Comparator<int[]> cellOrder = Comparator.<int[]>comparingInt(c -> c[1])
                .thenComparingDouble(c -> Math.atan2(c[2] - (nz - 1) / 2.0, c[0] - (nx - 1) / 2.0));
        shellCells.sort(cellOrder);
        inner.sort(cellOrder);

        // Воксели тела раскладываем в том же порядке: снизу вверх и по кругу, так цвета остаются «на своих местах»
        Integer[] order = new Integer[n];
        for (int i = 0; i < n; i++) order[i] = i;
        Arrays.sort(order, Comparator.<Integer>comparingDouble(i -> m.voxels().get(i).pos().y)
                .thenComparingDouble(i -> Math.atan2(m.voxels().get(i).pos().z, m.voxels().get(i).pos().x)));

        // Если оболочка больше числа вокселей, берём её клетки равномерно, чтобы дырки не собирались в одном месте
        List<int[]> cells = new ArrayList<>(n);
        if (shellCells.size() >= n) {
            for (int i = 0; i < n; i++) cells.add(shellCells.get((int) ((long) i * shellCells.size() / n)));
        } else {
            cells.addAll(shellCells);
            for (int i = 0; cells.size() < n; i++) cells.add(inner.isEmpty() ? shellCells.get(i % shellCells.size()) : inner.get(i % inner.size()));
        }

        double rad = Math.toRadians(yaw);
        float cos = (float) Math.cos(rad), sin = (float) Math.sin(rad);
        Frame f = Frame.of(n);
        for (int rank = 0; rank < n; rank++) {
            int vi = order[rank];
            int[] c = cells.get(rank);
            Vector3f local = new Vector3f(
                    (c[0] + 0.5f) * cx - w / 2f,
                    y0 + (c[1] + 0.5f) * cy,
                    (c[2] + 0.5f) * cz - d / 2f);
            f.pos()[vi].set(yaw == 0 ? local : rotate(local, cos, sin));
            f.scale()[vi].set(cx * fill, cy * fill, cz * fill);
        }
        return f;
    }

    /** Корпус лодки: открытая сверху коробка чуть больше настоящей лодки, вытянутая по её курсу. */
    public static Frame boat(VoxelModel m, float yaw) {
        return box(m, 1.25f, 0.5f, 1.6f, -0.05f, BOAT_FILL, true, yaw);
    }

    /** Лужа после жёсткого приземления: диск радиусом radius, воксели приплюснуты. */
    public static Frame splash(Frame from, float radius, Random rnd) {
        Frame f = from.copy();
        for (int i = 0; i < f.size(); i++) {
            double a = rnd.nextDouble() * Math.PI * 2;
            double r = radius * Math.sqrt(rnd.nextDouble());
            float s = from.scale()[i].x * 1.15f;
            f.pos()[i].set((float) (Math.cos(a) * r), 0.03f + rnd.nextFloat() * 0.04f, (float) (Math.sin(a) * r));
            f.scale()[i].set(s, s * 0.35f, s);
        }
        return f;
    }

    /** Поток для переноса: рой вытягивается вдоль направления полёта. */
    public static Frame stream(Frame from, Vector3f dir, Random rnd) {
        Frame f = from.copy();
        Vector3f n = new Vector3f(dir).normalize();
        int count = f.size();
        for (int i = 0; i < count; i++) {
            float t = (i / (float) Math.max(1, count - 1)) * 1.8f - 0.9f;
            Vector3f jitter = new Vector3f(rnd.nextFloat() - 0.5f, rnd.nextFloat() - 0.5f, rnd.nextFloat() - 0.5f).mul(0.25f);
            f.pos()[i].set(n).mul(t).add(0, 0.45f, 0).add(jitter);
            f.scale()[i].mul(0.8f);
        }
        return f;
    }

    /** Сплющенный в плоскость рой — когда протискивается сквозь тонкую преграду. axisX — плоскость YZ. */
    public static Frame flatten(Frame from, boolean axisX) {
        Frame f = from.copy();
        for (int i = 0; i < f.size(); i++) {
            if (axisX) {
                f.pos()[i].x *= 0.08f;
                f.pos()[i].z *= 1.4f;
                f.scale()[i].x *= 0.25f;
            } else {
                f.pos()[i].z *= 0.08f;
                f.pos()[i].x *= 1.4f;
                f.scale()[i].z *= 0.25f;
            }
        }
        return f;
    }

    /** Разлёт от удара: каждый воксель отлетает на strength в случайную сторону. */
    public static Frame scatter(Frame from, float strength, Vector3f push, Random rnd) {
        Frame f = from.copy();
        for (int i = 0; i < f.size(); i++) {
            Vector3f r = new Vector3f(rnd.nextFloat() - 0.5f, rnd.nextFloat() * 0.6f, rnd.nextFloat() - 0.5f).mul(strength * 2f);
            f.pos()[i].add(r).add(new Vector3f(push).mul(strength));
        }
        return f;
    }

    /** Все воксели в точку нулевого размера (спрятать рой, не удаляя сущности). */
    public static Frame hidden(Frame from, Vector3f at) {
        Frame f = from.copy();
        for (int i = 0; i < f.size(); i++) {
            f.pos()[i].set(at);
            f.scale()[i].set(0);
        }
        return f;
    }

    /**
     * Задержки волны по высоте: верх уходит первым. span — длина волны в тиках.
     * fromTop=false — волна идёт снизу.
     */
    public static int[] wave(Frame by, int span, boolean fromTop) {
        int n = by.size();
        float min = Float.MAX_VALUE, max = -Float.MAX_VALUE;
        for (Vector3f p : by.pos()) {
            min = Math.min(min, p.y);
            max = Math.max(max, p.y);
        }
        float h = Math.max(1e-3f, max - min);
        int[] delays = new int[n];
        for (int i = 0; i < n; i++) {
            float t = (by.pos()[i].y - min) / h;
            delays[i] = Math.round((fromTop ? 1 - t : t) * span);
        }
        return delays;
    }

    private static int[] dims(float w, float h, float d, float s) {
        return new int[]{Math.max(1, Math.round(w / s)), Math.max(1, Math.round(h / s)), Math.max(1, Math.round(d / s))};
    }

    private static int shell(int[] dims, boolean openTop) {
        int nx = dims[0], ny = dims[1], nz = dims[2];
        int total = nx * ny * nz;
        int inner = Math.max(0, nx - 2) * Math.max(0, ny - (openTop ? 1 : 2)) * Math.max(0, nz - 2);
        return total - inner;
    }

    /** Поворот из локальных координат тела (лицо к +Z) в мировые по yaw игрока. */
    private static Vector3f rotate(Vector3f v, float cos, float sin) {
        return new Vector3f(v.x * cos - v.z * sin, v.y, v.x * sin + v.z * cos);
    }
}

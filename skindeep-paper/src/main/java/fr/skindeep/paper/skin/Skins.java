package fr.skindeep.paper.skin;

import com.destroystokyo.paper.profile.PlayerProfile;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.profile.PlayerTextures;
import org.joml.Vector3f;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.URL;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Скачивает скин игрока (textures.minecraft.net) и раскладывает его в воксели:
 * каждая часть тела — коробка, у поверхностных клеток цвет берётся с соответствующей грани UV-развёртки.
 * Второй слой (шляпа, куртка) перекрывает первый, где он непрозрачный.
 */
public final class Skins {
    /** Пиксель скина в блоках: 32 пикселя роста = 1,875 блока. */
    public static final float PX = 1.875f / 32f;

    private final JavaPlugin plugin;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final Map<UUID, VoxelModel> models = new ConcurrentHashMap<>();
    private final Map<UUID, String> urls = new ConcurrentHashMap<>();
    private int pixels;

    public Skins(JavaPlugin plugin) {
        this.plugin = plugin;
        reload();
    }

    public void reload() {
        pixels = Math.max(1, Math.min(4, plugin.getConfig().getInt("voxel-pixels", 2)));
        models.clear();
        urls.clear();
    }

    /** Модель игрока; если скин ещё не скачан — модель по умолчанию, а скин начнёт качаться. */
    public VoxelModel model(Player p) {
        VoxelModel m = models.get(p.getUniqueId());
        if (m != null) return m;
        preload(p);
        return defaultModel(false);
    }

    public void forget(UUID id) {
        models.remove(id);
        urls.remove(id);
    }

    /** Асинхронно скачать скин. Вызывать при входе игрока. */
    public void preload(Player p) {
        PlayerProfile profile = p.getPlayerProfile();
        PlayerTextures tex = profile.getTextures();
        URL skin = tex.getSkin();
        boolean slim = tex.getSkinModel() == PlayerTextures.SkinModel.SLIM;
        UUID id = p.getUniqueId();
        if (skin == null) {
            models.put(id, defaultModel(slim));
            return;
        }
        String url = skin.toString().replace("http://", "https://");
        if (url.equals(urls.get(id)) && models.containsKey(id)) return;
        urls.put(id, url);
        Bukkit.getScheduler().runTaskAsynchronously(plugin, () -> {
            try {
                HttpResponse<byte[]> res = http.send(HttpRequest.newBuilder(URI.create(url))
                        .timeout(Duration.ofSeconds(10)).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
                if (res.statusCode() != 200) throw new IllegalStateException("HTTP " + res.statusCode());
                BufferedImage img = ImageIO.read(new ByteArrayInputStream(res.body()));
                if (img == null || img.getWidth() != 64 || (img.getHeight() != 64 && img.getHeight() != 32)) {
                    throw new IllegalStateException("странный размер скина");
                }
                models.put(id, build(img, slim));
            } catch (Exception e) {
                plugin.getLogger().warning("Скин " + p.getName() + " не скачался (" + e.getMessage() + "), беру стандартный");
                models.put(id, defaultModel(slim));
            }
        });
    }

    // ───────── раскладка скина ─────────

    /** Коробка части тела: размер и положение в пикселях, UV первого и второго слоя. */
    private record Box(Voxel.Part part, int w, int h, int d, int minX, int minY, int minZ,
                       int u, int v, int ou, int ov) {
    }

    private static List<Box> boxes(boolean slim, boolean legacy) {
        int aw = slim ? 3 : 4;
        List<Box> list = new ArrayList<>();
        list.add(new Box(Voxel.Part.HEAD, 8, 8, 8, -4, 24, -4, 0, 0, 32, 0));
        list.add(new Box(Voxel.Part.BODY, 8, 12, 4, -4, 12, -2, 16, 16, legacy ? -1 : 16, 32));
        list.add(new Box(Voxel.Part.RIGHT_ARM, aw, 12, 4, -4 - aw, 12, -2, 40, 16, legacy ? -1 : 40, 32));
        list.add(new Box(Voxel.Part.LEFT_ARM, aw, 12, 4, 4, 12, -2, legacy ? 40 : 32, legacy ? 16 : 48, legacy ? -1 : 48, 48));
        list.add(new Box(Voxel.Part.RIGHT_LEG, 4, 12, 4, -4, 0, -2, 0, 16, legacy ? -1 : 0, 32));
        list.add(new Box(Voxel.Part.LEFT_LEG, 4, 12, 4, 0, 0, -2, legacy ? 0 : 16, legacy ? 16 : 48, legacy ? -1 : 0, 48));
        return list;
    }

    private VoxelModel build(BufferedImage img, boolean slim) {
        boolean legacy = img.getHeight() == 32;
        List<Voxel> out = new ArrayList<>();
        int r = pixels;
        for (Box b : boxes(slim, legacy)) {
            int nx = ceil(b.w, r), ny = ceil(b.h, r), nz = ceil(b.d, r);
            for (int i = 0; i < nx; i++) {
                for (int j = 0; j < ny; j++) {
                    for (int k = 0; k < nz; k++) {
                        boolean surface = i == 0 || j == 0 || k == 0 || i == nx - 1 || j == ny - 1 || k == nz - 1;
                        if (!surface) continue;
                        // Пиксель в центре клетки, по осям коробки: x — от правого бока, y — сверху, z — от лица
                        int px = Math.min(i * r + r / 2, b.w - 1);
                        int py = Math.min(j * r + r / 2, b.h - 1);
                        int pz = Math.min(k * r + r / 2, b.d - 1);
                        int[] uv = faceUv(b, i, j, k, nx, ny, nz, px, py, pz);
                        int rgb = pixel(img, b, uv[0], uv[1]);
                        float x0 = i * r, x1 = Math.min((i + 1) * r, b.w);
                        float y0 = j * r, y1 = Math.min((j + 1) * r, b.h);
                        float z0 = k * r, z1 = Math.min((k + 1) * r, b.d);
                        Vector3f pos = new Vector3f(
                                (b.minX + (x0 + x1) / 2f) * PX,
                                (b.minY + b.h - (y0 + y1) / 2f) * PX,
                                (b.minZ + b.d - (z0 + z1) / 2f) * PX);
                        out.add(new Voxel(pos, r * PX, rgb, Palette.nearest(rgb), b.part));
                    }
                }
            }
        }
        return new VoxelModel(List.copyOf(out), 32 * PX, true);
    }

    /** Смещение пикселя внутри UV-развёртки коробки для грани, которой касается клетка. */
    private static int[] faceUv(Box b, int i, int j, int k, int nx, int ny, int nz, int px, int py, int pz) {
        int w = b.w, h = b.h, d = b.d;
        if (k == 0) return new int[]{d + px, d + py};                        // лицо
        if (k == nz - 1) return new int[]{2 * d + w + (w - 1 - px), d + py};  // спина
        if (i == 0) return new int[]{d - 1 - pz, d + py};                     // правый бок
        if (i == nx - 1) return new int[]{d + w + pz, d + py};                // левый бок
        if (j == 0) return new int[]{d + px, d - 1 - pz};                     // верх
        return new int[]{d + w + px, pz};                                     // низ
    }

    private static int pixel(BufferedImage img, Box b, int du, int dv) {
        if (b.ou >= 0) {
            int over = argb(img, b.ou + du, b.ov + dv);
            if ((over >>> 24) >= 128) return over & 0xFFFFFF;
        }
        int base = argb(img, b.u + du, b.v + dv);
        if ((base >>> 24) < 16) return 0x808080;
        return base & 0xFFFFFF;
    }

    private static int argb(BufferedImage img, int x, int y) {
        if (x < 0 || y < 0 || x >= img.getWidth() || y >= img.getHeight()) return 0;
        return img.getRGB(x, y);
    }

    private static int ceil(int a, int b) {
        return (a + b - 1) / b;
    }

    // ───────── скин по умолчанию ─────────

    private VoxelModel defaultModel(boolean slim) {
        BufferedImage img = new BufferedImage(64, 64, BufferedImage.TYPE_INT_ARGB);
        int skin = 0xFFB98A6B, hair = 0xFF3B2716, shirt = 0xFF16A5A5, pants = 0xFF3B3E9E, shoes = 0xFF505050;
        fill(img, 0, 0, 32, 16, skin);
        fill(img, 8, 0, 8, 8, hair);                     // макушка
        fill(img, 0, 8, 32, 2, hair);                    // волосы по кругу
        fill(img, 16, 16, 24, 16, shirt);                // торс
        fill(img, 40, 16, 16, 16, skin);                 // правая рука
        fill(img, 40, 16, 16, 8, shirt);
        fill(img, 32, 48, 16, 16, skin);                 // левая рука
        fill(img, 32, 48, 16, 8, shirt);
        fill(img, 0, 16, 16, 16, pants);                 // правая нога
        fill(img, 0, 28, 16, 4, shoes);
        fill(img, 16, 48, 16, 16, pants);                // левая нога
        fill(img, 16, 60, 16, 4, shoes);
        img.setRGB(9, 12, 0xFFFFFFFF);                   // глаза
        img.setRGB(10, 12, 0xFF4A3A8C);
        img.setRGB(13, 12, 0xFF4A3A8C);
        img.setRGB(14, 12, 0xFFFFFFFF);
        VoxelModel m = build(img, slim);
        return new VoxelModel(m.voxels(), m.height(), false);
    }

    private static void fill(BufferedImage img, int x, int y, int w, int h, int c) {
        for (int i = x; i < x + w; i++) for (int j = y; j < y + h; j++) img.setRGB(i, j, c);
    }
}

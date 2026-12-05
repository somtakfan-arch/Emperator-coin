package com.emperator.exchange.data;

import org.bukkit.Bukkit;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.plugin.java.JavaPlugin;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.*;

/**
 * Все счета держатся в памяти (нужно для рейтинга и переводов офлайн-игрокам),
 * на диск пишутся в plugins/EmperatorExchange/players/&lt;uuid&gt;.yml.
 * YAML собирается в основном потоке, сама запись файла — асинхронно.
 */
public final class AccountStore {
    private final JavaPlugin plugin;
    private final File dir;
    private final Map<UUID, Account> accounts = new HashMap<>();
    private final Set<UUID> dirty = new HashSet<>();

    public AccountStore(JavaPlugin plugin) {
        this.plugin = plugin;
        this.dir = new File(plugin.getDataFolder(), "players");
    }

    public void loadAll() {
        if (!dir.isDirectory() && !dir.mkdirs()) {
            plugin.getLogger().severe("Не могу создать папку " + dir);
            return;
        }
        File[] files = dir.listFiles((d, n) -> n.endsWith(".yml"));
        if (files == null) return;
        for (File f : files) {
            try {
                Account a = read(f);
                accounts.put(a.id(), a);
            } catch (Exception e) {
                plugin.getLogger().warning("Пропускаю битый файл " + f.getName() + ": " + e.getMessage());
            }
        }
        plugin.getLogger().info("Загружено счетов: " + accounts.size());
    }

    public Collection<Account> all() {
        return Collections.unmodifiableCollection(accounts.values());
    }

    public Account find(UUID id) {
        return accounts.get(id);
    }

    public Account findByName(String name) {
        for (Account a : accounts.values()) if (a.name().equalsIgnoreCase(name)) return a;
        return null;
    }

    /** Счёт игрока; новому выдаётся стартовый баланс. */
    public Account getOrCreate(UUID id, String name, double startBalance) {
        Account a = accounts.get(id);
        if (a == null) {
            a = new Account(id, name);
            a.balance("USDT").amount = startBalance;
            accounts.put(id, a);
            markDirty(a);
        } else if (!a.name().equals(name)) {
            a.name(name);
            markDirty(a);
        }
        return a;
    }

    /** Обнулить счёт: только стартовые USDT, без монет, ордеров и истории. */
    public void reset(Account a, double startBalance) {
        a.balances.clear();
        a.orders.clear();
        a.history.clear();
        a.inbox.clear();
        a.balance("USDT").amount = startBalance;
        markDirty(a);
    }

    public void markDirty(Account a) {
        dirty.add(a.id());
    }

    /** Сохраняет изменённые счета. async=false — при выключении сервера. */
    public void flush(boolean async) {
        if (dirty.isEmpty()) return;
        Map<File, String> out = new HashMap<>();
        for (UUID id : dirty) {
            Account a = accounts.get(id);
            if (a != null) out.put(new File(dir, id + ".yml"), write(a));
        }
        dirty.clear();
        Runnable task = () -> out.forEach(this::writeFile);
        if (async) Bukkit.getScheduler().runTaskAsynchronously(plugin, task);
        else task.run();
    }

    private void writeFile(File f, String content) {
        try {
            File tmp = new File(f.getParentFile(), f.getName() + ".tmp");
            Files.writeString(tmp.toPath(), content, StandardCharsets.UTF_8);
            Files.move(tmp.toPath(), f.toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            plugin.getLogger().severe("Не удалось сохранить " + f.getName() + ": " + e.getMessage());
        }
    }

    private static String write(Account a) {
        YamlConfiguration y = new YamlConfiguration();
        y.set("name", a.name());
        y.set("created", a.createdAt);
        y.set("next-order-id", a.nextOrderId);
        a.balances.forEach((asset, b) -> {
            if (b.isEmpty() && !"USDT".equals(asset)) return;
            String p = "balances." + asset + ".";
            y.set(p + "amount", b.amount);
            y.set(p + "locked", b.locked);
            y.set(p + "avg-price", b.avgPrice);
        });
        List<Map<String, Object>> orders = new ArrayList<>();
        for (Order o : a.orders) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", o.id());
            m.put("side", o.side().name());
            m.put("base", o.base());
            m.put("qty", o.qty());
            m.put("price", o.price());
            m.put("created", o.createdAt());
            orders.add(m);
        }
        y.set("orders", orders);
        List<Map<String, Object>> hist = new ArrayList<>();
        for (TradeRecord r : a.history) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("time", r.time());
            m.put("type", r.type());
            m.put("side", r.side().name());
            m.put("asset", r.asset());
            m.put("qty", r.qty());
            m.put("price", r.price());
            m.put("fee", r.fee());
            if (r.peer() != null) m.put("peer", r.peer());
            hist.add(m);
        }
        y.set("history", hist);
        y.set("inbox", a.inbox);
        return y.saveToString();
    }

    private static Account read(File f) {
        YamlConfiguration y = YamlConfiguration.loadConfiguration(f);
        UUID id = UUID.fromString(f.getName().substring(0, f.getName().length() - 4));
        Account a = new Account(id, y.getString("name", id.toString().substring(0, 8)));
        a.createdAt = y.getLong("created", System.currentTimeMillis());
        a.nextOrderId = y.getInt("next-order-id", 1);
        ConfigurationSection bs = y.getConfigurationSection("balances");
        if (bs != null) {
            for (String asset : bs.getKeys(false)) {
                a.balances.put(asset, new Balance(
                        bs.getDouble(asset + ".amount"),
                        bs.getDouble(asset + ".locked"),
                        bs.getDouble(asset + ".avg-price")));
            }
        }
        for (Map<?, ?> m : y.getMapList("orders")) {
            a.orders.add(new Order(num(m, "id").intValue(), Side.valueOf(String.valueOf(m.get("side"))),
                    String.valueOf(m.get("base")), num(m, "qty").doubleValue(), num(m, "price").doubleValue(),
                    num(m, "created").longValue()));
        }
        for (Map<?, ?> m : y.getMapList("history")) {
            a.history.addLast(new TradeRecord(num(m, "time").longValue(), String.valueOf(m.get("type")),
                    Side.valueOf(String.valueOf(m.get("side"))), String.valueOf(m.get("asset")),
                    num(m, "qty").doubleValue(), num(m, "price").doubleValue(), num(m, "fee").doubleValue(),
                    m.containsKey("peer") ? String.valueOf(m.get("peer")) : null));
        }
        a.inbox.addAll(y.getStringList("inbox"));
        return a;
    }

    private static Number num(Map<?, ?> m, String k) {
        Object v = m.get(k);
        return v instanceof Number n ? n : 0;
    }
}

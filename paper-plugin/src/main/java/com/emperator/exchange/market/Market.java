package com.emperator.exchange.market;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.bukkit.Material;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.plugin.java.JavaPlugin;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * Живые цены. Опрашивает Binance (сначала зеркало data-api.binance.vision, оно не режется по региону),
 * если не ответил — CoinGecko. Запросы идут в асинхронном потоке, цены лежат в потокобезопасной карте.
 */
public final class Market {
    private final JavaPlugin plugin;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();
    private final Map<String, Pair> pairs = new LinkedHashMap<>();
    private final Map<String, Ticker> tickers = new ConcurrentHashMap<>();
    private final List<String> sources = new ArrayList<>();
    private volatile String lastSource = "—";
    private volatile boolean warnedOffline = false;

    public Market(JavaPlugin plugin) {
        this.plugin = plugin;
        reload();
    }

    public void reload() {
        pairs.clear();
        sources.clear();
        sources.addAll(plugin.getConfig().getStringList("price-sources"));
        ConfigurationSection sec = plugin.getConfig().getConfigurationSection("pairs");
        if (sec == null) return;
        for (String base : sec.getKeys(false)) {
            ConfigurationSection p = sec.getConfigurationSection(base);
            if (p == null) continue;
            String b = base.toUpperCase(Locale.ROOT);
            Material icon = Material.matchMaterial(p.getString("icon", "PAPER"));
            if (icon == null || !icon.isItem()) {
                plugin.getLogger().warning("Неизвестный предмет у " + b + ": " + p.getString("icon") + ", ставлю PAPER");
                icon = Material.PAPER;
            }
            pairs.put(b, new Pair(b, p.getString("name", b), icon, p.getString("cg", "")));
        }
    }

    public Collection<Pair> pairs() {
        return Collections.unmodifiableCollection(pairs.values());
    }

    /** Ищет пару по монете (btc) или символу (BTCUSDT). */
    public Pair pair(String input) {
        if (input == null) return null;
        String s = input.toUpperCase(Locale.ROOT);
        if (s.endsWith("USDT") && s.length() > 4) s = s.substring(0, s.length() - 4);
        return pairs.get(s);
    }

    public Ticker ticker(String base) {
        return tickers.get(base);
    }

    /** Цена монеты в USDT, 0 если цены ещё нет. USDT стоит 1. */
    public double price(String asset) {
        if ("USDT".equals(asset)) return 1;
        Ticker t = tickers.get(asset);
        return t == null ? 0 : t.price();
    }

    public String lastSource() {
        return lastSource;
    }

    /** Блокирующий запрос всех цен. Вызывать только из асинхронного потока. */
    public boolean refresh() {
        for (String base : sources) {
            try {
                fetchBinance(base);
                lastSource = URI.create(base).getHost();
                warnedOffline = false;
                return true;
            } catch (Exception e) {
                plugin.getLogger().fine("Binance " + base + " не ответил: " + e.getMessage());
            }
        }
        try {
            fetchCoinGecko();
            lastSource = "coingecko";
            warnedOffline = false;
            return true;
        } catch (Exception e) {
            if (!warnedOffline) {
                plugin.getLogger().warning("Не удалось получить цены ни из одного источника: " + e.getMessage());
                warnedOffline = true;
            }
            return false;
        }
    }

    private String get(String url) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(8))
                .header("Accept", "application/json")
                .header("User-Agent", "EmperatorExchange")
                .GET().build();
        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() != 200) throw new IllegalStateException("HTTP " + res.statusCode());
        return res.body();
    }

    private void fetchBinance(String base) throws Exception {
        String symbols = pairs.values().stream()
                .map(p -> "\"" + p.symbol() + "\"")
                .collect(Collectors.joining(",", "[", "]"));
        String url = base + "/api/v3/ticker/24hr?type=MINI&symbols=" + URLEncoder.encode(symbols, StandardCharsets.UTF_8);
        JsonElement root = JsonParser.parseString(get(url));
        if (!root.isJsonArray()) throw new IllegalStateException("ответ не массив");
        JsonArray arr = root.getAsJsonArray();
        long now = System.currentTimeMillis();
        int n = 0;
        for (JsonElement el : arr) {
            JsonObject o = el.getAsJsonObject();
            String sym = o.get("symbol").getAsString();
            Pair p = pair(sym);
            if (p == null) continue;
            double last = o.get("lastPrice").getAsDouble();
            double open = o.get("openPrice").getAsDouble();
            if (last <= 0) continue;
            double change = open > 0 ? (last - open) / open * 100 : 0;
            tickers.put(p.base(), new Ticker(last, change, now));
            n++;
        }
        if (n == 0) throw new IllegalStateException("пустой ответ");
    }

    private void fetchCoinGecko() throws Exception {
        Map<String, Pair> byId = new HashMap<>();
        for (Pair p : pairs.values()) if (!p.coingeckoId().isEmpty()) byId.put(p.coingeckoId(), p);
        String ids = String.join(",", byId.keySet());
        String url = "https://api.coingecko.com/api/v3/simple/price?vs_currencies=usd&include_24hr_change=true&ids="
                + URLEncoder.encode(ids, StandardCharsets.UTF_8);
        JsonObject root = JsonParser.parseString(get(url)).getAsJsonObject();
        long now = System.currentTimeMillis();
        int n = 0;
        for (Map.Entry<String, JsonElement> e : root.entrySet()) {
            Pair p = byId.get(e.getKey());
            if (p == null) continue;
            JsonObject o = e.getValue().getAsJsonObject();
            if (!o.has("usd")) continue;
            double change = o.has("usd_24h_change") && !o.get("usd_24h_change").isJsonNull()
                    ? o.get("usd_24h_change").getAsDouble() : 0;
            tickers.put(p.base(), new Ticker(o.get("usd").getAsDouble(), change, now));
            n++;
        }
        if (n == 0) throw new IllegalStateException("пустой ответ CoinGecko");
    }
}

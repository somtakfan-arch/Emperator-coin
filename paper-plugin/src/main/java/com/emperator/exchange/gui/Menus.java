package com.emperator.exchange.gui;

import com.emperator.exchange.ExchangePlugin;
import com.emperator.exchange.data.Account;
import com.emperator.exchange.data.Balance;
import com.emperator.exchange.data.Order;
import com.emperator.exchange.data.Side;
import com.emperator.exchange.data.TradeRecord;
import com.emperator.exchange.market.Pair;
import com.emperator.exchange.market.Ticker;
import com.emperator.exchange.trade.TradeException;
import com.emperator.exchange.util.Fmt;
import com.emperator.exchange.util.Msg;
import net.kyori.adventure.text.Component;
import org.bukkit.Bukkit;
import org.bukkit.Material;
import org.bukkit.Sound;
import org.bukkit.entity.Player;
import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.ItemFlag;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.ItemMeta;
import org.bukkit.inventory.meta.SkullMeta;

import java.util.*;

/** Сундучные меню биржи. Содержимое перерисовывается при каждом обновлении цен. */
public final class Menus {
    private final ExchangePlugin plugin;

    public Menus(ExchangePlugin plugin) {
        this.plugin = plugin;
    }

    // ───────── открытие ─────────

    public void openMain(Player p) {
        open(p, new MenuHolder(MenuHolder.Kind.MAIN, null), 54, "Биржа — рынки");
    }

    public void openCoin(Player p, String coin) {
        Pair pair = plugin.market().pair(coin);
        if (pair == null) return;
        open(p, new MenuHolder(MenuHolder.Kind.COIN, pair.base()), 36, pair.name() + " · " + pair.base() + "/USDT");
    }

    public void openWallet(Player p) {
        open(p, new MenuHolder(MenuHolder.Kind.WALLET, null), 54, "Кошелёк");
    }

    public void openOrders(Player p) {
        open(p, new MenuHolder(MenuHolder.Kind.ORDERS, null), 54, "Открытые ордера");
    }

    public void openTop(Player p) {
        open(p, new MenuHolder(MenuHolder.Kind.TOP, null), 36, "Рейтинг трейдеров");
    }

    public void openHistory(Player p) {
        open(p, new MenuHolder(MenuHolder.Kind.HISTORY, null), 54, "История сделок");
    }

    private void open(Player p, MenuHolder h, int size, String title) {
        Inventory inv = Bukkit.createInventory(h, size, Msg.mm("<dark_gray>" + Msg.esc(title)));
        h.inventory(inv);
        render(p, h);
        p.openInventory(inv);
    }

    /** Перерисовать открытые у игроков меню (после обновления цен или сделки). */
    public void refreshOpen() {
        for (Player p : Bukkit.getOnlinePlayers()) {
            if (p.getOpenInventory().getTopInventory().getHolder(false) instanceof MenuHolder h) render(p, h);
        }
    }

    public void render(Player p, MenuHolder h) {
        Inventory inv = h.getInventory();
        inv.clear();
        h.actions.clear();
        Account a = plugin.account(p);
        switch (h.kind) {
            case MAIN -> renderMain(p, h, a);
            case COIN -> renderCoin(p, h, a);
            case WALLET -> renderWallet(p, h, a);
            case ORDERS -> renderOrders(p, h, a);
            case TOP -> renderTop(p, h, a);
            case HISTORY -> renderHistory(p, h, a);
        }
    }

    // ───────── экраны ─────────

    private void renderMain(Player p, MenuHolder h, Account a) {
        int slot = 0;
        for (Pair pair : plugin.market().pairs()) {
            if (slot >= 45) break;
            set(h, slot++, coinItem(pair, a), () -> openCoin(p, pair.base()));
        }
        navBar(p, h, a);
    }

    private void renderCoin(Player p, MenuHolder h, Account a) {
        Pair pair = plugin.market().pair(h.coin);
        Ticker t = plugin.market().ticker(pair.base());
        double price = t == null ? 0 : t.price();
        Balance coin = a.peek(pair.base());
        Balance usdt = a.peek("USDT");

        set(h, 4, coinItem(pair, a), null);

        int[] buySlots = {10, 11, 12, 13};
        double[] buyAmounts = {10, 100, 1000, -1};
        for (int i = 0; i < 4; i++) {
            double amt = buyAmounts[i];
            double spend = amt < 0 ? usdt.amount : amt;
            String label = amt < 0 ? "Купить на все USDT" : "Купить на " + Fmt.usdt(amt) + " USDT";
            List<String> lore = new ArrayList<>();
            if (price > 0) lore.add("<gray>Получишь ≈ <white>" + Fmt.amount(spend / price * (1 - plugin.trade().fee())) + " " + pair.base());
            lore.add("<gray>Свободно: <white>" + Fmt.usdt(usdt.amount) + " USDT");
            set(h, buySlots[i], item(Material.LIME_STAINED_GLASS_PANE, "<green><b>" + label, lore),
                    () -> act(p, h, () -> {
                        double got = plugin.trade().marketBuy(a, pair, spend);
                        return "Куплено <white>" + Fmt.amount(got) + " " + pair.base() + "</white> по <white>" + Fmt.price(plugin.market().price(pair.base())) + "</white>";
                    }));
        }

        int[] sellSlots = {14, 15, 16};
        double[] sellParts = {0.25, 0.5, 1.0};
        for (int i = 0; i < 3; i++) {
            double part = sellParts[i];
            double qty = part >= 1 ? coin.amount : Fmt.floor8(coin.amount * part);
            List<String> lore = new ArrayList<>();
            lore.add("<gray>Продашь <white>" + Fmt.amount(qty) + " " + pair.base());
            if (price > 0) lore.add("<gray>Получишь ≈ <white>" + Fmt.usdt(qty * price * (1 - plugin.trade().fee())) + " USDT");
            set(h, sellSlots[i], item(Material.RED_STAINED_GLASS_PANE, "<red><b>Продать " + (int) (part * 100) + "%", lore),
                    () -> act(p, h, () -> {
                        double got = plugin.trade().marketSell(a, pair, qty);
                        return "Продано <white>" + Fmt.amount(qty) + " " + pair.base() + "</white>, получено <white>" + Fmt.usdt(got) + " USDT</white>";
                    }));
        }

        List<String> limitLore = List.of(
                "<gray>Своя сумма и лимитные ордера — командой:",
                "<white>/ex buy " + pair.base().toLowerCase() + " 250",
                "<white>/ex sell " + pair.base().toLowerCase() + " all",
                "<white>/ex limit buy " + pair.base().toLowerCase() + " 0.5 " + (price > 0 ? Fmt.price(price * 0.95).replace(" ", "").replace(',', '.') : "<цена>"),
                "<white>/ex send <ник> " + pair.base().toLowerCase() + " 0.1");
        set(h, 22, item(Material.WRITABLE_BOOK, "<yellow>Другая сумма и лимитки", limitLore), null);

        set(h, 27, item(Material.ARROW, "<white>Назад к рынкам", List.of()), () -> openMain(p));
        set(h, 31, walletIcon(p, a), () -> openWallet(p));
        set(h, 35, item(Material.WRITABLE_BOOK, "<white>Мои ордера", List.of("<gray>Открыто: <white>" + a.orders().size())), () -> openOrders(p));
        fill(h, Material.GRAY_STAINED_GLASS_PANE);
    }

    private void renderWallet(Player p, MenuHolder h, Account a) {
        int slot = 0;
        List<Map.Entry<String, Balance>> list = new ArrayList<>(a.balances().entrySet());
        list.removeIf(e -> e.getValue().isEmpty() && !"USDT".equals(e.getKey()));
        list.sort(Comparator.comparingDouble((Map.Entry<String, Balance> e) ->
                -e.getValue().total() * plugin.market().price(e.getKey())));
        for (var e : list) {
            if (slot >= 45) break;
            String asset = e.getKey();
            Balance b = e.getValue();
            double price = plugin.market().price(asset);
            List<String> lore = new ArrayList<>();
            lore.add("<gray>Свободно: <white>" + Fmt.amount(b.amount));
            if (b.locked > 0) lore.add("<gray>В ордерах: <white>" + Fmt.amount(b.locked));
            lore.add("<gray>Стоимость: <white>" + Fmt.usdt(b.total() * price) + " USDT");
            if (!"USDT".equals(asset) && b.avgPrice > 0 && price > 0) {
                double pnl = (price - b.avgPrice) * b.total();
                double pct = (price / b.avgPrice - 1) * 100;
                lore.add("<gray>Средняя цена входа: <white>" + Fmt.price(b.avgPrice));
                lore.add("<gray>Прибыль: " + (pnl >= 0 ? "<green>+" : "<red>") + Fmt.usdt(pnl) + " USDT (" + Fmt.percent(pct) + ")");
                lore.add("");
                lore.add("<yellow>Нажми, чтобы торговать");
            }
            Pair pair = plugin.market().pair(asset);
            Material icon = pair != null ? pair.icon() : Material.EMERALD_BLOCK;
            set(h, slot++, item(icon, "<gold><b>" + asset, lore), pair == null ? null : () -> openCoin(p, asset));
        }
        navBar(p, h, a);
    }

    private void renderOrders(Player p, MenuHolder h, Account a) {
        int slot = 0;
        for (Order o : a.orders()) {
            if (slot >= 45) break;
            double price = plugin.market().price(o.base());
            List<String> lore = new ArrayList<>();
            lore.add("<gray>" + (o.side() == Side.BUY ? "<green>Покупка" : "<red>Продажа") + " <white>" + Fmt.amount(o.qty()) + " " + o.base());
            lore.add("<gray>Цена ордера: <white>" + Fmt.price(o.price()));
            lore.add("<gray>Сейчас: <white>" + Fmt.price(price));
            lore.add("<gray>Сумма: <white>" + Fmt.usdt(o.total()) + " USDT");
            lore.add("<gray>Создан: <white>" + Fmt.time(o.createdAt()));
            lore.add("");
            lore.add("<red>Нажми, чтобы отменить");
            Material m = o.side() == Side.BUY ? Material.LIME_DYE : Material.RED_DYE;
            set(h, slot++, item(m, "<white>Ордер #" + o.id() + " · " + o.base() + "/USDT", lore), () -> act(p, h, () -> {
                plugin.trade().cancel(a, o.id());
                return "Ордер #" + o.id() + " отменён, средства разморожены";
            }));
        }
        if (slot == 0) {
            set(h, 22, item(Material.BARRIER, "<gray>Открытых ордеров нет", List.of(
                    "<gray>Лимитка: <white>/ex limit buy btc 0.01 60000")), null);
        }
        navBar(p, h, a);
    }

    private void renderTop(Player p, MenuHolder h, Account a) {
        List<Account> all = new ArrayList<>(plugin.store().all());
        Map<UUID, Double> value = new HashMap<>();
        for (Account x : all) value.put(x.id(), plugin.trade().portfolio(x));
        all.sort(Comparator.comparingDouble(x -> -value.get(x.id())));
        double start = plugin.getConfig().getDouble("start-balance", 10000);
        int[] slots = {4, 12, 13, 14, 19, 20, 21, 22, 23, 24, 25};
        for (int i = 0; i < Math.min(slots.length, all.size()); i++) {
            Account x = all.get(i);
            double v = value.get(x.id());
            double pct = start > 0 ? (v / start - 1) * 100 : 0;
            String place = switch (i) { case 0 -> "<gold>🥇"; case 1 -> "<white>🥈"; case 2 -> "<#cd7f32>🥉"; default -> "<gray>#" + (i + 1); };
            ItemStack head = head(x, place + " <white>" + Msg.esc(x.name()), List.of(
                    "<gray>Портфель: <white>" + Fmt.usdt(v) + " USDT",
                    "<gray>С начала: " + (pct >= 0 ? "<green>" : "<red>") + Fmt.percent(pct)));
            set(h, slots[i], head, null);
        }
        int me = 0;
        for (int i = 0; i < all.size(); i++) if (all.get(i).id().equals(a.id())) me = i + 1;
        set(h, 31, head(a, "<yellow>Ты на " + me + " месте", List.of(
                "<gray>Портфель: <white>" + Fmt.usdt(value.getOrDefault(a.id(), 0.0)) + " USDT",
                "<gray>Всего трейдеров: <white>" + all.size())), null);
        set(h, 27, item(Material.ARROW, "<white>Назад к рынкам", List.of()), () -> openMain(p));
    }

    private void renderHistory(Player p, MenuHolder h, Account a) {
        int slot = 0;
        for (TradeRecord r : a.history()) {
            if (slot >= 45) break;
            String title;
            Material m;
            List<String> lore = new ArrayList<>();
            switch (r.type()) {
                case "SEND" -> {
                    title = "<gold>Перевод → " + Msg.esc(String.valueOf(r.peer()));
                    m = Material.PAPER;
                    lore.add("<gray>Отправлено <white>" + Fmt.amount(r.qty()) + " " + r.asset());
                }
                case "RECEIVE" -> {
                    title = "<aqua>Перевод от " + Msg.esc(String.valueOf(r.peer()));
                    m = Material.MAP;
                    lore.add("<gray>Получено <white>" + Fmt.amount(r.qty()) + " " + r.asset());
                }
                case "ADMIN" -> {
                    title = "<light_purple>Начисление администратора";
                    m = Material.NETHER_STAR;
                    lore.add("<gray><white>" + Fmt.amount(r.qty()) + " " + r.asset());
                }
                default -> {
                    boolean buy = r.side() == Side.BUY;
                    title = (buy ? "<green>Покупка " : "<red>Продажа ") + r.asset() + ("LIMIT".equals(r.type()) ? " <gray>(лимит)" : "");
                    m = buy ? Material.LIME_DYE : Material.RED_DYE;
                    lore.add("<gray>Количество: <white>" + Fmt.amount(r.qty()) + " " + r.asset());
                    lore.add("<gray>Цена: <white>" + Fmt.price(r.price()));
                    lore.add("<gray>Сумма: <white>" + Fmt.usdt(r.qty() * r.price()) + " USDT");
                    lore.add("<gray>Комиссия: <white>" + Fmt.amount(r.fee()) + " " + (buy ? r.asset() : "USDT"));
                }
            }
            lore.add("<dark_gray>" + Fmt.time(r.time()));
            set(h, slot++, item(m, title, lore), null);
        }
        if (slot == 0) set(h, 22, item(Material.BARRIER, "<gray>Сделок пока не было", List.of()), null);
        navBar(p, h, a);
    }

    // ───────── общие элементы ─────────

    private void navBar(Player p, MenuHolder h, Account a) {
        set(h, 45, item(Material.SUNFLOWER, "<white>Рынки", List.of("<gray>Все монеты и цены")), () -> openMain(p));
        set(h, 47, walletIcon(p, a), () -> openWallet(p));
        set(h, 48, item(Material.WRITABLE_BOOK, "<white>Ордера", List.of("<gray>Открыто: <white>" + a.orders().size())), () -> openOrders(p));
        set(h, 49, head(a, "<gold><b>" + Msg.esc(p.getName()), List.of(
                "<gray>Портфель: <white>" + Fmt.usdt(plugin.trade().portfolio(a)) + " USDT",
                "<gray>Свободно USDT: <white>" + Fmt.usdt(a.peek("USDT").amount))), null);
        set(h, 50, item(Material.BOOK, "<white>История", List.of("<gray>Последние сделки и переводы")), () -> openHistory(p));
        set(h, 51, item(Material.GOLDEN_HELMET, "<white>Рейтинг", List.of("<gray>Лучшие трейдеры сервера")), () -> openTop(p));
        set(h, 53, item(Material.CLOCK, "<gray>Цены: " + plugin.market().lastSource(), List.of(
                "<gray>Обновляются каждые " + plugin.getConfig().getInt("price-refresh-seconds", 10) + " с",
                "<gray>Деньги виртуальные, вывода нет")), null);
        for (int s = 45; s < 54; s++) if (h.getInventory().getItem(s) == null) set(h, s, filler(Material.BLACK_STAINED_GLASS_PANE), null);
    }

    private ItemStack walletIcon(Player p, Account a) {
        return item(Material.CHEST, "<white>Кошелёк", List.of(
                "<gray>Портфель: <white>" + Fmt.usdt(plugin.trade().portfolio(a)) + " USDT",
                "<gray>Монет: <white>" + Math.max(0, a.balances().size() - 1)));
    }

    private ItemStack coinItem(Pair pair, Account a) {
        Ticker t = plugin.market().ticker(pair.base());
        List<String> lore = new ArrayList<>();
        if (t == null) {
            lore.add("<gray>Цена загружается…");
        } else {
            lore.add("<gray>Цена: <white>" + Fmt.price(t.price()) + " USDT");
            lore.add("<gray>24ч: " + Msg.change(t.change24h()));
        }
        Balance b = a.peek(pair.base());
        if (!b.isEmpty()) {
            lore.add("");
            lore.add("<gray>У тебя: <white>" + Fmt.amount(b.total()) + " " + pair.base());
            if (t != null) lore.add("<gray>≈ <white>" + Fmt.usdt(b.total() * t.price()) + " USDT");
        }
        lore.add("");
        lore.add("<yellow>Нажми, чтобы торговать");
        ItemStack it = item(pair.icon(), "<gold><b>" + pair.base() + "</b> <gray>" + Msg.esc(pair.name()), lore);
        if (!b.isEmpty()) {
            ItemMeta meta = it.getItemMeta();
            meta.setEnchantmentGlintOverride(true);
            it.setItemMeta(meta);
        }
        return it;
    }

    private ItemStack head(Account a, String name, List<String> lore) {
        ItemStack it = item(Material.PLAYER_HEAD, name, lore);
        SkullMeta meta = (SkullMeta) it.getItemMeta();
        meta.setPlayerProfile(Bukkit.createProfile(a.id(), a.name()));
        it.setItemMeta(meta);
        return it;
    }

    static ItemStack item(Material m, String name, List<String> lore) {
        ItemStack it = new ItemStack(m);
        ItemMeta meta = it.getItemMeta();
        meta.displayName(Msg.item(name));
        List<Component> l = new ArrayList<>();
        for (String s : lore) l.add(Msg.item(s));
        meta.lore(l);
        meta.addItemFlags(ItemFlag.values());
        it.setItemMeta(meta);
        return it;
    }

    private static ItemStack filler(Material m) {
        ItemStack it = new ItemStack(m);
        ItemMeta meta = it.getItemMeta();
        meta.setHideTooltip(true);
        it.setItemMeta(meta);
        return it;
    }

    private void fill(MenuHolder h, Material m) {
        Inventory inv = h.getInventory();
        for (int s = 0; s < inv.getSize(); s++) if (inv.getItem(s) == null) inv.setItem(s, filler(m));
    }

    private static void set(MenuHolder h, int slot, ItemStack it, Runnable action) {
        h.getInventory().setItem(slot, it);
        if (action != null) h.actions.put(slot, action);
    }

    // ───────── действия ─────────

    @FunctionalInterface
    interface Action {
        String run() throws TradeException;
    }

    private void act(Player p, MenuHolder h, Action action) {
        try {
            String ok = action.run();
            Msg.send(p, Msg.ok(ok));
            p.playSound(p.getLocation(), Sound.BLOCK_NOTE_BLOCK_PLING, 0.8f, 1.6f);
        } catch (TradeException e) {
            Msg.send(p, Msg.err(e.getMessage()));
            p.playSound(p.getLocation(), Sound.BLOCK_NOTE_BLOCK_BASS, 0.8f, 0.6f);
        }
        render(p, h);
    }
}

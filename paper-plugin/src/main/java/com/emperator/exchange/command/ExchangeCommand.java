package com.emperator.exchange.command;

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
import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Player;
import org.jetbrains.annotations.NotNull;

import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public final class ExchangeCommand implements TabExecutor {
    private static final List<String> SUBS = List.of(
            "help", "price", "buy", "sell", "limit", "orders", "cancel", "wallet", "send", "top", "history");
    private static final List<String> ADMIN_SUBS = List.of("give", "take", "reset", "reload");

    private final ExchangePlugin plugin;

    public ExchangeCommand(ExchangePlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(@NotNull CommandSender s, @NotNull Command cmd, @NotNull String label, String @NotNull [] args) {
        String sub = args.length == 0 ? "" : args[0].toLowerCase(Locale.ROOT);
        try {
            switch (sub) {
                case "" -> {
                    if (s instanceof Player p) plugin.menus().openMain(p);
                    else help(s, label);
                }
                case "help", "?" -> help(s, label);
                case "price", "p" -> price(s, args);
                case "buy", "b" -> buy(player(s), args, label);
                case "sell", "s" -> sell(player(s), args, label);
                case "limit", "l" -> limit(player(s), args, label);
                case "orders", "o" -> orders(player(s));
                case "cancel", "c" -> cancel(player(s), args, label);
                case "wallet", "w", "bal", "balance" -> wallet(player(s), args);
                case "send", "pay" -> send(player(s), args, label);
                case "top" -> top(s);
                case "history", "h" -> {
                    if (args.length > 1 && args[1].equalsIgnoreCase("chat")) history(player(s));
                    else plugin.menus().openHistory(player(s));
                }
                case "give", "take", "reset", "reload" -> admin(s, sub, args, label);
                default -> {
                    Pair pair = plugin.market().pair(sub);
                    if (pair != null && s instanceof Player p) plugin.menus().openCoin(p, pair.base());
                    else Msg.send(s, Msg.err("Нет такой команды. Список: /" + label + " help"));
                }
            }
        } catch (TradeException e) {
            Msg.send(s, Msg.err(e.getMessage()));
        }
        return true;
    }

    // ───────── подкоманды ─────────

    private void help(CommandSender s, String l) {
        Msg.raw(s, "<gold><b>Биржа</b> <gray>— виртуальные USDT, живые цены Binance");
        line(s, "/" + l, "открыть меню");
        line(s, "/" + l + " price [монета]", "цены");
        line(s, "/" + l + " buy <монета> <сумма USDT>", "купить по рынку");
        line(s, "/" + l + " sell <монета> <кол-во|all|50%>", "продать по рынку");
        line(s, "/" + l + " limit <buy|sell> <монета> <кол-во> <цена>", "лимитный ордер");
        line(s, "/" + l + " orders", "открытые ордера");
        line(s, "/" + l + " cancel <номер|all>", "отменить ордер");
        line(s, "/" + l + " wallet [ник]", "кошелёк");
        line(s, "/" + l + " send <ник> <монета> <кол-во>", "перевод игроку");
        line(s, "/" + l + " top", "рейтинг");
        line(s, "/" + l + " history [chat]", "история сделок");
        if (s.hasPermission("exchange.admin")) {
            line(s, "/" + l + " give|take <ник> <монета> <кол-во>", "начислить или списать");
            line(s, "/" + l + " reset <ник>", "обнулить счёт");
            line(s, "/" + l + " reload", "перечитать конфиг");
        }
        Msg.raw(s, "<dark_gray>Комиссия " + Fmt.amount(plugin.trade().fee() * 100) + "%, минимальная сделка "
                + Fmt.usdt(plugin.trade().minTotal()) + " USDT. Суммы можно писать как 1.5k");
    }

    private void line(CommandSender s, String cmd, String what) {
        Msg.raw(s, "<click:suggest_command:'" + cmd.replaceAll(" [<\\[].*", " ").replace("'", "") + "'><yellow>" + Msg.esc(cmd)
                + "</click> <gray>— " + what);
    }

    private void price(CommandSender s, String[] args) throws TradeException {
        if (args.length > 1) {
            Pair p = pair(args[1]);
            Ticker t = plugin.market().ticker(p.base());
            if (t == null) throw new TradeException("Цены на " + p.base() + " пока нет");
            Msg.send(s, "<gold>" + p.base() + "</gold> <gray>" + Msg.esc(p.name()) + "</gray>  <white>"
                    + Fmt.price(t.price()) + " USDT</white>  " + Msg.change(t.change24h()));
            return;
        }
        Msg.send(s, "<gray>Цены (" + plugin.market().lastSource() + "):");
        List<String> row = new ArrayList<>();
        for (Pair p : plugin.market().pairs()) {
            Ticker t = plugin.market().ticker(p.base());
            if (t == null) continue;
            String color = t.change24h() >= 0 ? "green" : "red";
            row.add("<hover:show_text:'" + Msg.esc(p.name()) + " " + Fmt.percent(t.change24h()) + "'><click:run_command:'/ex " + p.base().toLowerCase(Locale.ROOT)
                    + "'><gold>" + p.base() + "</gold> <" + color + ">" + Fmt.price(t.price()) + "</" + color + "></click></hover>");
            if (row.size() == 3) {
                Msg.raw(s, " " + String.join("<dark_gray>  ·  </dark_gray>", row));
                row.clear();
            }
        }
        if (!row.isEmpty()) Msg.raw(s, " " + String.join("<dark_gray>  ·  </dark_gray>", row));
    }

    private void buy(Player p, String[] a, String l) throws TradeException {
        if (a.length < 3) throw new TradeException("Пример: /" + l + " buy btc 100 — купить BTC на 100 USDT");
        Pair pair = pair(a[1]);
        Account acc = plugin.account(p);
        double spend = amountOf(a[2], acc.peek("USDT").amount);
        double got = plugin.trade().marketBuy(acc, pair, spend);
        Msg.send(p, Msg.ok("Куплено <white>" + Fmt.amount(got) + " " + pair.base() + "</white> по <white>"
                + Fmt.price(plugin.market().price(pair.base())) + "</white>"));
        plugin.menus().refreshOpen();
    }

    private void sell(Player p, String[] a, String l) throws TradeException {
        if (a.length < 3) throw new TradeException("Пример: /" + l + " sell btc 0.01, /" + l + " sell btc all или 50%");
        Pair pair = pair(a[1]);
        Account acc = plugin.account(p);
        double qty = amountOf(a[2], acc.peek(pair.base()).amount);
        double got = plugin.trade().marketSell(acc, pair, qty);
        Msg.send(p, Msg.ok("Продано <white>" + Fmt.amount(qty) + " " + pair.base() + "</white>, получено <white>"
                + Fmt.usdt(got) + " USDT</white>"));
        plugin.menus().refreshOpen();
    }

    private void limit(Player p, String[] a, String l) throws TradeException {
        if (a.length < 5) throw new TradeException("Пример: /" + l + " limit buy btc 0.01 60000");
        Side side = switch (a[1].toLowerCase(Locale.ROOT)) {
            case "buy", "b" -> Side.BUY;
            case "sell", "s" -> Side.SELL;
            default -> throw new TradeException("Сторона — buy или sell");
        };
        Pair pair = pair(a[2]);
        Account acc = plugin.account(p);
        double qty = side == Side.SELL ? amountOf(a[3], acc.peek(pair.base()).amount) : num(a[3]);
        double price = num(a[4]);
        Order o = plugin.trade().placeLimit(acc, pair, side, qty, price);
        if (o == null) {
            Msg.send(p, Msg.ok("Цена уже лучше рынка — ордер исполнен сразу по рыночной цене"));
        } else {
            Msg.send(p, Msg.ok("Ордер <white>#" + o.id() + "</white> выставлен: " + side.title + " <white>"
                    + Fmt.amount(o.qty()) + " " + pair.base() + "</white> по <white>" + Fmt.price(o.price())
                    + "</white>. Средства заморожены до исполнения или отмены"));
        }
        plugin.menus().refreshOpen();
    }

    private void orders(Player p) {
        Account acc = plugin.account(p);
        if (acc.orders().isEmpty()) {
            Msg.send(p, "<gray>Открытых ордеров нет");
            return;
        }
        Msg.send(p, "<gray>Открытые ордера:");
        for (Order o : acc.orders()) {
            Msg.raw(p, " <white>#" + o.id() + "</white> " + (o.side() == Side.BUY ? "<green>покупка" : "<red>продажа")
                    + " <white>" + Fmt.amount(o.qty()) + " " + o.base() + "</white> <gray>по</gray> <white>" + Fmt.price(o.price())
                    + "</white> <gray>(сейчас " + Fmt.price(plugin.market().price(o.base())) + ")</gray> "
                    + "<click:run_command:'/ex cancel " + o.id() + "'><red>[отменить]</red></click>");
        }
    }

    private void cancel(Player p, String[] a, String l) throws TradeException {
        if (a.length < 2) throw new TradeException("Пример: /" + l + " cancel 3 или /" + l + " cancel all");
        Account acc = plugin.account(p);
        if (a[1].equalsIgnoreCase("all")) {
            int n = plugin.trade().cancelAll(acc);
            Msg.send(p, Msg.ok("Отменено ордеров: " + n));
        } else {
            int id;
            try {
                id = Integer.parseInt(a[1].replace("#", ""));
            } catch (NumberFormatException e) {
                throw new TradeException("Номер ордера — число, смотри /" + l + " orders");
            }
            plugin.trade().cancel(acc, id);
            Msg.send(p, Msg.ok("Ордер #" + id + " отменён, средства разморожены"));
        }
        plugin.menus().refreshOpen();
    }

    private void wallet(Player p, String[] a) throws TradeException {
        Account acc = plugin.account(p);
        if (a.length > 1) {
            acc = plugin.store().findByName(a[1]);
            if (acc == null) throw new TradeException("Игрок " + a[1] + " ещё не торговал");
        }
        if (a.length > 1) {
            Msg.send(p, "<gray>Портфель <white>" + Msg.esc(acc.name()) + "</white>: <white>"
                    + Fmt.usdt(plugin.trade().portfolio(acc)) + " USDT");
            for (Map.Entry<String, Balance> e : acc.balances().entrySet()) {
                if (e.getValue().isEmpty()) continue;
                Msg.raw(p, " <gold>" + e.getKey() + "</gold> <white>" + Fmt.amount(e.getValue().total()) + "</white> <gray>≈ "
                        + Fmt.usdt(e.getValue().total() * plugin.market().price(e.getKey())) + " USDT");
            }
            return;
        }
        plugin.menus().openWallet(p);
    }

    private void send(Player p, String[] a, String l) throws TradeException {
        if (a.length < 4) throw new TradeException("Пример: /" + l + " send Steve usdt 100");
        Account from = plugin.account(p);
        Account to = plugin.store().findByName(a[1]);
        if (to == null) {
            Player online = Bukkit.getPlayerExact(a[1]);
            if (online == null) throw new TradeException("Игрок " + a[1] + " ещё ни разу не заходил на биржу");
            to = plugin.account(online);
        }
        String asset = a[2].toUpperCase(Locale.ROOT);
        if (!"USDT".equals(asset)) asset = pair(asset).base();
        double qty = amountOf(a[3], from.peek(asset).amount);
        plugin.trade().transfer(from, to, asset, qty);
        Msg.send(p, Msg.ok("Отправлено <white>" + Fmt.amount(qty) + " " + asset + "</white> игроку <white>"
                + Msg.esc(to.name()) + "</white>"));
        plugin.menus().refreshOpen();
    }

    private void top(CommandSender s) {
        if (s instanceof Player p) {
            plugin.menus().openTop(p);
            return;
        }
        List<Account> all = new ArrayList<>(plugin.store().all());
        Map<UUID, Double> v = new HashMap<>();
        for (Account x : all) v.put(x.id(), plugin.trade().portfolio(x));
        all.sort(Comparator.comparingDouble(x -> -v.get(x.id())));
        Msg.send(s, "<gray>Рейтинг трейдеров:");
        for (int i = 0; i < Math.min(10, all.size()); i++) {
            Account x = all.get(i);
            Msg.raw(s, " <gold>" + (i + 1) + ".</gold> <white>" + Msg.esc(x.name()) + "</white> <gray>" + Fmt.usdt(v.get(x.id())) + " USDT");
        }
    }

    private void history(Player p) {
        Account acc = plugin.account(p);
        if (acc.history().isEmpty()) {
            Msg.send(p, "<gray>Сделок пока не было");
            return;
        }
        Msg.send(p, "<gray>Последние сделки:");
        int n = 0;
        for (TradeRecord r : acc.history()) {
            if (n++ >= 10) break;
            String what = switch (r.type()) {
                case "SEND" -> "<gold>перевод → " + Msg.esc(String.valueOf(r.peer())) + "</gold> " + Fmt.amount(r.qty()) + " " + r.asset();
                case "RECEIVE" -> "<aqua>перевод от " + Msg.esc(String.valueOf(r.peer())) + "</aqua> " + Fmt.amount(r.qty()) + " " + r.asset();
                case "ADMIN" -> "<light_purple>начисление</light_purple> " + Fmt.amount(r.qty()) + " " + r.asset();
                default -> (r.side() == Side.BUY ? "<green>покупка</green> " : "<red>продажа</red> ") + Fmt.amount(r.qty()) + " "
                        + r.asset() + " <gray>по</gray> " + Fmt.price(r.price());
            };
            Msg.raw(p, " <dark_gray>" + Fmt.time(r.time()) + "</dark_gray> <white>" + what);
        }
    }

    private void admin(CommandSender s, String sub, String[] a, String l) throws TradeException {
        if (!s.hasPermission("exchange.admin")) throw new TradeException("Нет прав");
        if (sub.equals("reload")) {
            plugin.reloadAll();
            Msg.send(s, Msg.ok("Конфиг перечитан"));
            return;
        }
        if (a.length < 2) throw new TradeException("Укажи ник");
        Account acc = plugin.store().findByName(a[1]);
        if (acc == null) {
            Player online = Bukkit.getPlayerExact(a[1]);
            if (online == null) throw new TradeException("Игрок " + a[1] + " ещё не заходил на биржу");
            acc = plugin.account(online);
        }
        if (sub.equals("reset")) {
            plugin.trade().cancelAll(acc);
            plugin.store().reset(acc, plugin.getConfig().getDouble("start-balance", 10000));
            Msg.send(s, Msg.ok("Счёт " + Msg.esc(acc.name()) + " обнулён до стартового баланса"));
            return;
        }
        if (a.length < 4) throw new TradeException("Пример: /" + l + " " + sub + " Steve usdt 1000");
        String asset = a[2].toUpperCase(Locale.ROOT);
        if (!"USDT".equals(asset)) asset = pair(asset).base();
        double qty = num(a[3]);
        if (!(qty > 0)) throw new TradeException("Количество должно быть больше нуля");
        Balance b = acc.balance(asset);
        if (sub.equals("give")) {
            b.amount += qty;
            acc.record(new TradeRecord(System.currentTimeMillis(), "ADMIN", Side.BUY, asset, qty,
                    plugin.market().price(asset), 0, s.getName()), plugin.getConfig().getInt("history-size", 50));
        } else {
            b.amount = Math.max(0, b.amount - qty);
            acc.cleanupEmpty();
        }
        plugin.store().markDirty(acc);
        Msg.send(s, Msg.ok((sub.equals("give") ? "Начислено " : "Списано ") + Fmt.amount(qty) + " " + asset + " — " + Msg.esc(acc.name())));
        plugin.menus().refreshOpen();
    }

    // ───────── разбор аргументов ─────────

    private Player player(CommandSender s) throws TradeException {
        if (s instanceof Player p) return p;
        throw new TradeException("Команда только для игроков");
    }

    private Pair pair(String in) throws TradeException {
        Pair p = plugin.market().pair(in);
        if (p == null) throw new TradeException("Нет такой монеты: " + in + ". Список: /ex price");
        return p;
    }

    private static double num(String s) throws TradeException {
        double v = Fmt.parse(s);
        if (Double.isNaN(v) || v <= 0) throw new TradeException("Не понял число: " + s);
        return v;
    }

    /** Число, «all» или процент от доступного. */
    private static double amountOf(String s, double available) throws TradeException {
        String t = s.toLowerCase(Locale.ROOT);
        if (t.equals("all") || t.equals("max") || t.equals("все") || t.equals("всё")) return available;
        if (t.endsWith("%")) {
            double pct = num(t.substring(0, t.length() - 1));
            if (pct > 100) throw new TradeException("Больше 100% нельзя");
            return pct >= 100 ? available : Fmt.floor8(available * pct / 100);
        }
        return num(s);
    }

    // ───────── автодополнение ─────────

    @Override
    public List<String> onTabComplete(@NotNull CommandSender s, @NotNull Command cmd, @NotNull String label, String @NotNull [] a) {
        List<String> coins = plugin.market().pairs().stream().map(p -> p.base().toLowerCase(Locale.ROOT)).toList();
        List<String> out = switch (a.length) {
            case 1 -> s.hasPermission("exchange.admin")
                    ? Stream.concat(SUBS.stream(), ADMIN_SUBS.stream()).toList() : SUBS;
            case 2 -> switch (a[0].toLowerCase(Locale.ROOT)) {
                case "price", "buy", "sell" -> coins;
                case "limit" -> List.of("buy", "sell");
                case "cancel" -> s instanceof Player p
                        ? Stream.concat(Stream.of("all"), plugin.account(p).orders().stream().map(o -> String.valueOf(o.id()))).toList()
                        : List.of();
                case "send", "wallet", "give", "take", "reset" -> plugin.store().all().stream().map(Account::name).toList();
                case "history" -> List.of("chat");
                default -> List.of();
            };
            case 3 -> switch (a[0].toLowerCase(Locale.ROOT)) {
                case "limit" -> coins;
                case "buy" -> List.of("10", "100", "1000", "all");
                case "sell" -> List.of("all", "50%", "25%");
                case "send", "give", "take" -> Stream.concat(Stream.of("usdt"), coins.stream()).toList();
                default -> List.of();
            };
            case 4 -> a[0].equalsIgnoreCase("send") ? List.of("all", "50%") : List.of();
            case 5 -> {
                if (!a[0].equalsIgnoreCase("limit")) yield List.of();
                Pair p = plugin.market().pair(a[2]);
                double price = p == null ? 0 : plugin.market().price(p.base());
                yield price > 0 ? List.of(String.valueOf(Fmt.r8(price))) : List.of();
            }
            default -> List.of();
        };
        String last = a.length == 0 ? "" : a[a.length - 1].toLowerCase(Locale.ROOT);
        return out.stream().filter(x -> x.toLowerCase(Locale.ROOT).startsWith(last)).collect(Collectors.toList());
    }
}

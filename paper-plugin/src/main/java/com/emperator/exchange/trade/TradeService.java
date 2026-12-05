package com.emperator.exchange.trade;

import com.emperator.exchange.data.*;
import com.emperator.exchange.market.Market;
import com.emperator.exchange.market.Pair;
import com.emperator.exchange.util.Fmt;
import com.emperator.exchange.util.Msg;
import org.bukkit.Bukkit;
import org.bukkit.Sound;
import org.bukkit.configuration.file.FileConfiguration;
import org.bukkit.entity.Player;

import java.util.ArrayList;
import java.util.List;

/**
 * Торговый движок — те же правила, что у веб-версии:
 * комиссия при покупке берётся в монете, при продаже — в USDT; лимитка замораживает средства;
 * лимитка на покупку выше рынка (или на продажу ниже) исполняется сразу по рынку.
 * Все методы вызываются из основного потока сервера.
 */
public final class TradeService {
    private static final double EPS = 1e-9;

    private final Market market;
    private final AccountStore store;
    private double fee;
    private double minTotal;
    private int historySize;

    public TradeService(Market market, AccountStore store, FileConfiguration cfg) {
        this.market = market;
        this.store = store;
        reload(cfg);
    }

    public void reload(FileConfiguration cfg) {
        fee = Math.max(0, cfg.getDouble("fee", 0.001));
        minTotal = Math.max(0, cfg.getDouble("min-total", 1));
        historySize = Math.max(5, cfg.getInt("history-size", 50));
    }

    public double fee() {
        return fee;
    }

    public double minTotal() {
        return minTotal;
    }

    private double livePrice(Pair p) throws TradeException {
        double price = market.price(p.base());
        if (price <= 0) throw new TradeException("Цены на " + p.base() + " пока нет, подожди пару секунд");
        return price;
    }

    // ───────── рыночные ордера ─────────

    /** Купить монету на spend USDT. Возвращает полученное количество (уже за вычетом комиссии). */
    public double marketBuy(Account a, Pair p, double spend) throws TradeException {
        double price = livePrice(p);
        if (!(spend > 0)) throw new TradeException("Введи сумму в USDT");
        if (spend < minTotal) throw new TradeException("Минимальная сумма сделки — " + Fmt.usdt(minTotal) + " USDT");
        Balance usdt = a.balance("USDT");
        if (usdt.amount + EPS < spend) throw new TradeException("Не хватает USDT: есть " + Fmt.usdt(usdt.amount));
        double qty = Fmt.floor8(Math.min(spend, usdt.amount) / price);
        if (qty <= 0) throw new TradeException("Слишком маленькая сумма");
        double cost = Fmt.r8(qty * price);
        usdt.amount = clamp(usdt.amount - cost);
        double received = creditBuy(a.balance(p.base()), qty, price);
        finish(a, new TradeRecord(now(), "MARKET", Side.BUY, p.base(), qty, price, qty * fee, null));
        return received;
    }

    /** Продать qty монет. Возвращает полученные USDT за вычетом комиссии. */
    public double marketSell(Account a, Pair p, double qty) throws TradeException {
        double price = livePrice(p);
        if (!(qty > 0)) throw new TradeException("Введи количество");
        Balance base = a.balance(p.base());
        if (base.amount + EPS < qty) throw new TradeException("Не хватает " + p.base() + ": есть " + Fmt.amount(base.amount));
        qty = Math.min(qty, base.amount);
        if (qty * price < minTotal) throw new TradeException("Минимальная сумма сделки — " + Fmt.usdt(minTotal) + " USDT");
        base.amount = clamp(base.amount - qty);
        double received = creditSell(a.balance("USDT"), qty, price);
        finish(a, new TradeRecord(now(), "MARKET", Side.SELL, p.base(), qty, price, qty * price * fee, null));
        return received;
    }

    // ───────── лимитные ордера ─────────

    /** Выставить лимитку. Если цена уже лучше рынка — исполняется сразу по рынку, тогда вернётся null. */
    public Order placeLimit(Account a, Pair p, Side side, double qty, double price) throws TradeException {
        double market = livePrice(p);
        if (!(qty > 0) || !(price > 0)) throw new TradeException("Введи количество и цену");
        qty = Fmt.floor8(qty);
        if (qty * price < minTotal) throw new TradeException("Минимальная сумма сделки — " + Fmt.usdt(minTotal) + " USDT");

        if (side == Side.BUY) {
            if (price >= market) {
                marketBuy(a, p, qty * market);
                return null;
            }
            Balance usdt = a.balance("USDT");
            double cost = Fmt.r8(qty * price);
            if (usdt.amount + EPS < cost) throw new TradeException("Не хватает USDT: нужно " + Fmt.usdt(cost));
            usdt.amount = clamp(usdt.amount - cost);
            usdt.locked += cost;
        } else {
            if (price <= market) {
                marketSell(a, p, qty);
                return null;
            }
            Balance base = a.balance(p.base());
            if (base.amount + EPS < qty) throw new TradeException("Не хватает " + p.base() + ": есть " + Fmt.amount(base.amount));
            base.amount = clamp(base.amount - qty);
            base.locked += qty;
        }
        Order o = new Order(a.nextOrderId(), side, p.base(), qty, price, now());
        a.addOrder(o);
        store.markDirty(a);
        return o;
    }

    public Order cancel(Account a, int id) throws TradeException {
        Order o = a.orders().stream().filter(x -> x.id() == id).findFirst()
                .orElseThrow(() -> new TradeException("Нет открытого ордера #" + id));
        unlock(a, o);
        a.removeOrder(o);
        store.markDirty(a);
        return o;
    }

    public int cancelAll(Account a) {
        List<Order> list = new ArrayList<>(a.orders());
        for (Order o : list) {
            unlock(a, o);
            a.removeOrder(o);
        }
        if (!list.isEmpty()) store.markDirty(a);
        return list.size();
    }

    private void unlock(Account a, Order o) {
        if (o.side() == Side.BUY) {
            Balance usdt = a.balance("USDT");
            double cost = Fmt.r8(o.total());
            usdt.locked = clamp(usdt.locked - cost);
            usdt.amount += cost;
        } else {
            Balance base = a.balance(o.base());
            base.locked = clamp(base.locked - o.qty());
            base.amount += o.qty();
        }
    }

    /** Проверяет все лимитки по текущим ценам. Вызывается после каждого обновления цен. */
    public void matchOrders() {
        for (Account a : store.all()) {
            if (a.orders().isEmpty()) continue;
            for (Order o : new ArrayList<>(a.orders())) {
                double price = market.price(o.base());
                if (price <= 0) continue;
                boolean hit = o.side() == Side.BUY ? price <= o.price() : price >= o.price();
                if (hit) fill(a, o);
            }
        }
    }

    private void fill(Account a, Order o) {
        a.removeOrder(o);
        String text;
        if (o.side() == Side.BUY) {
            Balance usdt = a.balance("USDT");
            usdt.locked = clamp(usdt.locked - Fmt.r8(o.total()));
            double got = creditBuy(a.balance(o.base()), o.qty(), o.price());
            finish(a, new TradeRecord(now(), "LIMIT", Side.BUY, o.base(), o.qty(), o.price(), o.qty() * fee, null));
            text = "Лимитка #" + o.id() + " исполнена: куплено <white>" + Fmt.amount(got) + " " + o.base()
                    + "</white> по <white>" + Fmt.price(o.price()) + "</white>";
        } else {
            Balance base = a.balance(o.base());
            base.locked = clamp(base.locked - o.qty());
            double got = creditSell(a.balance("USDT"), o.qty(), o.price());
            finish(a, new TradeRecord(now(), "LIMIT", Side.SELL, o.base(), o.qty(), o.price(), o.total() * fee, null));
            text = "Лимитка #" + o.id() + " исполнена: продано <white>" + Fmt.amount(o.qty()) + " " + o.base()
                    + "</white>, получено <white>" + Fmt.usdt(got) + " USDT</white>";
        }
        notify(a, text);
    }

    // ───────── переводы ─────────

    public void transfer(Account from, Account to, String asset, double qty) throws TradeException {
        if (from == to) throw new TradeException("Самому себе отправить нельзя");
        if (!(qty > 0)) throw new TradeException("Введи количество");
        if (!"USDT".equals(asset) && market.pair(asset) == null) throw new TradeException("Неизвестная монета " + asset);
        double price = market.price(asset);
        if (price <= 0) throw new TradeException("Цены на " + asset + " пока нет");
        if (qty * price < minTotal) throw new TradeException("Минимальный перевод — эквивалент " + Fmt.usdt(minTotal) + " USDT");
        Balance src = from.balance(asset);
        if (src.amount + EPS < qty) throw new TradeException("Не хватает " + asset + ": есть " + Fmt.amount(src.amount));
        qty = Fmt.floor8(Math.min(qty, src.amount));

        src.amount = clamp(src.amount - qty);
        Balance dst = to.balance(asset);
        if (!"USDT".equals(asset)) {
            // У получателя средняя цена входа считается по курсу перевода
            double before = dst.total();
            dst.avgPrice = (before * dst.avgPrice + qty * price) / (before + qty);
        }
        dst.amount += qty;

        from.record(new TradeRecord(now(), "SEND", Side.SELL, asset, qty, price, 0, to.name()), historySize);
        to.record(new TradeRecord(now(), "RECEIVE", Side.BUY, asset, qty, price, 0, from.name()), historySize);
        from.cleanupEmpty();
        store.markDirty(from);
        store.markDirty(to);
        notify(to, "<white>" + Msg.esc(from.name()) + "</white> перевёл тебе <white>" + Fmt.amount(qty) + " " + asset + "</white>");
    }

    // ───────── портфель ─────────

    /** Стоимость всего портфеля в USDT, включая замороженное. */
    public double portfolio(Account a) {
        double sum = 0;
        for (var e : a.balances().entrySet()) sum += e.getValue().total() * market.price(e.getKey());
        return sum;
    }

    // ───────── внутреннее ─────────

    private double creditBuy(Balance base, double qty, double price) {
        double received = qty - qty * fee;
        double before = base.total();
        base.avgPrice = (before * base.avgPrice + qty * price) / (before + received);
        base.amount += received;
        return received;
    }

    private double creditSell(Balance usdt, double qty, double price) {
        double proceeds = qty * price;
        double received = proceeds - proceeds * fee;
        usdt.amount += received;
        return received;
    }

    private void finish(Account a, TradeRecord r) {
        a.record(r, historySize);
        a.cleanupEmpty();
        store.markDirty(a);
    }

    private void notify(Account a, String text) {
        Player p = Bukkit.getPlayer(a.id());
        if (p != null) {
            Msg.send(p, Msg.ok(text));
            p.playSound(p.getLocation(), Sound.ENTITY_EXPERIENCE_ORB_PICKUP, 0.7f, 1.4f);
        } else {
            a.inbox().add(text);
            while (a.inbox().size() > 30) a.inbox().removeFirst();
            store.markDirty(a);
        }
    }

    private static double clamp(double v) {
        double x = Fmt.r8(v);
        return x < 0 ? 0 : x;
    }

    private static long now() {
        return System.currentTimeMillis();
    }
}

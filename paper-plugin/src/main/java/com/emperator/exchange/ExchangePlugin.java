package com.emperator.exchange;

import com.emperator.exchange.command.ExchangeCommand;
import com.emperator.exchange.data.Account;
import com.emperator.exchange.data.AccountStore;
import com.emperator.exchange.gui.MenuHolder;
import com.emperator.exchange.gui.MenuListener;
import com.emperator.exchange.gui.Menus;
import com.emperator.exchange.market.Market;
import com.emperator.exchange.trade.TradeService;
import com.emperator.exchange.util.Msg;
import org.bukkit.Bukkit;
import org.bukkit.command.PluginCommand;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitTask;

import java.util.ArrayList;
import java.util.List;

public final class ExchangePlugin extends JavaPlugin implements Listener {
    private Market market;
    private AccountStore store;
    private TradeService trade;
    private Menus menus;
    private BukkitTask priceTask;
    private BukkitTask saveTask;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        market = new Market(this);
        store = new AccountStore(this);
        store.loadAll();
        trade = new TradeService(market, store, getConfig());
        menus = new Menus(this);

        PluginCommand cmd = getCommand("exchange");
        if (cmd != null) {
            ExchangeCommand ex = new ExchangeCommand(this);
            cmd.setExecutor(ex);
            cmd.setTabCompleter(ex);
        }
        Bukkit.getPluginManager().registerEvents(this, this);
        Bukkit.getPluginManager().registerEvents(new MenuListener(), this);

        for (Player p : Bukkit.getOnlinePlayers()) account(p);
        startPriceTask();
        saveTask = Bukkit.getScheduler().runTaskTimer(this, () -> store.flush(true), 20L * 30, 20L * 30);
        getLogger().info("Биржа запущена, пар: " + market.pairs().size());
    }

    @Override
    public void onDisable() {
        if (priceTask != null) priceTask.cancel();
        if (saveTask != null) saveTask.cancel();
        for (Player p : Bukkit.getOnlinePlayers()) {
            if (p.getOpenInventory().getTopInventory().getHolder(false) instanceof MenuHolder) p.closeInventory();
        }
        if (store != null) store.flush(false);
    }

    /** Цены тянутся в асинхронном потоке, лимитки и меню обновляются в основном. */
    private void startPriceTask() {
        if (priceTask != null) priceTask.cancel();
        long period = 20L * Math.max(5, getConfig().getInt("price-refresh-seconds", 10));
        priceTask = Bukkit.getScheduler().runTaskTimerAsynchronously(this, () -> {
            if (!market.refresh()) return;
            Bukkit.getScheduler().runTask(this, () -> {
                trade.matchOrders();
                menus.refreshOpen();
            });
        }, 0L, period);
    }

    public void reloadAll() {
        reloadConfig();
        market.reload();
        trade.reload(getConfig());
        startPriceTask();
    }

    @EventHandler
    public void onJoin(PlayerJoinEvent e) {
        Player p = e.getPlayer();
        Account a = account(p);
        if (a.inbox().isEmpty()) return;
        List<String> news = new ArrayList<>(a.inbox());
        a.inbox().clear();
        store.markDirty(a);
        Bukkit.getScheduler().runTaskLater(this, () -> {
            if (!p.isOnline()) return;
            Msg.send(p, "<gray>Пока тебя не было:");
            for (String s : news) Msg.raw(p, " <green>• " + s);
        }, 40L);
    }

    public Account account(Player p) {
        return store.getOrCreate(p.getUniqueId(), p.getName(), getConfig().getDouble("start-balance", 10000));
    }

    public Market market() {
        return market;
    }

    public AccountStore store() {
        return store;
    }

    public TradeService trade() {
        return trade;
    }

    public Menus menus() {
        return menus;
    }
}

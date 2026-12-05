package com.emperator.exchange.gui;

import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.InventoryHolder;
import org.jetbrains.annotations.NotNull;

import java.util.HashMap;
import java.util.Map;

/** Метка «это меню биржи» + что делать при клике по слоту. */
public final class MenuHolder implements InventoryHolder {
    public enum Kind { MAIN, COIN, WALLET, ORDERS, TOP, HISTORY }

    public final Kind kind;
    public final String coin;
    final Map<Integer, Runnable> actions = new HashMap<>();
    private Inventory inventory;

    MenuHolder(Kind kind, String coin) {
        this.kind = kind;
        this.coin = coin;
    }

    void inventory(Inventory inv) {
        this.inventory = inv;
    }

    @Override
    public @NotNull Inventory getInventory() {
        return inventory;
    }
}

package com.emperator.exchange.market;

import org.bukkit.Material;

/** Торговая пара к USDT, например BTC → BTCUSDT. */
public record Pair(String base, String name, Material icon, String coingeckoId) {
    public String symbol() {
        return base + "USDT";
    }
}

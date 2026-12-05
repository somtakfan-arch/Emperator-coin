package com.emperator.exchange.data;

/** Открытый лимитный ордер. Средства под него заморожены в locked. */
public record Order(int id, Side side, String base, double qty, double price, long createdAt) {
    public double total() {
        return qty * price;
    }
}

package com.emperator.exchange.data;

/** Баланс одной монеты: свободно, заморожено под лимитки, средняя цена входа. */
public final class Balance {
    public double amount;
    public double locked;
    public double avgPrice;

    public Balance() {
    }

    public Balance(double amount, double locked, double avgPrice) {
        this.amount = amount;
        this.locked = locked;
        this.avgPrice = avgPrice;
    }

    public double total() {
        return amount + locked;
    }

    public boolean isEmpty() {
        return total() <= 1e-12;
    }
}

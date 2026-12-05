package com.emperator.exchange.data;

public enum Side {
    BUY("покупка"), SELL("продажа");

    public final String title;

    Side(String title) {
        this.title = title;
    }
}

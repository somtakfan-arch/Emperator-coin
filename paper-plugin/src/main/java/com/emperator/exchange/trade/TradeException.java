package com.emperator.exchange.trade;

/** Ошибка, которую можно показать игроку как есть. */
public final class TradeException extends Exception {
    public TradeException(String message) {
        super(message);
    }
}

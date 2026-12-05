package com.emperator.exchange.data;

/**
 * Запись в истории. type: MARKET, LIMIT, SEND, RECEIVE, ADMIN.
 * Для переводов side не важен, peer — ник второго игрока.
 */
public record TradeRecord(long time, String type, Side side, String asset, double qty, double price,
                          double fee, String peer) {
}

package com.emperator.exchange.market;

/** Последняя цена и изменение за 24 часа в процентах. */
public record Ticker(double price, double change24h, long updatedAt) {
}

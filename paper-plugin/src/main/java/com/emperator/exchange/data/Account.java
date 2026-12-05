package com.emperator.exchange.data;

import java.util.*;

/** Счёт игрока. Меняется только из основного потока сервера. */
public final class Account {
    private final UUID id;
    private String name;
    final Map<String, Balance> balances = new TreeMap<>();
    final List<Order> orders = new ArrayList<>();
    final Deque<TradeRecord> history = new ArrayDeque<>();
    final List<String> inbox = new ArrayList<>();
    int nextOrderId = 1;
    long createdAt;

    public Account(UUID id, String name) {
        this.id = id;
        this.name = name;
        this.createdAt = System.currentTimeMillis();
    }

    public UUID id() {
        return id;
    }

    public String name() {
        return name;
    }

    public void name(String name) {
        this.name = name;
    }

    public Balance balance(String asset) {
        return balances.computeIfAbsent(asset, a -> new Balance());
    }

    /** Баланс без создания пустой записи. */
    public Balance peek(String asset) {
        Balance b = balances.get(asset);
        return b == null ? new Balance() : b;
    }

    public Map<String, Balance> balances() {
        return Collections.unmodifiableMap(balances);
    }

    public void cleanupEmpty() {
        balances.entrySet().removeIf(e -> !"USDT".equals(e.getKey()) && e.getValue().isEmpty());
    }

    public List<Order> orders() {
        return Collections.unmodifiableList(orders);
    }

    public void addOrder(Order o) {
        orders.add(o);
    }

    public boolean removeOrder(Order o) {
        return orders.remove(o);
    }

    public int nextOrderId() {
        return nextOrderId++;
    }

    public Deque<TradeRecord> history() {
        return history;
    }

    public void record(TradeRecord r, int limit) {
        history.addFirst(r);
        while (history.size() > limit) history.removeLast();
    }

    public List<String> inbox() {
        return inbox;
    }
}

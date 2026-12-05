package com.emperator.exchange.util;

import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.TextDecoration;
import net.kyori.adventure.text.minimessage.MiniMessage;
import org.bukkit.command.CommandSender;

public final class Msg {
    public static final MiniMessage MM = MiniMessage.miniMessage();
    private static final String PREFIX = "<gradient:#f5c542:#e08a1e><b>Биржа</b></gradient> <dark_gray>›</dark_gray> ";

    private Msg() {
    }

    public static Component mm(String s) {
        return MM.deserialize(s);
    }

    /** Строка для лора/названия предмета: без курсива, который Minecraft ставит по умолчанию. */
    public static Component item(String s) {
        return MM.deserialize(s).decoration(TextDecoration.ITALIC, false);
    }

    public static void send(CommandSender to, String s) {
        to.sendMessage(MM.deserialize(PREFIX + s));
    }

    public static void raw(CommandSender to, String s) {
        to.sendMessage(MM.deserialize(s));
    }

    public static String ok(String s) {
        return "<green>" + s + "</green>";
    }

    public static String err(String s) {
        return "<red>" + s + "</red>";
    }

    public static String change(double pct) {
        return (pct >= 0 ? "<green>▲ " : "<red>▼ ") + Fmt.percent(pct) + (pct >= 0 ? "</green>" : "</red>");
    }

    /** Экранирует пользовательский текст (ники) для MiniMessage. */
    public static String esc(String s) {
        return MM.escapeTags(s);
    }
}

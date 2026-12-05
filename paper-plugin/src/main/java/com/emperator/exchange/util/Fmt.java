package com.emperator.exchange.util;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Форматирование чисел как на сайте: пробел между тысячами, запятая в дробной части. */
public final class Fmt {
    private static final DecimalFormatSymbols SYM = new DecimalFormatSymbols(Locale.ROOT);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("dd.MM HH:mm").withZone(ZoneId.systemDefault());

    static {
        SYM.setGroupingSeparator(' ');
        SYM.setDecimalSeparator(',');
    }

    private Fmt() {
    }

    private static String pattern(double v, int decimals) {
        StringBuilder p = new StringBuilder("#,##0");
        if (decimals > 0) p.append('.').append("0".repeat(decimals));
        return new DecimalFormat(p.toString(), SYM).format(v);
    }

    /** Цена: дорогие монеты — 2 знака, дешёвые — до 4 значащих цифр. */
    public static String price(double v) {
        double a = Math.abs(v);
        if (a >= 1000) return pattern(v, 2);
        if (a >= 1) return pattern(v, 4);
        if (a == 0) return "0";
        int lead = (int) Math.floor(-Math.log10(a));
        return pattern(v, Math.min(10, lead + 4));
    }

    public static String usdt(double v) {
        return pattern(v, 2);
    }

    /** Количество монет: до 8 знаков, без хвостовых нулей. */
    public static String amount(double v) {
        if (v == 0) return "0";
        BigDecimal bd = BigDecimal.valueOf(v).setScale(8, RoundingMode.DOWN).stripTrailingZeros();
        String plain = bd.toPlainString();
        int dot = plain.indexOf('.');
        String intPart = dot < 0 ? plain : plain.substring(0, dot);
        String frac = dot < 0 ? "" : plain.substring(dot + 1);
        String grouped = new DecimalFormat("#,##0", SYM).format(new BigDecimal(intPart));
        if (intPart.startsWith("-") && !grouped.startsWith("-")) grouped = "-" + grouped;
        return frac.isEmpty() ? grouped : grouped + "," + frac;
    }

    public static String percent(double v) {
        return (v >= 0 ? "+" : "") + pattern(v, 2) + "%";
    }

    public static String time(long ms) {
        return TIME.format(Instant.ofEpochMilli(ms));
    }

    /** Читает число из команды: понимает и точку, и запятую, и суффиксы k/m (1.5k = 1500). */
    public static double parse(String s) {
        if (s == null || s.isBlank()) return Double.NaN;
        String t = s.trim().toLowerCase(Locale.ROOT).replace(',', '.').replace("_", "");
        double mul = 1;
        if (t.endsWith("k")) { mul = 1_000; t = t.substring(0, t.length() - 1); }
        else if (t.endsWith("m")) { mul = 1_000_000; t = t.substring(0, t.length() - 1); }
        try {
            double v = Double.parseDouble(t) * mul;
            return Double.isFinite(v) ? v : Double.NaN;
        } catch (NumberFormatException e) {
            return Double.NaN;
        }
    }

    public static double floor8(double x) {
        return Math.floor(x * 1e8 + 1e-6) / 1e8;
    }

    public static double r8(double x) {
        return Math.round(x * 1e8) / 1e8;
    }
}

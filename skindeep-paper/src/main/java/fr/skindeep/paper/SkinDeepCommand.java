package fr.skindeep.paper;

import fr.skindeep.paper.item.Power;
import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.jetbrains.annotations.NotNull;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Игрокам — только справка; силы включаются предметами. Остальное — админам. */
final class SkinDeepCommand implements TabExecutor {
    private final SkinDeepPlugin plugin;

    SkinDeepCommand(SkinDeepPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(@NotNull CommandSender s, @NotNull Command cmd, @NotNull String label, String @NotNull [] a) {
        String sub = a.length == 0 ? "help" : a[0].toLowerCase(Locale.ROOT);
        if (!sub.equals("help") && !s.hasPermission("skindeep.admin")) {
            plugin.say(s, "no-permission");
            return true;
        }
        switch (sub) {
            case "give" -> give(s, a, label);
            case "reload" -> {
                plugin.reload();
                s.sendRichMessage("<green>Skin Deep: конфиг перечитан");
            }
            case "off" -> {
                Player t = a.length > 1 ? Bukkit.getPlayerExact(a[1]) : null;
                if (t == null) s.sendRichMessage("<red>Игрок не в сети");
                else {
                    plugin.powers().end(t);
                    s.sendRichMessage("<green>" + t.getName() + " снова человек");
                }
            }
            default -> help(s, label);
        }
        return true;
    }

    private void give(CommandSender s, String[] a, String l) {
        if (a.length < 3) {
            s.sendRichMessage("<red>Пример: /" + l + " give Steve all  или  /" + l + " give Steve transfer");
            return;
        }
        Player t = Bukkit.getPlayerExact(a[1]);
        if (t == null) {
            s.sendRichMessage("<red>Игрок не в сети");
            return;
        }
        List<Power> list = new ArrayList<>();
        if (a[2].equalsIgnoreCase("all")) list.addAll(List.of(Power.values()));
        else {
            Power p = Power.byId(a[2]);
            if (p == null) {
                s.sendRichMessage("<red>Нет такого предмета. Есть: all, " + String.join(", ", ids()));
                return;
            }
            list.add(p);
        }
        for (Power p : list) {
            ItemStack item = plugin.items().create(p);
            t.getInventory().addItem(item).values().forEach(left -> t.getWorld().dropItem(t.getLocation(), left));
        }
        s.sendRichMessage("<green>Выдано " + t.getName() + ": " + (list.size() == 1 ? list.getFirst().id() : "все " + list.size()));
    }

    private void help(CommandSender s, String l) {
        s.sendRichMessage("<gold><b>Skin Deep</b> <gray>— каждая сила включается своим предметом (ПКМ):");
        s.sendRichMessage("<light_purple>Ядро роя</light_purple> <gray>— рассыпаться на рой или собраться обратно");
        s.sendRichMessage("<aqua>Эхо переноса</aqua> <gray>— прицел, ПКМ — лететь, ЛКМ — отмена");
        s.sendRichMessage("<green>Липкая мембрана</green> <gray>— прицепиться к стене, Shift — отцепиться");
        s.sendRichMessage("<gold>Слепок</gold> <gray>— ПКМ по блоку: стать этим блоком");
        s.sendRichMessage("<aqua>Капля</aqua> <gray>— стать водой, с Shift — лавой");
        s.sendRichMessage("<light_purple>Мимик</light_purple> <gray>— ПКМ по мобу: принять его форму");
        s.sendRichMessage("<yellow>Вёсла роя</yellow> <gray>— у воды стать лодкой");
        s.sendRichMessage("<dark_green>Сито</dark_green> <gray>— просочиться сквозь дверь, панель или забор");
        s.sendRichMessage("<gray>Всё, кроме ядра, работает только в форме роя. Предметы крафтятся из аметиста + ингредиентов.");
        if (s.hasPermission("skindeep.admin")) {
            s.sendRichMessage("<yellow>/" + l + " give <ник> <all|" + String.join("|", ids()) + "></yellow> <gray>— выдать");
            s.sendRichMessage("<yellow>/" + l + " off <ник></yellow> <gray>— вернуть в человека, <yellow>/" + l + " reload</yellow> <gray>— конфиг");
        }
    }

    private static List<String> ids() {
        List<String> out = new ArrayList<>();
        for (Power p : Power.values()) out.add(p.id());
        return out;
    }

    @Override
    public List<String> onTabComplete(@NotNull CommandSender s, @NotNull Command cmd, @NotNull String label, String @NotNull [] a) {
        List<String> out = new ArrayList<>();
        boolean admin = s.hasPermission("skindeep.admin");
        if (a.length == 1) {
            out.add("help");
            if (admin) out.addAll(List.of("give", "off", "reload"));
        } else if (a.length == 2 && admin && (a[0].equalsIgnoreCase("give") || a[0].equalsIgnoreCase("off"))) {
            for (Player p : Bukkit.getOnlinePlayers()) out.add(p.getName());
        } else if (a.length == 3 && admin && a[0].equalsIgnoreCase("give")) {
            out.add("all");
            out.addAll(ids());
        }
        String last = a.length == 0 ? "" : a[a.length - 1].toLowerCase(Locale.ROOT);
        out.removeIf(x -> !x.toLowerCase(Locale.ROOT).startsWith(last));
        return out;
    }
}

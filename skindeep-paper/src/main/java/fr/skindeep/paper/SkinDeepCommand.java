package fr.skindeep.paper;

import fr.skindeep.paper.power.Form;
import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Player;
import org.jetbrains.annotations.NotNull;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

final class SkinDeepCommand implements TabExecutor {
    private final SkinDeepPlugin plugin;

    SkinDeepCommand(SkinDeepPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(@NotNull CommandSender s, @NotNull Command cmd, @NotNull String label, String @NotNull [] a) {
        String sub = a.length == 0 ? "help" : a[0].toLowerCase(Locale.ROOT);
        switch (sub) {
            case "toggle", "swarm" -> {
                if (s instanceof Player p) plugin.powers().toggle(p);
            }
            case "transfer" -> {
                if (s instanceof Player p) plugin.powers().transferKey(p);
            }
            case "climb" -> {
                if (s instanceof Player p) plugin.powers().climbCommand(p);
            }
            case "reload" -> {
                if (!s.hasPermission("skindeep.admin")) {
                    plugin.say(s, "no-permission");
                    return true;
                }
                plugin.reload();
                s.sendRichMessage("<green>Skin Deep: конфиг перечитан");
            }
            case "off" -> {
                if (!s.hasPermission("skindeep.admin")) {
                    plugin.say(s, "no-permission");
                    return true;
                }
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

    private void help(CommandSender s, String l) {
        s.sendRichMessage("<gold><b>Skin Deep</b> <gray>— тело из вокселей твоего скина");
        s.sendRichMessage("<yellow>Shift + F</yellow> <gray>— форма роя / человек");
        s.sendRichMessage("<yellow>F</yellow> <gray>— перенос: целишься, <yellow>F</yellow> или <yellow>ПКМ</yellow> — лететь, <yellow>ЛКМ</yellow> — отмена");
        s.sendRichMessage("<yellow>Прыжок у стены</yellow> <gray>— лазать по стенам и потолку, <yellow>Shift</yellow> — отцепиться");
        s.sendRichMessage("<yellow>Shift + ПКМ</yellow> <gray>с блоком — стать блоком, с ведром — жидкостью, по мобу — мобом");
        s.sendRichMessage("<yellow>Упереться</yellow> <gray>в дверь, панель или забор — просочиться насквозь");
        s.sendRichMessage("<gray>В воде рой сам становится лодкой. Команды: <yellow>/" + l + " toggle|transfer|climb");
        if (s instanceof Player p && plugin.powers().form(p) != null) {
            Form f = plugin.powers().form(p);
            s.sendRichMessage("<dark_gray>Сейчас: " + f.name().toLowerCase(Locale.ROOT));
        }
    }

    @Override
    public List<String> onTabComplete(@NotNull CommandSender s, @NotNull Command cmd, @NotNull String label, String @NotNull [] a) {
        List<String> out = new ArrayList<>();
        if (a.length == 1) {
            out.addAll(List.of("help", "toggle", "transfer", "climb"));
            if (s.hasPermission("skindeep.admin")) out.addAll(List.of("reload", "off"));
        } else if (a.length == 2 && a[0].equalsIgnoreCase("off") && s.hasPermission("skindeep.admin")) {
            for (Player p : Bukkit.getOnlinePlayers()) out.add(p.getName());
        }
        String last = a.length == 0 ? "" : a[a.length - 1].toLowerCase(Locale.ROOT);
        out.removeIf(x -> !x.toLowerCase(Locale.ROOT).startsWith(last));
        return out;
    }
}

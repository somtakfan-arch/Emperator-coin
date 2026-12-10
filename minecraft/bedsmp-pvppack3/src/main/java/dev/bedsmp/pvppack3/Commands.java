package dev.bedsmp.pvppack3;

import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

public final class Commands implements TabExecutor {
    private final PvpPack3 plugin;

    Commands(PvpPack3 plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(CommandSender s, Command cmd, String label, String[] args) {
        switch (cmd.getName().toLowerCase(Locale.ROOT)) {
            case "pvpitem3" -> {
                if (args.length < 1) {
                    s.sendMessage(Items.text("<red>/pvpitem3 <id> [игрок] [кол-во]"));
                    return true;
                }
                PvpItem item = PvpItem.byId(args[0]);
                if (item == null) {
                    s.sendMessage(Items.text("<red>Нет такого предмета: " + args[0]));
                    return true;
                }
                Player target = target(s, args.length > 1 ? args[1] : null);
                if (target == null) return true;
                int amount = item.defaultAmount();
                if (args.length > 2) {
                    try {
                        amount = Math.max(1, Math.min(64, Integer.parseInt(args[2])));
                    } catch (NumberFormatException e) {
                        s.sendMessage(Items.text("<red>Кол-во должно быть числом"));
                        return true;
                    }
                }
                give(target, Items.create(item, amount));
                s.sendMessage(Items.text("<green>Выдано: ").append(Items.text(item.name)).append(Items.text("<green> x" + amount + " → " + target.getName())));
            }
            case "pvpall3" -> {
                Player target = target(s, args.length > 0 ? args[0] : null);
                if (target == null) return true;
                for (PvpItem item : PvpItem.values()) give(target, Items.create(item, item.defaultAmount()));
                s.sendMessage(Items.text("<green>Выдано " + PvpItem.values().length + " предметов → " + target.getName()));
            }
            case "p3debug" -> {
                plugin.setDebug(!plugin.debug());
                s.sendMessage(Items.text("<yellow>Отладка в консоль: " + (plugin.debug() ? "<green>вкл" : "<red>выкл")));
            }
            default -> { return false; }
        }
        return true;
    }

    private Player target(CommandSender s, String name) {
        if (name == null) {
            if (s instanceof Player p) return p;
            s.sendMessage(Items.text("<red>Укажи игрока"));
            return null;
        }
        Player p = Bukkit.getPlayerExact(name);
        if (p == null) s.sendMessage(Items.text("<red>Игрок не в сети: " + name));
        return p;
    }

    private static void give(Player p, ItemStack stack) {
        p.getInventory().addItem(stack).values()
                .forEach(left -> p.getWorld().dropItemNaturally(p.getLocation(), left));
    }

    @Override
    public List<String> onTabComplete(CommandSender s, Command cmd, String label, String[] args) {
        String name = cmd.getName().toLowerCase(Locale.ROOT);
        List<String> out = new ArrayList<>();
        if (name.equals("pvpitem3") && args.length == 1) {
            Arrays.stream(PvpItem.values()).map(i -> i.id).filter(id -> id.startsWith(args[0].toLowerCase(Locale.ROOT))).forEach(out::add);
        } else if ((name.equals("pvpitem3") && args.length == 2) || (name.equals("pvpall3") && args.length == 1)) {
            String pre = args[args.length - 1].toLowerCase(Locale.ROOT);
            Bukkit.getOnlinePlayers().stream().map(Player::getName).filter(n -> n.toLowerCase(Locale.ROOT).startsWith(pre)).forEach(out::add);
        }
        return out;
    }
}

package com.aarav.ryzoneclient;

import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayDeque;
import java.util.Deque;

public final class RyZoneHud {
    private static final DateTimeFormatter CLOCK_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final Deque<Long> LEFT_CLICKS = new ArrayDeque<>();
    private static final Deque<Long> RIGHT_CLICKS = new ArrayDeque<>();
    private static boolean prevAttack = false;
    private static boolean prevUse = false;

    private RyZoneHud() {}

    public static void tickClicks(Minecraft mc) {
        if (mc.player == null || mc.gui.screen() != null) {
            prevAttack = false;
            prevUse = false;
            return;
        }
        long now = System.currentTimeMillis();
        boolean atk = mc.options.keyAttack.isDown();
        boolean use = mc.options.keyUse.isDown();
        if (atk && !prevAttack) LEFT_CLICKS.addLast(now);
        if (use && !prevUse) RIGHT_CLICKS.addLast(now);
        prevAttack = atk;
        prevUse = use;
        while (!LEFT_CLICKS.isEmpty() && now - LEFT_CLICKS.peekFirst() > 1000L) LEFT_CLICKS.pollFirst();
        while (!RIGHT_CLICKS.isEmpty() && now - RIGHT_CLICKS.peekFirst() > 1000L) RIGHT_CLICKS.pollFirst();
    }

    public static void render(GuiGraphicsExtractor g, DeltaTracker delta) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null || mc.level == null) return;
        if (mc.gui.screen() instanceof RyZoneSettingsScreen) return;
        RyZoneConfig cfg = RyZoneConfig.get();
        Font font = mc.font;
        int sw = g.guiWidth();
        int sh = g.guiHeight();
        int acc = cfg.accent();
        int accLt = cfg.accentLight();

        int leftY = 6;
        // Watermark badge
        if (cfg.showWatermark) {
            RyZoneUi.drawLogoBadge(g, font, 6, leftY, 16);
            RyZoneUi.drawHudPill(g, font, 24, leftY, "RYZONE", 0);
            leftY += 20;
        }

        // FPS counter
        if (cfg.showFps) {
            int fps = mc.getFps();
            int dot = fps >= 60 ? 0xFF34D399 : (fps >= 30 ? 0xFFFBBF24 : 0xFFF87171);
            RyZoneUi.drawHudPill(g, font, 6, leftY, fps + " FPS", dot);
            leftY += 20;
        }

        // Coords + facing
        if (cfg.showCoords) {
            Player p = mc.player;
            int px = (int) Math.floor(p.getX());
            int py = (int) Math.floor(p.getY());
            int pz = (int) Math.floor(p.getZ());
            String dir = facing(p.getYRot());
            RyZoneUi.drawHudPill(g, font, 6, leftY, px + "  " + py + "  " + pz + "  " + dir, accLt);
            leftY += 20;
        }

        // RAM pill (optional)
        if (cfg.showRam) {
            Runtime rt = Runtime.getRuntime();
            long used = (rt.totalMemory() - rt.freeMemory()) / (1024 * 1024);
            long max = rt.maxMemory() / (1024 * 1024);
            RyZoneUi.drawHudPill(g, font, 6, leftY, "MEM " + used + "/" + max + "M", acc);
        }

        // Clock (top-right)
        int rightY = 6;
        if (cfg.showClock) {
            String time = LocalTime.now().format(CLOCK_FMT);
            int w = font.width(time) + 18;
            RyZoneUi.drawHudPill(g, font, sw - w - 6, rightY, time, accLt);
            rightY += 20;
        }

        // Keystrokes & CPS (bottom-left above chat margin, sleek Feather style)
        if (cfg.showKeystrokes) {
            int kx = 6;
            int ky = sh - 80;
            int s = 20;
            int gap = 2;
            drawKey(g, font, kx + s + gap, ky, s, s, "W", mc.options.keyUp.isDown(), acc);
            drawKey(g, font, kx, ky + s + gap, s, s, "A", mc.options.keyLeft.isDown(), acc);
            drawKey(g, font, kx + s + gap, ky + s + gap, s, s, "S", mc.options.keyDown.isDown(), acc);
            drawKey(g, font, kx + (s + gap) * 2, ky + s + gap, s, s, "D", mc.options.keyRight.isDown(), acc);
            int bw = s * 3 + gap * 2;
            drawKey(g, font, kx, ky + (s + gap) * 2, bw, 11, mc.options.keyJump.isDown() ? "---" : "___", mc.options.keyJump.isDown(), acc);
            int mbw = (bw - gap) / 2;
            long now = System.currentTimeMillis();
            while (!LEFT_CLICKS.isEmpty() && now - LEFT_CLICKS.peekFirst() > 1000L) LEFT_CLICKS.pollFirst();
            while (!RIGHT_CLICKS.isEmpty() && now - RIGHT_CLICKS.peekFirst() > 1000L) RIGHT_CLICKS.pollFirst();
            drawMouseKey(g, font, kx, ky + (s + gap) * 2 + 13, mbw, 16, "LMB", LEFT_CLICKS.size() + " CPS", mc.options.keyAttack.isDown(), acc);
            drawMouseKey(g, font, kx + mbw + gap, ky + (s + gap) * 2 + 13, mbw, 16, "RMB", RIGHT_CLICKS.size() + " CPS", mc.options.keyUse.isDown(), acc);
        }

        // Armor HUD (right side)
        if (cfg.showArmor) {
            EquipmentSlot[] slots = { EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET };
            int ax = sw - 52;
            int ay = Math.max(rightY + 12, sh / 2 - 42);
            for (EquipmentSlot slot : slots) {
                ItemStack stack = mc.player.getItemBySlot(slot);
                if (stack.isEmpty()) continue;
                RyZoneUi.drawCard(g, ax, ay, 46, 20, RyZoneUi.PANEL_BG, RyZoneUi.BORDER_SUBTLE);
                g.item(stack, ax + 2, ay + 2);
                if (stack.isDamageableItem() && stack.getMaxDamage() > 0) {
                    int pct = Math.max(0, Math.min(100, Math.round(100f * (stack.getMaxDamage() - stack.getDamageValue()) / stack.getMaxDamage())));
                    int col = pct > 50 ? 0xFF34D399 : (pct > 25 ? 0xFFFBBF24 : 0xFFF87171);
                    g.text(font, pct + "%", ax + 20, ay + 6, col, false);
                }
                ay += 22;
            }
        }
    }

    /** Crisp minimal Feather-style crosshair (replaces vanilla when enabled). */
    public static void renderCrosshair(GuiGraphicsExtractor g, DeltaTracker delta) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null || mc.gui.screen() != null) return;
        int cx = g.guiWidth() / 2;
        int cy = g.guiHeight() / 2;
        int c = 0xE6FFFFFF;
        int sh = 0x70000000;
        // Shadow + thin gap crosshair + subtle center dot
        g.fill(cx - 5, cy, cx - 2, cy + 1, sh);
        g.fill(cx + 3, cy, cx + 6, cy + 1, sh);
        g.fill(cx, cy - 5, cx + 1, cy - 2, sh);
        g.fill(cx, cy + 3, cx + 1, cy + 6, sh);
        g.fill(cx - 4, cy, cx - 1, cy + 1, c);
        g.fill(cx + 2, cy, cx + 5, cy + 1, c);
        g.fill(cx, cy - 4, cx + 1, cy - 1, c);
        g.fill(cx, cy + 2, cx + 1, cy + 5, c);
        g.fill(cx, cy, cx + 1, cy + 1, RyZoneConfig.get().accentLight());
    }

    private static void drawKey(GuiGraphicsExtractor g, Font font, int x, int y, int w, int h,
                                String label, boolean down, int acc) {
        int bg = down ? ((acc & 0x00FFFFFF) | 0xD8000000) : RyZoneUi.PANEL_BG;
        int brd = down ? 0xFFFFFFFF : RyZoneUi.BORDER_SUBTLE;
        RyZoneUi.drawCard(g, x, y, w, h, bg, brd);
        g.centeredText(font, label, x + w / 2, y + (h - 8) / 2, RyZoneUi.TEXT_WHITE);
    }

    private static void drawMouseKey(GuiGraphicsExtractor g, Font font, int x, int y, int w, int h,
                                     String title, String sub, boolean down, int acc) {
        int bg = down ? ((acc & 0x00FFFFFF) | 0xD8000000) : RyZoneUi.PANEL_BG;
        int brd = down ? 0xFFFFFFFF : RyZoneUi.BORDER_SUBTLE;
        RyZoneUi.drawCard(g, x, y, w, h, bg, brd);
        g.centeredText(font, title, x + w / 2, y + 1, RyZoneUi.TEXT_WHITE);
        g.centeredText(font, sub, x + w / 2, y + 9, down ? 0xFFFFFFFF : RyZoneUi.TEXT_MUTED);
    }

    private static String facing(float yRot) {
        float y = ((yRot % 360f) + 360f) % 360f;
        if (y < 22.5f || y >= 337.5f) return "S";
        if (y < 67.5f) return "SW";
        if (y < 112.5f) return "W";
        if (y < 157.5f) return "NW";
        if (y < 202.5f) return "N";
        if (y < 247.5f) return "NE";
        if (y < 292.5f) return "E";
        return "SE";
    }
}

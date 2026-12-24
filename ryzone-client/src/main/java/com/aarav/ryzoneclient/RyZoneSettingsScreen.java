package com.aarav.ryzoneclient;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;

public class RyZoneSettingsScreen extends Screen {
    private final Screen parent;
    private final List<ToggleItem> toggles = new ArrayList<>();
    private final List<RyZoneUi.UiButton> buttons = new ArrayList<>();

    private record ToggleItem(String label, BooleanSupplier getter, Consumer<Boolean> setter) {}

    public RyZoneSettingsScreen(Screen parent) {
        super(Component.literal("RyZone Client Settings"));
        this.parent = parent;
        RyZoneConfig cfg = RyZoneConfig.get();
        toggles.add(new ToggleItem("RyZone Title Menu", () -> cfg.customTitleScreen, v -> cfg.customTitleScreen = v));
        toggles.add(new ToggleItem("RyZone Pause Menu", () -> cfg.customPauseScreen, v -> cfg.customPauseScreen = v));
        toggles.add(new ToggleItem("RyZone Badge", () -> cfg.showWatermark, v -> cfg.showWatermark = v));
        toggles.add(new ToggleItem("FPS Counter", () -> cfg.showFps, v -> cfg.showFps = v));
        toggles.add(new ToggleItem("Coordinates", () -> cfg.showCoords, v -> cfg.showCoords = v));
        toggles.add(new ToggleItem("Keystrokes + CPS", () -> cfg.showKeystrokes, v -> cfg.showKeystrokes = v));
        toggles.add(new ToggleItem("Clock", () -> cfg.showClock, v -> cfg.showClock = v));
        toggles.add(new ToggleItem("Armor HUD", () -> cfg.showArmor, v -> cfg.showArmor = v));
        toggles.add(new ToggleItem("RAM Usage", () -> cfg.showRam, v -> cfg.showRam = v));
        toggles.add(new ToggleItem("Clean Crosshair", () -> cfg.cleanCrosshair, v -> cfg.cleanCrosshair = v));
    }

    @Override
    protected void init() {
        buttons.clear();
        int pw = Math.min(390, this.width - 28);
        int ph = Math.min(252, this.height - 24);
        int px = (this.width - pw) / 2;
        int py = (this.height - ph) / 2;
        int by = py + ph - 28;
        buttons.add(new RyZoneUi.UiButton(px + 14, by, 108, 20, "RESET DEFAULTS", false, () -> {
            RyZoneConfig.get().resetDefaults();
            rebuildWidgets();
        }));
        buttons.add(new RyZoneUi.UiButton(px + pw - 96, by, 82, 20, "DONE", true, this::onClose));
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mx, int my, float pt) {
        g.fill(0, 0, this.width, this.height, 0xAA0C0408);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mx, int my, float pt) {
        extractBackground(g, mx, my, pt);
        int pw = Math.min(390, this.width - 28);
        int ph = Math.min(252, this.height - 24);
        int px = (this.width - pw) / 2;
        int py = (this.height - ph) / 2;
        RyZoneConfig cfg = RyZoneConfig.get();

        RyZoneUi.drawCard(g, px, py, pw, ph, RyZoneUi.PANEL_SOLID, cfg.accentLight());
        // Header strip
        g.fillGradient(px + 1, py + 1, px + pw - 1, py + 34, (cfg.accent() & 0x00FFFFFF) | 0x44000000, 0x00000000);
        RyZoneUi.drawLogoBadge(g, this.font, px + 12, py + 9, 18);
        g.text(this.font, "RYZONE CLIENT", px + 36, py + 10, RyZoneUi.TEXT_WHITE, false);
        g.text(this.font, "HUD & MENU SETTINGS · RIGHT SHIFT", px + 36, py + 20, RyZoneUi.TEXT_MUTED, false);

        // 2-column toggles
        int colW = (pw - 36) / 2;
        int startY = py + 42;
        for (int i = 0; i < toggles.size(); i++) {
            ToggleItem t = toggles.get(i);
            int col = i % 2;
            int row = i / 2;
            int tx = px + 14 + col * (colW + 8);
            int ty = startY + row * 26;
            boolean on = t.getter.getAsBoolean();
            boolean hov = mx >= tx && mx <= tx + colW && my >= ty && my <= ty + 22;
            RyZoneUi.drawCard(g, tx, ty, colW, 22, hov ? RyZoneUi.CARD_HOVER : RyZoneUi.CARD_BG, on ? cfg.accentLight() : RyZoneUi.BORDER_SUBTLE);
            g.text(this.font, t.label, tx + 8, ty + 7, RyZoneUi.TEXT_WHITE, false);
            // ON/OFF pill
            int sx = tx + colW - 30;
            RyZoneUi.drawCard(g, sx, ty + 5, 24, 12, on ? cfg.accent() : 0x663B2D33, on ? 0xCCFFFFFF : RyZoneUi.BORDER_SUBTLE);
            g.centeredText(this.font, on ? "ON" : "OFF", sx + 12, ty + 7, RyZoneUi.TEXT_WHITE);
        }

        // Accent color swatches
        int sy = startY + 5 * 26 + 8;
        g.text(this.font, "ACCENT THEME: " + cfg.accentName().toUpperCase(), px + 14, sy, RyZoneUi.TEXT_MUTED, false);
        int swX = px + 14;
        int swY = sy + 12;
        for (int i = 0; i < RyZoneConfig.ACCENT_COLORS.length; i++) {
            boolean active = i == cfg.accentIndex;
            int x = swX + i * 28;
            RyZoneUi.drawCard(g, x, swY, 22, 16, RyZoneConfig.ACCENT_COLORS[i], active ? 0xFFFFFFFF : 0x44FFFFFF);
            if (active) {
                g.fill(x + 8, swY + 6, x + 14, swY + 10, 0xFFFFFFFF);
            }
        }

        for (RyZoneUi.UiButton b : buttons) b.render(g, this.font, mx, my);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        double mx = event.x();
        double my = event.y();
        int pw = Math.min(390, this.width - 28);
        int ph = Math.min(252, this.height - 24);
        int px = (this.width - pw) / 2;
        int py = (this.height - ph) / 2;
        int colW = (pw - 36) / 2;
        int startY = py + 42;
        RyZoneConfig cfg = RyZoneConfig.get();

        for (int i = 0; i < toggles.size(); i++) {
            int tx = px + 14 + (i % 2) * (colW + 8);
            int ty = startY + (i / 2) * 26;
            if (mx >= tx && mx <= tx + colW && my >= ty && my <= ty + 22) {
                toggles.get(i).setter.accept(!toggles.get(i).getter.getAsBoolean());
                cfg.save();
                return true;
            }
        }
        int sy = startY + 5 * 26 + 20;
        for (int i = 0; i < RyZoneConfig.ACCENT_COLORS.length; i++) {
            int x = px + 14 + i * 28;
            if (mx >= x && mx <= x + 22 && my >= sy && my <= sy + 16) {
                cfg.accentIndex = i;
                cfg.save();
                return true;
            }
        }
        for (RyZoneUi.UiButton b : buttons) {
            if (b.contains(mx, my)) { b.action.run(); return true; }
        }
        return super.mouseClicked(event, doubled);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event.key() == 256 || event.key() == 344) { // ESC or RSHIFT
            onClose();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public void onClose() {
        RyZoneConfig.get().save();
        if (this.minecraft != null) this.minecraft.gui.setScreen(parent);
    }

    @Override
    public boolean isPauseScreen() {
        return true;
    }
}

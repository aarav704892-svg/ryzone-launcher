package com.aarav.ryzoneclient;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.resources.Identifier;

public final class RyZoneUi {
    public static final int PANEL_BG = 0xCC12090D;
    public static final int PANEL_SOLID = 0xEA170A10;
    public static final int CARD_BG = 0x9E1E0F15;
    public static final int CARD_HOVER = 0xD42E141E;
    public static final int BORDER_SUBTLE = 0x38FFFFFF;
    public static final int TEXT_WHITE = 0xFFFFFFFF;
    public static final int TEXT_MUTED = 0xFFBFAAB2;
    public static final Identifier ICON_TEX = Identifier.fromNamespaceAndPath("ryzoneclient", "icon.png");

    private RyZoneUi() {}

    /** Draws a sleek Feather-style dark-glass card with a crisp 1px border. */
    public static void drawCard(GuiGraphicsExtractor g, int x, int y, int w, int h, int bg, int border) {
        g.fill(x + 1, y, x + w - 1, y + h, bg);
        g.fill(x, y + 1, x + 1, y + h - 1, bg);
        g.fill(x + w - 1, y + 1, x + w, y + h - 1, bg);
        // crisp hairline border
        g.fill(x + 1, y, x + w - 1, y + 1, border);
        g.fill(x + 1, y + h - 1, x + w - 1, y + h, border);
        g.fill(x, y + 1, x + 1, y + h - 1, border);
        g.fill(x + w - 1, y + 1, x + w, y + h - 1, border);
    }

    /** Draws a glossy top-accented pill button with hover state. */
    public static void drawButton(GuiGraphicsExtractor g, Font font, int x, int y, int w, int h,
                                  String label, boolean primary, boolean hovered) {
        int acc = RyZoneConfig.get().accent();
        int accLt = RyZoneConfig.get().accentLight();
        int bg = primary ? (hovered ? accLt : acc) : (hovered ? CARD_HOVER : CARD_BG);
        int border = primary ? 0xD8FFFFFF : (hovered ? accLt : BORDER_SUBTLE);
        if (hovered && primary) {
            g.fill(x - 1, y - 1, x + w + 1, y + h + 1, (acc & 0x00FFFFFF) | 0x44000000);
        }
        drawCard(g, x, y, w, h, bg, border);
        if (primary) {
            // Subtle top sheen like Feather/RyZone buttons
            g.fill(x + 2, y + 1, x + w - 2, y + Math.max(2, h / 3), 0x26FFFFFF);
        }
        int ty = y + (h - 8) / 2;
        g.centeredText(font, label, x + w / 2, ty, TEXT_WHITE);
    }

    /** Draws the crisp RZ logo badge (square rounded tile with "RZ"). */
    public static void drawLogoBadge(GuiGraphicsExtractor g, Font font, int x, int y, int size) {
        int acc = RyZoneConfig.get().accent();
        int accLt = RyZoneConfig.get().accentLight();
        drawCard(g, x, y, size, size, acc, 0xCCFFFFFF);
        g.fillGradient(x + 1, y + 1, x + size - 1, y + size / 2, 0x38FFFFFF, 0x00FFFFFF);
        g.fill(x + 1, y + size - 2, x + size - 1, y + size - 1, (accLt & 0x00FFFFFF) | 0xAA000000);
        g.centeredText(font, "RZ", x + size / 2, y + (size - 8) / 2, TEXT_WHITE);
    }

    /** Draws a subtle corner pill for the in-game HUD. */
    public static void drawHudPill(GuiGraphicsExtractor g, Font font, int x, int y, String text, int dotColor) {
        int tw = font.width(text);
        int w = tw + (dotColor != 0 ? 18 : 12);
        int h = 16;
        drawCard(g, x, y, w, h, PANEL_BG, BORDER_SUBTLE);
        if (dotColor != 0) {
            g.fill(x + 5, y + 6, x + 9, y + 10, dotColor);
            g.text(font, text, x + 13, y + 4, TEXT_WHITE, false);
        } else {
            g.text(font, text, x + 6, y + 4, TEXT_WHITE, false);
        }
    }

    /** Simple clickable button record for custom screens. */
    public static final class UiButton {
        public final int x, y, w, h;
        public final String label;
        public final boolean primary;
        public final Runnable action;

        public UiButton(int x, int y, int w, int h, String label, boolean primary, Runnable action) {
            this.x = x; this.y = y; this.w = w; this.h = h;
            this.label = label; this.primary = primary; this.action = action;
        }

        public boolean contains(double mx, double my) {
            return mx >= x && mx <= x + w && my >= y && my <= y + h;
        }

        public void render(GuiGraphicsExtractor g, Font font, int mx, int my) {
            drawButton(g, font, x, y, w, h, label, primary, contains(mx, my));
        }
    }
}

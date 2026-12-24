package com.aarav.ryzoneclient;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;

public class RyZoneTitleScreen extends Screen {
    private final List<RyZoneUi.UiButton> buttons = new ArrayList<>();
    private final long openTime = System.currentTimeMillis();

    public RyZoneTitleScreen() {
        super(Component.literal("RyZone Client"));
    }

    @Override
    protected void init() {
        buttons.clear();
        Minecraft mc = this.minecraft;
        int cx = this.width / 2;
        int bw = Math.min(200, this.width - 40);
        int bh = 24;
        int startY = this.height / 2 - 12;

        buttons.add(new RyZoneUi.UiButton(cx - bw / 2, startY, bw, bh, "SINGLEPLAYER", true,
            () -> { if (mc != null) mc.gui.setScreen(new SelectWorldScreen(this)); }));
        buttons.add(new RyZoneUi.UiButton(cx - bw / 2, startY + 29, bw, bh, "MULTIPLAYER", false,
            () -> { if (mc != null) mc.gui.setScreen(new JoinMultiplayerScreen(this)); }));
        buttons.add(new RyZoneUi.UiButton(cx - bw / 2, startY + 58, bw, bh, "RYZONE SETTINGS", false,
            () -> { if (mc != null) mc.gui.setScreen(new RyZoneSettingsScreen(this)); }));
        int hw = (bw - 6) / 2;
        buttons.add(new RyZoneUi.UiButton(cx - bw / 2, startY + 87, hw, 22, "OPTIONS", false,
            () -> { if (mc != null) mc.gui.setScreen(new OptionsScreen(this, mc.options)); }));
        buttons.add(new RyZoneUi.UiButton(cx - bw / 2 + hw + 6, startY + 87, hw, 22, "QUIT", false,
            () -> { if (mc != null) mc.stop(); }));
        // Subtle toggle back to vanilla title screen if ever wanted
        buttons.add(new RyZoneUi.UiButton(this.width - 84, this.height - 24, 76, 17, "VANILLA", false, () -> {
            RyZoneClientMod.skipNextTitleRedirect = true;
            if (mc != null) mc.gui.setScreen(new TitleScreen());
        }));
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mx, int my, float pt) {
        int acc = RyZoneConfig.get().accent();
        // Rich obsidian-to-crimson Feather-style gradient backdrop
        g.fillGradient(0, 0, this.width, this.height, 0xFF1A0910, 0xFF0A0508);
        g.fillGradient(0, 0, this.width, this.height / 2, (acc & 0x00FFFFFF) | 0x30000000, 0x00000000);
        // Subtle animated pixel starfield / particles (super lightweight)
        double t = (System.currentTimeMillis() - openTime) * 0.001;
        for (int i = 0; i < 24; i++) {
            int px = (int) (((i * 97 + t * (6 + (i % 4) * 3)) % (this.width + 20)) - 10);
            int py = (int) (((i * 53 + Math.sin(t * 0.7 + i) * 14) % this.height + this.height) % this.height);
            int sz = (i % 3 == 0) ? 2 : 1;
            int col = (i % 4 == 0) ? ((RyZoneConfig.get().accentLight() & 0x00FFFFFF) | 0x55000000) : 0x26FFFFFF;
            g.fill(px, py, px + sz, py + sz, col);
        }
        // Thin top accent bar
        g.fill(0, 0, this.width, 2, acc);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mx, int my, float pt) {
        extractBackground(g, mx, my, pt);
        int cx = this.width / 2;
        int acc = RyZoneConfig.get().accent();
        int accLt = RyZoneConfig.get().accentLight();

        // Top-left version pill
        RyZoneUi.drawHudPill(g, this.font, 10, 10, "MC 26.3  ·  TURBO", accLt);

        // Top-right player account chip
        String user = (this.minecraft != null && this.minecraft.getUser() != null) ? this.minecraft.getUser().getName() : "PLAYER";
        int uw = this.font.width(user) + 20;
        RyZoneUi.drawHudPill(g, this.font, this.width - uw - 10, 10, user, 0xFF34D399);

        // Center hero card branding
        int ly = this.height / 2 - 86;
        RyZoneUi.drawLogoBadge(g, this.font, cx - 18, ly, 36);
        g.centeredText(this.font, "RYZONE CLIENT", cx, ly + 42, RyZoneUi.TEXT_WHITE);
        g.centeredText(this.font, "CLEAN IN-GAME UI  ·  BY AARAV", cx, ly + 54, accLt);

        // Subtle divider line
        g.fillGradient(cx - 80, ly + 66, cx, ly + 67, 0x00FFFFFF, (acc & 0x00FFFFFF) | 0xAA000000);
        g.fillGradient(cx, ly + 66, cx + 80, ly + 67, (acc & 0x00FFFFFF) | 0xAA000000, 0x00FFFFFF);

        for (RyZoneUi.UiButton b : buttons) b.render(g, this.font, mx, my);

        // Footer
        g.text(this.font, "RyZone Client 1.0.0  ·  Made by Aarav", 10, this.height - 15, RyZoneUi.TEXT_MUTED, false);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        for (RyZoneUi.UiButton b : buttons) {
            if (b.contains(event.x(), event.y())) {
                b.action.run();
                return true;
            }
        }
        return super.mouseClicked(event, doubled);
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }
}

package com.aarav.ryzoneclient;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;

public class RyZonePauseScreen extends Screen {
    private final List<RyZoneUi.UiButton> buttons = new ArrayList<>();

    public RyZonePauseScreen() {
        super(Component.literal("Game Menu"));
    }

    @Override
    protected void init() {
        buttons.clear();
        Minecraft mc = this.minecraft;
        int pw = 216;
        int ph = 186;
        int px = (this.width - pw) / 2;
        int py = (this.height - ph) / 2;
        int bx = px + 18;
        int bw = pw - 36;
        int y = py + 44;

        buttons.add(new RyZoneUi.UiButton(bx, y, bw, 22, "BACK TO GAME", true,
            () -> { if (mc != null) mc.gui.setScreen(null); }));
        buttons.add(new RyZoneUi.UiButton(bx, y + 27, bw, 22, "RYZONE HUD SETTINGS", false,
            () -> { if (mc != null) mc.gui.setScreen(new RyZoneSettingsScreen(this)); }));
        buttons.add(new RyZoneUi.UiButton(bx, y + 54, bw, 22, "OPTIONS", false,
            () -> { if (mc != null) mc.gui.setScreen(new OptionsScreen(this, mc.options)); }));
        buttons.add(new RyZoneUi.UiButton(bx, y + 81, bw, 20, "VANILLA PAUSE MENU", false, () -> {
            RyZoneClientMod.skipNextPauseRedirect = true;
            if (mc != null) mc.gui.setScreen(new PauseScreen(true));
        }));
        boolean local = mc != null && mc.isLocalServer();
        buttons.add(new RyZoneUi.UiButton(bx, y + 106, bw, 22, local ? "SAVE & QUIT" : "DISCONNECT", false, () -> {
            if (mc != null) mc.disconnectFromWorld(Component.literal("Disconnected"));
        }));
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mx, int my, float pt) {
        g.fill(0, 0, this.width, this.height, 0x8E090407);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mx, int my, float pt) {
        extractBackground(g, mx, my, pt);
        int pw = 216;
        int ph = 186;
        int px = (this.width - pw) / 2;
        int py = (this.height - ph) / 2;
        int acc = RyZoneConfig.get().accent();
        int accLt = RyZoneConfig.get().accentLight();

        RyZoneUi.drawCard(g, px, py, pw, ph, RyZoneUi.PANEL_SOLID, accLightOrWhite(accLt));
        g.fillGradient(px + 1, py + 1, px + pw - 1, py + 34, (acc & 0x00FFFFFF) | 0x44000000, 0x00000000);
        RyZoneUi.drawLogoBadge(g, this.font, px + 18, py + 10, 18);
        g.text(this.font, "RYZONE CLIENT", px + 42, py + 11, RyZoneUi.TEXT_WHITE, false);
        g.text(this.font, "GAME PAUSED", px + 42, py + 21, RyZoneUi.TEXT_MUTED, false);

        for (RyZoneUi.UiButton b : buttons) b.render(g, this.font, mx, my);
    }

    private static int accLightOrWhite(int c) { return (c & 0x00FFFFFF) | 0xAA000000; }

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
    public boolean keyPressed(KeyEvent event) {
        if (event.key() == 256) {
            if (this.minecraft != null) this.minecraft.gui.setScreen(null);
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean isPauseScreen() {
        return true;
    }
}

package com.aarav.ryzoneclient;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.resources.Identifier;

public class RyZoneClientMod implements ClientModInitializer {
    public static final String MOD_ID = "ryzoneclient";
    public static boolean skipNextTitleRedirect = false;
    public static boolean skipNextPauseRedirect = false;

    private static KeyMapping openMenuKey;

    @Override
    public void onInitializeClient() {
        RyZoneConfig.load();

        // Register Right Shift keybind to open RyZone Client HUD settings anywhere
        openMenuKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
            "key.ryzoneclient.menu",
            InputConstants.KEY_RSHIFT,
            KeyMapping.Category.MISC
        ));

        // Clean Feather-style HUD overlay
        HudElementRegistry.addLast(
            Identifier.fromNamespaceAndPath(MOD_ID, "hud"),
            RyZoneHud::render
        );

        // Minimal clean crosshair when enabled (falls back to vanilla if toggled off)
        HudElementRegistry.replaceElement(
            VanillaHudElements.CROSSHAIR,
            vanilla -> (graphics, delta) -> {
                if (RyZoneConfig.get().cleanCrosshair) {
                    RyZoneHud.renderCrosshair(graphics, delta);
                } else {
                    vanilla.extractRenderState(graphics, delta);
                }
            }
        );

        // Track CPS & handle Right Shift menu keybind
        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            RyZoneHud.tickClicks(client);
            while (openMenuKey.consumeClick()) {
                if (client.gui.screen() == null) {
                    client.gui.setScreen(new RyZoneSettingsScreen(null));
                }
            }
        });

        // Redirect Title Screen & Pause Menu to our sleek RyZone Client screens (no mixins!)
        ScreenEvents.AFTER_INIT.register((client, screen, width, height) -> {
            RyZoneConfig cfg = RyZoneConfig.get();
            if (screen instanceof TitleScreen && cfg.customTitleScreen) {
                if (skipNextTitleRedirect) {
                    skipNextTitleRedirect = false;
                    return;
                }
                client.execute(() -> {
                    if (client.gui.screen() instanceof TitleScreen) {
                        client.gui.setScreen(new RyZoneTitleScreen());
                    }
                });
            } else if (screen instanceof PauseScreen && cfg.customPauseScreen) {
                if (skipNextPauseRedirect) {
                    skipNextPauseRedirect = false;
                    return;
                }
                client.execute(() -> {
                    if (client.gui.screen() instanceof PauseScreen) {
                        client.gui.setScreen(new RyZonePauseScreen());
                    }
                });
            }
        });
    }
}

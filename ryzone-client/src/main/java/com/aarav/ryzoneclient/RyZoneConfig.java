package com.aarav.ryzoneclient;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import net.fabricmc.loader.api.FabricLoader;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

public final class RyZoneConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Path FILE = FabricLoader.getInstance().getConfigDir().resolve("ryzone-client.json");

    public static final String[] ACCENT_NAMES = {
        "Crimson Red", "Ocean Blue", "Emerald", "Royal Purple", "Sunset Orange", "Bubblegum"
    };
    public static final int[] ACCENT_COLORS = {
        0xFFE11D48, 0xFF2563EB, 0xFF10B981, 0xFF8B5CF6, 0xFFF97316, 0xFFEC4899
    };
    public static final int[] ACCENT_LIGHT = {
        0xFFFF6B7A, 0xFF60A5FA, 0xFF34D399, 0xFFA78BFA, 0xFFFB923C, 0xFFF472B6
    };

    public boolean customTitleScreen = true;
    public boolean customPauseScreen = true;
    public boolean showWatermark = true;
    public boolean showFps = true;
    public boolean showCoords = true;
    public boolean showKeystrokes = true;
    public boolean showClock = true;
    public boolean showArmor = true;
    public boolean showRam = false;
    public boolean cleanCrosshair = true;
    public int accentIndex = 0;

    private static RyZoneConfig INSTANCE = new RyZoneConfig();

    public static RyZoneConfig get() {
        return INSTANCE;
    }

    public int accent() {
        int i = Math.max(0, Math.min(ACCENT_COLORS.length - 1, accentIndex));
        return ACCENT_COLORS[i];
    }

    public int accentLight() {
        int i = Math.max(0, Math.min(ACCENT_LIGHT.length - 1, accentIndex));
        return ACCENT_LIGHT[i];
    }

    public String accentName() {
        int i = Math.max(0, Math.min(ACCENT_NAMES.length - 1, accentIndex));
        return ACCENT_NAMES[i];
    }

    public void resetDefaults() {
        INSTANCE = new RyZoneConfig();
        INSTANCE.save();
    }

    public static void load() {
        try {
            if (Files.exists(FILE)) {
                String json = Files.readString(FILE, StandardCharsets.UTF_8);
                RyZoneConfig parsed = GSON.fromJson(json, RyZoneConfig.class);
                if (parsed != null) INSTANCE = parsed;
            } else {
                INSTANCE.save();
            }
        } catch (Throwable ignored) {
            INSTANCE = new RyZoneConfig();
        }
    }

    public void save() {
        try {
            Files.createDirectories(FILE.getParent());
            Files.writeString(FILE, GSON.toJson(this), StandardCharsets.UTF_8);
        } catch (Throwable ignored) {
        }
    }
}

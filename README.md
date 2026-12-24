# RyZone Launcher

A low-end-optimised **Minecraft: Java Edition** launcher for Windows whose entire interface is a **Scratch 3 project** (real Scratch blocks, sprites, costumes and backdrops) running inside a packaged Electron window. Red & White Turbo Edition (2.1), with six colour themes, a custom background photo and a custom launcher icon.

![RyZone Launcher resource packs screen](build/preview4/packs/p01-packs-browse.png)
![RyZone Launcher appearance screen](build/preview4/appearance/a03-theme-ocean.png)

- **Version:** 2.5.0 (PC) · 1.1.0 (Android Mobile)
- **Made by / Project Owner:** Aarav
- **Official Discord:** https://discord.gg/TCbmJw6cKc
- **Official website:** https://aarav704892-svg.github.io/ryzone-launcher/ (source: `site\index.html`)
- **Ready-to-run app:** `dist\RyZone Launcher\RyZoneLauncher.exe`
- **Mobile repo (LGPL-3.0):** https://github.com/aarav704892-svg/ryzone-mobile
- **Scratch project (UI source):** `build\out\ryzone-launcher.sb3` (1,080 blocks, 673 glyph costumes, 9 backdrops)

### Latest Updates (v2.5.0 PC & v1.1.0 Mobile)
- **PC v2.5.0:** Top-bar **`DISCORD · VIP CAPE`** button linking to Aarav's Discord (`https://discord.gg/TCbmJw6cKc`) + exclusive **RyZone VIP Cape** (`src/assets/capes/ryzone-vip-cape.png`, 64×32 UV synced locally into `CustomSkinLoader/LocalSkin/capes/<username>.png`). Toggle ON/OFF cleanly inside Skins Studio.
- **Mobile v1.1.0:** Unlocked free **Local/Offline accounts** (removed Microsoft login gate from `SelectAuthFragment`, `LocalLoginFragment`, `MainMenuFragment`), updated Discord link to `https://discord.gg/TCbmJw6cKc`, and shipped a proper release-signed APK (`com.aarav.ryzonemobile`).
- **PC v2.4.0:** Bundled custom **RyZone Client** in-game UI mod (`ryzone-client-1.0.0.jar`, MC 26.3+ Fabric).
- **PC v2.3.0:** **Skins Studio** with 30 built-in skins, category filters, Front/Back flip, Classic/Slim toggle, and custom 64×64 PNG import.
- **PC v2.2.0:** 25-item scrollable Modrinth Mods & Resource Packs browsers with adding animations/SFX and built-in GitHub update notifications.

> © 2026 Aarav (Creator & Project Owner). Not affiliated with Mojang Studios or Microsoft. "Minecraft" is a trademark of Mojang Synergies AB.

---

## Quick start

1. Open `dist\RyZone Launcher\` and run **`RyZoneLauncher.exe`** (keep the whole folder together; no installer or admin rights needed).
2. Go to **ACCOUNTS**
   - **ADD OFFLINE ACCOUNT** – type any username (3–16 characters). Nothing else is required.
   - or **SIGN IN WITH MICROSOFT** – device-code sign-in (see below).
3. Go to **VERSIONS** and pick any version (releases, snapshots, old beta/alpha). The newest release is pre-selected on the very first run.
4. *(Optional)* Go to **MODS & FPS** and press **INSTALL FPS PACK** (or search Modrinth and press **+ ADD**).
5. *(Optional)* Go to **RESOURCE PACKS**, press **SEARCH PACKS** / **TOP PACKS**, check the picture and press **+ ADD**.
6. *(Optional)* Go to **APPEARANCE** to switch the colour theme, add your own background photo or set a custom launcher icon.
7. Go to **HOME** and press **PLAY**.

The first launch needs an internet connection: the launcher downloads the matching Java runtime (Adoptium Temurin), the Minecraft version files, libraries, assets, Fabric and the FPS mods. Expect roughly **1 GB** of downloads/disk per modern version (about 625 MB of that is the Minecraft asset library) plus about **170 MB** per Java runtime. Later launches reuse everything; the version list is cached on disk, so the launcher still starts without a connection.

On a low-end PC the first PLAY can spend a minute or two in "PREPARING / DOWNLOADING" – watch the **CONSOLE** screen or the progress bar on HOME.

---

## Requirements

| | |
|---|---|
| OS | Windows 10 / 11, 64-bit |
| RAM | 4 GB works (default allocation 1024–2048 MB depending on installed RAM); 8 GB is comfortable |
| GPU | Any DirectX/OpenGL-capable GPU, including integrated graphics (tested on an Intel HD Graphics 520 laptop) |
| Disk | ~1 GB per modern version + ~170 MB per Java runtime, plus any mods / resource packs you install |
| Network | Needed for the first launch of each version, Modrinth search/installs and Microsoft sign-in |
| Other | No Java installation required (the engine fetches the right Temurin runtime); no admin rights required |

---

## Features

### Versions
- Complete Mojang version manifest: **Releases**, **Snapshots**, **Old beta / alpha**.
- Filter chips: `ALL`, `RELEASES`, `SNAPSHOTS`, `OLD VERSIONS`.
- Text search (e.g. `1.20`, `23w`, `b1.7.3`) and 7-row pages with `PREV` / `NEXT`.
- Click a row to select it; the HOME card and the launcher settings update immediately.

### Mods & FPS (Modrinth) – with pictures
- Every mod row shows the **Modrinth thumbnail** on the left, so you can see what you are installing before you press **+ ADD**, plus name, downloads, author and description.
- **SEARCH MODS** queries Modrinth for Fabric mods that match the selected Minecraft version and shows a **scrollable list of up to 25 results** with thumbnails, installed badges, and animated **`+ ADD`** feedback with sound effects.
- **+ ADD** installs the newest compatible file for that version **and resolves required dependencies automatically**; previously installed files of the same mod are replaced.
- **INSTALL FPS PACK** installs the low-end Turbo performance stack for the selected version (up to **15 mods** plus dependencies, automatically skipping any mod without a build for that version):
  **Sodium, ImmediatelyFast, Lithium, FerriteCore, Sodium Extra, EntityCulling, MoreCulling, Enhanced Block Entities (`ebe`), BadOptimizations, C2ME, ScalableLux, Noisium, ModernFix, MemoryLeakFix, Krypton**.
- Mods are tracked per Minecraft version (`mods\` for the active version, `mods-by-version\<version>\` for the others) and are restored automatically when you switch back.
- Fabric mods only load through Fabric, so the mod/FPS features are active while the **LOW-END PRESET** is ON. With the preset OFF the game launches vanilla and ignores the mod folder.

### Resource Packs (Modrinth) – with pictures
- A dedicated **RESOURCE PACKS** screen in the sidebar, with the **Modrinth thumbnail** on every row (browse results and the installed list).
- **SEARCH PACKS** asks for a name or keyword (for example `faithful`, `fresh animations`, `pvp`, `low fire`) and lists a **scrollable list of up to 25 resource packs** that have a file for the selected Minecraft version.
- **TOP PACKS** shows the most downloaded resource packs for the selected version.
- **+ ADD** downloads the newest compatible `.zip` (release preferred, otherwise the newest beta/alpha) into the game folder's `resourcepacks\` directory and **enables it automatically** for Minecraft by adding it to `options.txt` (`resourcePacks` + `incompatibleResourcePacks`, so packs built for another pack format are accepted too). All other `options.txt` settings are left untouched.
- Installing a newer file for the same project replaces the old file and its `options.txt` entry.
- **INSTALLED** switches the list to what is in `resourcepacks\` (including `.zip` packs you copied there manually); the row button changes to **REMOVE**, which deletes the `.zip` and removes its `options.txt` entry.
- **OPEN FOLDER** opens `resourcepacks\` in Explorer.
- Resource packs are not tied to one Minecraft version: they live in the shared game folder, so the same pack is available in every version you launch. The browse/search list is filtered to the version selected in **VERSIONS**, and resets when you switch version.

### Low-end / FPS tuning (the "low-end preset", ON by default)
- Sensible default memory instead of the usual 4 GB grab: 25 % of installed RAM, rounded to 256 MB and clamped to 1024–2048 MB (1024 MB on machines with under 5.5 GB RAM).
- G1GC / Aikar-style JVM flags tuned for low pause times and small heaps.
- Automatic Fabric + FPS pack on the first PLAY of a version that has no mods yet (one time per version).
- Automatic Java runtime download that matches the version (Java 8 for old versions, 17 for 1.17–1.20.4, 21 for 1.20.5+), so you do not have to install Java yourself.
- Before every launch the preset applies low-end video options to `options.txt` (1280×720 window, render distance 6, simulation distance 5, fast graphics, clouds off, instant chunk fade-in, no anisotropic/texture filtering, minimal particles, vsync off, 260 FPS cap, menu blur off, minimized FPS cap) while keeping your other options such as resource packs.
- Before every launch the preset also automatically tunes existing performance mod configs (`sodium-options.json` with block-face/entity/fog culling forced ON and optimal chunk builder threads, `sodium-extra-options.json`, `moreculling.toml` with `FAST` leaves culling, `entityculling.json` matched to 64-block trace distance, and `immediatelyfast.json` batching enabled).
- `-Dlog4j2.formatMsgNoLookups=true` is always added (Log4Shell mitigation).
- The launcher minimizes itself while Minecraft is running to give the game the RAM and CPU.

### Settings
- **MEMORY ALLOCATION** `−` / `+` in 256 MB steps (512 MB up to 60 % of installed RAM, capped at 8192 MB).
- **LOW-END PRESET** toggle (Fabric + FPS pack + tuning flags vs. plain vanilla launch).
- **OPEN GAME FOLDER** opens `%APPDATA%\.ryzone` in Explorer.

### Accounts
- Up to 5 accounts, switch between them by clicking the account rows.
- **Offline accounts** – username only. The UUID is derived from the name exactly like the vanilla "offline mode" formula (`OfflinePlayer:<name>`), so worlds and servers that use offline UUIDs recognise you. Offline accounts work in single-player and on offline-mode servers; official online servers require a Microsoft account that owns Minecraft.
- **Microsoft sign-in** – official OAuth **device-code flow**:
  1. The launcher obtains a one-time code and shows it on the **MICROSOFT SIGN-IN** screen (and opens `https://www.microsoft.com/link` in your browser).
  2. Enter the code there and approve the sign-in. No password ever touches the launcher.
  3. The launcher polls Microsoft, then exchanges the token through Xbox Live → XSTS → Minecraft services, verifies that the account owns Minecraft: Java Edition, and stores the profile.
  4. Subsequent launches refresh the session silently with the saved refresh token.
- Accounts (including the Microsoft refresh token) are stored unencrypted in `%APPDATA%\RyZoneLauncher\config.json` on your own PC.

### Appearance – colour themes, custom background & custom icon
- A dedicated **APPEARANCE** screen in the sidebar. All controls are real buttons / a slider rendered as a DOM panel by the Electron preload over the Scratch backdrop.
- **Six colour themes**, selected with one click:
  | Theme | Look |
  |---|---|
  | **Red & White** (default) | the original red & white Turbo look |
  | **Ocean Blue** | cool blue accents |
  | **Emerald** | fresh green accents |
  | **Royal Purple** | bold violet accents |
  | **Sunset Orange** | warm orange accents |
  | **Bubblegum** | playful pink accents |
- Switching a theme recolours the **whole Scratch interface** live (the stage canvas gets a `hue-rotate` / `saturate` filter, while the DOM panels, loading screen and overlays switch to matching CSS variables). White cards, pen-drawn text and layout stay identical. Red & White is always one click away as the default look.
- **The desktop icon changes to match the chosen theme.** Six matching multi-size `.ico` files are generated at build time from `build/gen-icon.js` (same RZ tile, recoloured per theme). Every theme/icon change updates:
  - the window + taskbar icon (`BrowserWindow.setIcon`),
  - the window background colour,
  - the **desktop shortcut** `RyZone Launcher.lnk` (created on first start if missing, then kept in sync) via PowerShell `WScript.Shell` — its icon is pointed at the theme `.ico`, or at your custom icon when set.
- **Custom background photo:** **CHOOSE PHOTO...** opens a native Windows picture picker. After the scan below accepts it, the picture is centre-cropped to 16:9, re-saved as a 1280×720 JPEG (`%APPDATA%\RyZoneLauncher\appearance\bg.jpg`) and shown as a photo wash over the launcher (and behind the gradients on the loading screen). The **PHOTO STRENGTH** slider (10–60 %, default 30 %) controls how strong the photo shows through; lower values keep text easiest to read. **REMOVE PHOTO** deletes it.
- **Custom launcher icon:** **CHOOSE ICON...** accepts a real PNG or JPG picture (at least 64×64), centre-crops it to a square, re-saves a 256×256 PNG and builds a 6-size PNG-in-ICO (256/64/48/32/24/16) in `appearance\custom-icon-<timestamp>.ico`. It is then used for the window, taskbar and desktop shortcut, and shown in the loading-screen logo. **THEME ICON** removes it and returns to the current theme's icon.
- **Image scan before any picture is used.** Both custom pictures go through the same on-device checks:
  1. size limit (max 15 MB, minimum 200 bytes) and a real file read;
  2. **magic-byte whitelist — PNG or JPEG only** (SVG, HTML, GIF, ICO, WebP and BMP are rejected, so script-capable formats can never get through);
  3. file-name screen against an obvious inappropriate-word list;
  4. **real decode** with Electron's image decoder (corrupt files and fake extensions are rejected);
  5. minimum 64×64 px, maximum 12,000 px per side / 40 MP, and a **blank/broken image check** (low variance or fewer than 4 colours is rejected); backgrounds must be landscape (ratio 1.15–2.6);
  6. re-encode through the decoder to a fixed-size JPEG/PNG/ICO, which **strips EXIF, metadata and any embedded payloads**.
  Rejected files show the exact reason on screen and never replace the current background/icon.
- **Honest limit:** the scan is a *technical safety and sanity check*, not an AI content classifier. There is no offline NSFW/taste model in this launcher, so the file-name screen can only catch obvious words. Pick a picture that is appropriate for your desktop; a picture that passes the scan is your own choice and responsibility. Nothing is uploaded anywhere — scanning and resizing happen locally.

### Startup loading screen
- While the Scratch VM boots, the window no longer sits on a blank backdrop: it shows the **RyZone loading screen** with four original pixel-art Minecraft-style scenes (Overworld Sunset, Diamond Mine, Village Night, Cherry Grove), an animated progress bar, cycling status lines and **rotating "Did you know?" facts** about the launcher. The scenes are generated as SVG by `build/gen-loading-art.js` and embedded in the packaged `index.html`.
- The loading screen follows the selected theme (gradients, fact card and accent colours), shows your custom background photo behind the gradients when one is set, and swaps the `RZ` logo for your custom icon when one is set. The theme + custom images are cached in `theme.json` so this works from the very first frame of the next launch.

### Console
- Live log of what the launcher is doing (downloads, Java/Fabric setup, mod/pack installs, game output, exit code). Error lines are red, warnings amber. The most recent events are shown with the latest at the bottom.

---

## Where your data lives

| Path | Contents |
|---|---|
| `%APPDATA%\RyZoneLauncher\` | `config.json` (accounts, settings, theme, photo strength), `theme.json` (startup cache for theme + custom images), `appearance\` (`bg.jpg`, `icon.png`, `custom-icon-*.ico`), `manifest.json` (cached version list), `runtimes.json`, `runtimes\temurin-<n>\` (downloaded Java runtimes), `logs\` |
| `%APPDATA%\.ryzone\` | Game folder ("OPEN GAME FOLDER"): `versions\`, `libraries\`, `assets\`, `mods\`, `mods-by-version\`, `resourcepacks\` (with `.rz-packs.json` metadata), `logs\`, `saves\`, `options.txt` |

Upgrading from the old **AY Launcher** is automatic: on first start the launcher moves `%APPDATA%\AYLauncher` → `%APPDATA%\RyZoneLauncher` and `%APPDATA%\.aylauncher` → `%APPDATA%\.ryzone` (including accounts, settings, downloaded game files, mods, worlds and Java runtimes), so nothing has to be downloaded again. The old environment variables `AY_LAUNCHER_APPDATA` / `AY_LAUNCHER_NO_BROWSER` / `AY_LAUNCHER_NO_MINIMIZE` are still understood as aliases of the new `RYZONE_*` ones.

Deleting `%APPDATA%\.ryzone` resets all game files, mods and packs; deleting `%APPDATA%\RyZoneLauncher\config.json` resets accounts and settings.

Environment variables (optional):

| Variable | Effect |
|---|---|
| `RYZONE_APPDATA=<dir>` (or `AY_LAUNCHER_APPDATA`) | Use `<dir>` instead of `%APPDATA%` as the base for both folders (portable/test setups) |
| `RYZONE_MS_CLIENT_ID=<guid>` (or `AY_MS_CLIENT_ID`) | Override the Microsoft OAuth client ID |
| `RYZONE_NO_BROWSER=1` (or `AY_LAUNCHER_NO_BROWSER`) | Test hook: never auto-open the browser (sign-in code is still shown on screen) |
| `RYZONE_NO_MINIMIZE=1` (or `AY_LAUNCHER_NO_MINIMIZE`) | Test hook: do not minimize the launcher while the game runs |
| `RYZONE_NO_SHORTCUT=1` | Do not create or update the desktop shortcut (automatic when `RYZONE_APPDATA` is redirected) |
| `RYZONE_DESKTOP_DIR=<dir>` | Put the `RyZone Launcher.lnk` shortcut in `<dir>` instead of the real Desktop (automation / portable setups) |
| `RYZONE_TEST_HOOKS=1` | Test hook: exposes `window.RyZoneLauncherTest.importImage(kind, path)` so automated runs can import a known picture without the native file picker |

---

## How it is built (Scratch + Node)

Pure `.sb3` cannot download Java, install mods or start a game process, so the project is split in two halves:

1. **The UI is a genuine Scratch 3 project** (`build/out/ryzone-launcher.sb3`), generated by `build/build-project.js`:
   - A single `Host` sprite with 673 font-glyph costumes (SVG paths rendered from Consolas Bold via `opentype.js`) draws every dynamic text string with the **pen** (`stamp`), so the UI is pure Scratch blocks + pen.
   - Nine 1280×720 red-and-white SVG backdrops (`home, versions, mods, packs, settings, appearance, accounts, login, console`) hold the static layout (cards, labels, icons, thumbnail frames). The `appearance` backdrop is just the frame: its controls are a DOM overlay.
   - An `FX` sprite adds faint drifting stars / glow orbs above the pen layer.
   - A click manager polls the mouse button and a warp custom block tests rectangle hitboxes for every button/row; a `redraw` custom block repaints the screen whenever the engine's revision counter changes.
   - Input boxes (search, username) use Scratch's own `ask` prompt.
   - A tiny custom extension `ryzone` (`src/extension.js`) exposes two blocks: `call <method> a <a> b <b>` (with a `get <key>` reporter) that forwards calls to the engine over IPC and returns the latest engine view.
2. **The engine is plain Node.js** (`src/engine/`), not Scratch:
   - `engine.js` – version manifest, version/asset/library download & verification, Fabric install, Modrinth search/install with dependency resolution, resource pack search/download/enable/remove, Adoptium Java runtime download, offline + Microsoft auth, game process launch, appearance (theme, background/icon scan + import), state view for the UI.
   - `themes.js` – the six colour themes: ids, display names, canvas `hue-rotate`/`saturate` values, palette colours (DOM overlays, loading screen) and icon gradient colours.
   - `mc.js` – rules/OS library filtering, natives extraction, argument templating for old and new versions.
   - `util.js` – HTTP downloads with progress and SHA-1 checks, zip helpers, text wrapping.
3. **Preload overlays** (`src/electron/preload-bridge.js`, appended after packaging by `PRELOAD_BRIDGE`): Scratch cannot display remote images or native UI controls, so the Electron preload adds DOM layers that follow the stage rect on resize:
   - **Thumbnails**: reads `screen` and the `modIcon1..5` / `packIcon1..5` URLs from the engine state and positions each picture over the 52×52 frame drawn in the mods / packs backdrop. A failed load leaves the styled placeholder visible.
   - **Theme recolour**: applies `filter: hue-rotate(...) saturate(...)` to `canvas.sc-canvas` and sets `--rz-*` CSS variables on the root element from the theme palette (Red & White = no filter). Thumbnails, the appearance panel and the photo wash stay unfiltered.
   - **Custom background wash**: `#rz-photo-layer` shows `appearance\bg.jpg` at the chosen strength above the stage (pointer-events none), hidden during the loading screen and when no background is set.
   - **Appearance panel**: `#rz-ap-wrap` (scaled 1280×720 stage coordinates) renders the six theme swatches, background preview / photo picker / remove / strength slider, icon preview / picker / remove, and the scan status message. It calls the engine through `window.RyZoneLauncher.call` and the picture picker through the `rz:pick-image` IPC (native `dialog.showOpenDialog` in the main process).
   - `window.RyZoneLauncher` exposes `call`, `onState`, `getState`, `getAppearance` and `pickImage`.
4. **Electron main glue** (`src/electron/launcher-main.js`): creates the engine with `nativeImage`-based image tools (`decode`, `pixelStats`, `makeBackground`, `makeIconPng`), caches the appearance in `%APPDATA%\RyZoneLauncher\theme.json`, and on every theme/icon change updates the window/taskbar icon, window background and the desktop shortcut (`RyZone Launcher.lnk`, via PowerShell `WScript.Shell`; skipped in test/portable runs). A synchronous `rz:bootstrap` IPC lets the preload paint the loading screen with the right theme, custom photo and custom icon before the VM is ready.
5. **Startup loading screen**: before the Scratch VM is ready, the packaged `index.html` shows the branded loader injected by `patchLoading()` (`build/package-app.js`): pixel-art scenes from `build/gen-loading-art.js` as `data:` URIs, rotating facts, cycling status lines and the packager's own `#loading-inner` progress element. Its colours come from the `--rz-*` CSS variables, with the custom photo behind the gradients and the custom icon in the logo tile when set.
6. **Packaging** (`build/package-app.js`):
   - Generates backdrops, glyph costumes, app icon and the six theme icons (`assets/themes\<id>.ico` + `.png`) → writes the `.sb3` → **TurboWarp Packager** (`electron-win64`, 1280×720, autoplay, no controls) → extracts the zip → injects `engine/launcher-main.js` into `electron-main.js` and the preload bridge into `electron-preload.js` → rewrites the blank loading screen in `index.html` → copies the engine, `themes.js`, `adm-zip` and the theme icons → replaces the exe icon/version info with `resedit` → copies everything to `dist\RyZone Launcher\`.

The `.sb3` loaded together with `src/extension.js` (served at build time from a local HTTP server) is the editable source of the whole interface in TurboWarp's editor; note that the generated `.sb3` points to that throw-away localhost URL, so the packaged app bakes the extension in as a data URL instead.

### Rebuilding

```powershell
# from the project root; Node 26 is vendored in .tools, build dependencies in build\node_modules
Set-Location build
$env:NODE_PATH = 'C:\Users\AY\Documents\Default Project\build\node_modules'
& '..\.tools\node-v26.15.1-win-x64\node.exe' package-app.js
```

The build takes a couple of minutes (the Electron runtime zip is downloaded once and cached in `build\node_modules\@turbowarp\packager\.packager-cache`). Build dependencies (`build\package.json`): `@turbowarp/packager`, `adm-zip`, `@napi-rs/canvas`, `opentype.js`, `resedit`.

To preview just the static artwork, run `gen-backdrops.js` then `build-project.js` (the `.sb3` is written to `build\out\`), or open the SVGs in `build\assets\backdrop-*.svg` with a browser.

### Project layout

```
dist\RyZone Launcher\   packaged app (RyZoneLauncher.exe + resources\app\..., including assets\themes\*.ico)
src\engine\              Node engine: engine.js, mc.js, util.js, themes.js
src\electron\            launcher-main.js (Electron glue: IPC <-> engine, icons, shortcut), preload-bridge.js
src\extension.js         Scratch custom extension (ryzone blocks)
build\build-project.js   Scratch project generator (scripts, click logic, drawing procs)
build\layout.js          shared screen layout, hitboxes, text positions
build\neon-kit.js        "Red & White" SVG palette, frame, sidebar, buttons
build\neon-screens.js    home / versions / mods / packs / settings / appearance backdrops
build\neon-screens2.js   accounts / login / console backdrops
build\svgkit.js          SVG helpers (text measuring, icons)
build\gen-backdrops.js   backdrop generator (calls neon-screens*), FX costumes
build\gen-glyphs.js      glyph costume generator (opentype.js)
build\gen-icon.js        app icon + per-theme icon generator (PNG + ICO)
build\gen-loading-art.js pixel-art scenes for the startup loading screen
build\scratch-kit.js     sb3 block DSL
build\package-app.js     full build -> package -> patch -> dist pipeline
build\test-engine.js     CLI harness for the engine (basic | mods | fps | launch | ms)
build\cdp2.js            CDP driver used for automated UI tests (scenarios in build\scenarios\)
build\scenarios\appearance-tour.js  automated theme / custom background / icon / scan test
build\preview\           UI screenshots from older automated test runs (v2.0)
build\preview4\          UI screenshots from the v2.1 automated runs (ui / packs / appearance)
```

Engine harness examples (run from `build\` with `NODE_PATH` set, just like the build):

```
node test-engine.js basic
node test-engine.js mods 1.20.1
node test-engine.js fps 1.20.1
node test-engine.js launch 1.20.1 TestPlayer 20
```

It stores its test data in `build\tmp-engine-data` and never touches your real `%APPDATA%`.

---

## What was tested, and what was not

Tested end-to-end with the packaged `RyZoneLauncher.exe` (automated CDP runs, screenshots in `build\preview\` and `build\preview4\`):

- App start, Scratch pen rendering of all nine screens (red & white), live text updates from the engine, window icon/title, sidebar with 8 items.
- **Appearance** (45-check automated scenario `build\scenarios\appearance-tour.js`, screenshots in `build\preview4\appearance\`): default Red & White with no filter, opening the panel through the sidebar, clicking through all six themes (canvas filter + root CSS palette variables), background import (landscape JPEG → 1280×720, photo layer at chosen strength), strength slider preview + save, custom icon import (PNG → 256×256 PNG + 6-size ICO, old ICOs removed), panel previews, **11/11 invalid pictures rejected with clear messages** (SVG, GIF, text-as-PNG, corrupt/fake PNG, too small, blank, portrait for background, inappropriate file name; each tried as background and/or icon) leaving the current images untouched, themed loading screen with custom photo + icon on reload, persistence after restart, removing background/icon, switching back to Red & White, and the **desktop shortcut** `RyZone Launcher.lnk` (written to a temp folder via `RYZONE_DESKTOP_DIR`) being created and its `IconLocation` following `red.ico → ocean.ico → custom-icon-*.ico → ocean.ico → red.ico` (read back with `WScript.Shell`).
- Version list, filters, search via the Scratch `ask` prompt, selecting 1.20.1 / 1.20.6, snapshot selection on a fresh data directory.
- Offline account creation (including a 16-character name), account switching, top-bar account chip.
- Modrinth mod search (`sodium`) and `+ ADD` dependency-resolved install; per-version mod storage; mod thumbnails load in the overlay over the Scratch stage.
- **Resource packs**: TOP PACKS and SEARCH PACKS lists, thumbnail overlay on every row, `+ ADD` downloading the real `.zip` into `resourcepacks\`, `options.txt` `resourcePacks` / `incompatibleResourcePacks` updated while other options stay untouched, `.rz-packs.json` metadata (title/version/icon), INSTALLED list with the REMOVE button, removal deleting the `.zip` and the `options.txt` entries, manual `.zip` packs listed too, path traversal in the remove argument neutralised, version switch resetting the browser list.
- Settings: RAM −/+, preset toggle, folder button; console view with colour-coded log lines.
- Microsoft device-code sign-in screen: code request against Microsoft, code display, cancel/back navigation. **The interactive "approve in browser" step and everything after it could not be verified without a real Microsoft account that owns Minecraft** – the token polling, Xbox Live/XSTS/Minecraft services exchange and profile ownership check are implemented according to the documented flow but untested live.
- An earlier full **PLAY** run from the packaged app (v2.0 engine, same launch code): version 1.20.1, offline account, low-end preset → Fabric + optimization mods downloaded and installed, Java 17 auto-installed, the game process started with those mods loaded (confirmed in the Minecraft log: player `Steve_Test`, OpenGL initialised on Intel HD Graphics 520).
- Upgrade from the old AY Launcher data layout (43 migration checks: accounts/settings, game files, mods, worlds, runtime path remapping, safe fallback).

Not verified / known limits:

- **120 FPS is not guaranteed, and not achievable on every machine.** On an Intel i3-6006U with Intel HD Graphics 520 you should realistically expect a modest, playable frame rate (often around 30–60 FPS at low settings, varying by scene and version), not a locked 120. The preset removes a lot of CPU/GPU overhead and is the best one-click setup for weak machines, but on integrated graphics you should also keep the in-game render distance at 6–8 chunks, Graphics Fast, particles Minimal, and update GPU drivers.
- Old alpha/beta and snapshot versions are listed and handled by the engine (legacy assets, Java 8 auto-download, argument templating for old manifests), but only 1.20.1 was launched end-to-end here. Some very old versions rely on quirks that may need per-version tweaks.
- Modrinth mods are always installed for **Fabric**; Forge/NeoForge/Quilt mods are not supported, and versions without a Fabric build launch vanilla (mods ignored, with a console warning).
- Resource pack availability depends on what Modrinth hosts for the selected Minecraft version; a pack with no file for that version is reported as "NO COMPATIBLE RESOURCE PACK FILE FOUND". Thumbnails are loaded from Modrinth's CDN, so pictures need an internet connection the first time a list is shown in a session.
- Removing a pack only deletes the `.zip` and its `options.txt` entries; a world that was already saved with the pack simply falls back to vanilla/default resources next time it loads.
- Microsoft sign-in uses a public OAuth client ID (`c36a9fb6-4f2a-41ff-90bd-ae7cc92031eb`, overridable with `RYZONE_MS_CLIENT_ID`). Microsoft may change or restrict it at any time; if that happens the offline account path is unaffected.
- The launcher window itself is Electron + the Scratch VM, so it is not a featherweight process while open. It minimizes itself during play; you can also close it once Minecraft's window appears – the game keeps running.
- **Custom pictures are only technically screened, not content-moderated.** The on-device scan checks file type (PNG/JPG magic bytes only), size, resolution, decodes the picture, rejects blank/broken images, screens the file name against an obvious-word list, and re-encodes to strip metadata. It cannot tell whether a real photo is tasteful or appropriate (no offline NSFW classifier is bundled), and it does not inspect the picture's content beyond those checks. The Windows taskbar icon may only refresh after the icon is re-selected or the app is pinned again, depending on Windows' icon cache; the window, desktop shortcut and next launch use the new icon immediately.
- Theme switching on the Scratch canvas is a live `hue-rotate`/`saturate` CSS filter; the red & white base artwork is never regenerated, so photo thumbnails and the appearance panel are kept unfiltered on purpose.
- Windows only. No auto-updater, no Forge installer, no skin/cape editor, no multiplayer server list manager, no shader installer.

---

## Publishing a Release

1. Build from `build\` using the vendored Node 26 runtime (see **Rebuilding** above).
2. Confirm `dist\RyZone Launcher\RyZoneLauncher.exe` passes automated UI checks and remove any `debug.log` file from `dist\RyZone Launcher\`.
3. Upload **`dist\RyZone-Launcher-2.1.1-win64.zip`** (a clean zip of the `dist\RyZone Launcher\` folder) to GitHub Releases or your download page — users extract the zip and run `RyZoneLauncher.exe` with no installer required.
4. Optional before publishing:
   - Replace the default public Microsoft OAuth client ID with your own Azure App Registration (`RYZONE_MS_CLIENT_ID`).
   - Code-sign `RyZoneLauncher.exe` if you want to avoid Windows SmartScreen "Unknown publisher" warnings.
   - Keep `licenses.html` alongside the exe (required by Electron/Chromium open-source notices).

# RyZone Launcher Official Website

**Made by Aarav · Project Owner: Aarav**

A zero-dependency static website for **RyZone Launcher 2.1.1** (`index.html`, `styles.css`, `app.js`, `config.js`, and real packaged-app screenshots/icons inside `assets/`).

## Preview locally (with working ZIP download)

From the project root:

```powershell
& ".\.tools\node-v26.15.1-win-x64\node.exe" site\serve.js
```

Then open **http://127.0.0.1:4173** in your browser. Clicking **Download** streams `..\dist\RyZone-Launcher-2.1.1-win64.zip` (`94.95 MB`).

## Publish online (free, takes ~2 minutes)

Because the Windows zip is `94.95 MB`, host the zip on **GitHub Releases** (supports files up to 2 GB for free) and host this `site/` folder on **GitHub Pages**, **Netlify**, or **Cloudflare Pages**:

1. Create a public GitHub repository (for example `ryzone-launcher`) and push this project.
2. Create a Release tagged `v2.1.1` and upload `dist\RyZone-Launcher-2.1.1-win64.zip`.
3. Copy the direct asset download URL (`https://github.com/<you>/<repo>/releases/download/v2.1.1/RyZone-Launcher-2.1.1-win64.zip`).
4. Paste it into `downloadUrl` inside `site/config.js` (and set `repoUrl`).
5. Enable **GitHub Pages** serving the `site/` folder (or drag-and-drop the `site/` folder onto Netlify Drop / Cloudflare Pages).

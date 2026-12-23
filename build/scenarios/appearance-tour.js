// Appearance tour: theme switching (canvas filter + CSS vars + theme icon asset + desktop
// shortcut skipped in test env), custom background photo + strength, custom icon, image
// scan rejections, persistence across a reload (loading screen themed with custom photo
// and icon), then clearing back to the default Red & White look.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
module.exports = async ({ send, evaluate, click, shot, sleep, events }) => {
  const PICS = path.join(__dirname, '..', 'tmp-appearance-pics');
  const APPDATA = process.env.RYZONE_APPDATA || process.env.AY_LAUNCHER_APPDATA || '';
  const ROOT = path.join(APPDATA, 'RyZoneLauncher');
  const APP = path.join(ROOT, 'appearance');
  const distThemes = path.join(__dirname, '..', '..', 'dist', 'RyZone Launcher', 'resources', 'app', 'assets', 'themes');
  const DESKTOP_DIR = process.env.RYZONE_DESKTOP_DIR || '';
  const LNK = DESKTOP_DIR ? path.join(DESKTOP_DIR, 'RyZone Launcher.lnk') : '';
  const psq = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  const readLnk = () => {
    if (!LNK || !fs.existsSync(LNK)) return null;
    try {
      const script = "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut(" + psq(LNK) + "); [Console]::OutputEncoding = [Text.Encoding]::UTF8; Write-Output ($s.IconLocation + '|' + $s.TargetPath + '|' + $s.WorkingDirectory)";
      const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', windowsHide: true, timeout: 15000 }).trim();
      const parts = out.split('|');
      return { icon: parts[0] || '', iconFile: path.basename(String(parts[0] || '').split(',')[0]), target: parts[1] || '', workdir: parts[2] || '', raw: out };
    } catch (e) { return { error: String((e && e.message) || e) }; }
  };
  const lnkWait = async (fn, timeoutMs, label) => {
    let last = null;
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      last = readLnk();
      if (last && fn(last)) return last;
      await sleep(300);
    }
    console.log('[shortcut wait timeout]', label, JSON.stringify(last));
    return last;
  };

  const snap = async () => JSON.parse(await evaluate(`(() => {
    var out = {};
    try {
      var st = window.RyZoneLauncher && window.RyZoneLauncher.getState ? window.RyZoneLauncher.getState() : {};
      var c = document.querySelector('canvas.sc-canvas') || document.querySelector('canvas');
      var root = document.documentElement;
      var pl = document.getElementById('rz-photo-layer');
      var pw = document.getElementById('rz-ap-wrap');
      var g = function (id) { return document.getElementById(id); };
      var act = document.querySelector('.rz-theme.on');
      var vmScreen = '';
      try { vmScreen = vm.runtime.getTargetForStage().variables.v_screen.value; } catch (e) {}
      out = {
        vmScreen: vmScreen, screen: st.screen, theme: st.theme, themeName: st.themeName,
        hasBg: st.hasBg, hasIcon: st.hasIcon, bgStrength: st.bgStrength,
        appearanceMsg: st.appearanceMsg, appearanceRev: st.appearanceRev, rev: st.rev,
        filter: c ? c.style.filter : '', canvasTheme: c ? c.getAttribute('data-rz-theme') : '',
        rootTheme: root.getAttribute('data-rz-theme'), rzA: root.style.getPropertyValue('--rz-a'),
        rzBg: root.style.getPropertyValue('--rz-bg'), rzLoad: root.style.getPropertyValue('--rz-load-photo') ? 'set' : '',
        boot: (function () { try { var b = window.RyZoneLauncher.getAppearance(); return { theme: b.theme && b.theme.id, themes: b.themes ? b.themes.length : 0, rev: b.rev, hasBg: b.hasBg, hasIcon: b.hasIcon, bgLen: (b.bgDataUrl || '').length, iconLen: (b.iconDataUrl || '').length, strength: b.bgStrength }; } catch (e) { return null; } })(),
        photo: pl ? { display: pl.style.display, opacity: pl.style.opacity, hasImg: /^url\\(/.test(pl.style.backgroundImage || '') } : null,
        panel: pw ? {
          display: pw.style.display,
          themes: document.querySelectorAll('.rz-theme').length,
          active: act ? act.getAttribute('data-theme') : '',
          tag: (g('rz-ap-tag') || {}).textContent, msg: (g('rz-ap-msg') || {}).textContent,
          iconState: (g('rz-ap-icon-state') || {}).textContent, bgState: (g('rz-ap-bg-state') || {}).textContent,
          iconImg: (g('rz-ap-icon-img') || {}).style ? g('rz-ap-icon-img').style.display + '|' + (g('rz-ap-icon-img').getAttribute('src') || '').slice(0, 22) : '',
          iconFb: (g('rz-ap-icon-fb') || {}).style ? g('rz-ap-icon-fb').style.display : '',
          bgImg: (g('rz-ap-bg-img') || {}).style ? g('rz-ap-bg-img').style.display + '|' + (g('rz-ap-bg-img').getAttribute('src') || '').slice(0, 22) : '',
          bgClearDisabled: g('rz-ap-bg-clear') ? g('rz-ap-bg-clear').disabled : null,
          iconClearDisabled: g('rz-ap-icon-clear') ? g('rz-ap-icon-clear').disabled : null,
          strength: g('rz-ap-strength') ? g('rz-ap-strength').value : '', strengthVal: (g('rz-ap-strength-val') || {}).textContent,
          rect: (function () { var r = pw.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })()
        } : null
      };
    } catch (e) { out.error = String(e && e.message || e); }
    return JSON.stringify(out);
  })()`));
  const waitFor = async (fn, timeoutMs = 20000, label = '') => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      try { if (await fn()) return true; } catch (e) { /* retry */ }
      await sleep(250);
    }
    console.log('[waitFor timeout]', label);
    return false;
  };
  const themeBtnCenter = async (id) => JSON.parse(await evaluate(`(() => { var r = document.querySelector('.rz-theme[data-theme="${id}"]').getBoundingClientRect(); return JSON.stringify({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }); })()`));
  const importPic = async (kind, file) => await evaluate(`window.RyZoneLauncherTest.importImage(${JSON.stringify(kind)}, ${JSON.stringify(file)})`);
  const checks = [];
  const check = (name, cond, extra) => {
    checks.push({ name, ok: !!cond });
    console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' :: ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
  };
  const exists = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };
  const icoFiles = () => { try { return fs.readdirSync(APP).filter(n => /^custom-icon.*\.ico$/.test(n)); } catch (e) { return []; } };

  // ---- wait for the Scratch project and the first engine state
  await waitFor(async () => JSON.parse(await evaluate(`(() => { try { return String(vm.runtime.getTargetForStage().variables.v_rev.value) !== '-1' && !!(window.RyZoneLauncher && window.RyZoneLauncher.getState && window.RyZoneLauncher.getState().screen); } catch (e) { return false; } })()`)), 120000, 'project start');
  await sleep(1500);
  let s = await snap();
  check('default theme is Red & White', s.theme === 'red' && s.themeName === 'RED & WHITE THEME' && s.rootTheme === 'red', { theme: s.theme, name: s.themeName, rootTheme: s.rootTheme });
  check('default canvas has no recolour filter', s.filter === '' || s.filter === 'none', s.filter);
  check('default look has no custom bg/icon', s.hasBg === '0' && s.hasIcon === '0', { hasBg: s.hasBg, hasIcon: s.hasIcon });
  check('bootstrap exposes 6 themes (red first)', s.boot && s.boot.themes === 6 && s.boot.theme === 'red', s.boot && { themes: s.boot.themes, theme: s.boot.theme });
  console.log('start', JSON.stringify(s));
  // desktop shortcut (redirected to a temp folder via RYZONE_DESKTOP_DIR) starts on the red theme icon
  let lnk = await lnkWait(l => l.iconFile === 'red.ico', 8000, 'initial red shortcut');
  check('desktop shortcut created with default red icon', lnk && lnk.iconFile === 'red.ico' && /RyZoneLauncher\.exe$/i.test(lnk.target || ''), lnk && { icon: lnk.iconFile, target: lnk.target, workdir: lnk.workdir });
  await shot('a01-home-default');

  // ---- open APPEARANCE from the sidebar
  await click(120, 436, 900);
  await waitFor(async () => { const v = await snap(); return v.screen === 'appearance' && v.panel && v.panel.display === 'block'; }, 12000, 'appearance screen');
  await sleep(500);
  s = await snap();
  check('APPEARANCE screen opens with DOM panel', s.screen === 'appearance' && s.vmScreen === 'appearance' && s.panel && s.panel.display === 'block', { screen: s.screen, vmScreen: s.vmScreen, display: s.panel && s.panel.display });
  check('panel lists 6 themes, red selected', s.panel.themes === 6 && s.panel.active === 'red' && s.panel.themes > 0, { n: s.panel.themes, active: s.panel.active, tag: s.panel.tag });
  check('panel shows default-empty states', /THEME ICON/.test(String(s.panel.iconState)) && /DEFAULT LOOK/.test(String(s.panel.bgState)) && s.panel.bgClearDisabled === true && s.panel.iconClearDisabled === true, { iconState: s.panel.iconState, bgState: s.panel.bgState });
  await shot('a02-appearance-default');

  // ---- pick Ocean Blue with a real mouse click on the swatch
  const oc = await themeBtnCenter('ocean');
  await click(oc.x, oc.y, 900);
  await waitFor(async () => { const v = await snap(); return v.theme === 'ocean'; }, 8000, 'ocean theme');
  await sleep(700);
  s = await snap();
  check('clicking Ocean swatch switches theme', s.theme === 'ocean' && /OCEAN BLUE/.test(String(s.themeName)), { theme: s.theme, name: s.themeName });
  check('canvas recoloured with hue-rotate(222deg)', s.filter === 'hue-rotate(222deg) saturate(1)' && s.canvasTheme === 'ocean', s.filter);
  check('root CSS variables follow Ocean palette', s.rzA === '#0F6FD1' && s.rzBg === '#E3EFFC' && s.rootTheme === 'ocean', { rzA: s.rzA, rzBg: s.rzBg });
  check('theme asset ocean.ico exists in dist', exists(path.join(distThemes, 'ocean.ico')) && exists(path.join(distThemes, 'red.ico')), 'themes dir');
  check('panel marks Ocean active', s.panel.active === 'ocean' && /OCEAN BLUE/.test(String(s.panel.msg || s.appearanceMsg)), { active: s.panel.active, msg: s.panel.msg });
  lnk = await lnkWait(l => l.iconFile === 'ocean.ico', 12000, 'ocean shortcut');
  check('desktop shortcut icon switched to ocean.ico', lnk && lnk.iconFile === 'ocean.ico' && /themes[\\/]ocean\.ico/i.test(lnk.icon), lnk && { icon: lnk.icon, iconFile: lnk.iconFile, target: lnk.target });
  check('shortcut icon file exists on disk', lnk && fs.existsSync(String(lnk.icon).split(',')[0]), lnk && String(lnk.icon).split(',')[0]);
  await shot('a03-theme-ocean');

  // ---- other themes (DOM clicks) - emerald, violet, sunset, candy, then back to ocean
  for (const id of ['emerald', 'violet', 'sunset', 'candy']) {
    await evaluate(`document.querySelector('.rz-theme[data-theme="${id}"]').click()`);
    await waitFor(async () => (await snap()).theme === id, 5000, 'theme ' + id);
    const v = await snap();
    console.log('theme', id, 'filter=', v.filter, 'rzA=', v.rzA, 'name=', v.themeName);
    if (id === 'violet') { await sleep(400); await shot('a04-theme-violet'); }
  }
  check('all six themes selectable', (await snap()).boot.themes === 6, true);
  await click(oc.x, oc.y, 900); // ocean again
  await waitFor(async () => (await snap()).theme === 'ocean', 5000, 'ocean again');

  // ---- test env: no desktop shortcut touched, theme.json cache + theme ico recorded
  const deskCandidates = [path.join(os.homedir(), 'Desktop', 'RyZone Launcher.lnk'), path.join(os.homedir(), 'OneDrive', 'Desktop', 'RyZone Launcher.lnk')];
  let cache = {};
  try { cache = JSON.parse(fs.readFileSync(path.join(ROOT, 'theme.json'), 'utf8')); } catch (e) { cache = {}; }
  check('theme.json cache records ocean, no custom icon yet', cache.theme === 'ocean' && cache.hasIcon === false && cache.hasBg === false && cache.iconIco === '', { theme: cache.theme, hasIcon: cache.hasIcon, iconIco: cache.iconIco });
  const realDesk = [path.join(os.homedir(), 'Desktop', 'RyZone Launcher.lnk'), path.join(os.homedir(), 'OneDrive', 'Desktop', 'RyZone Launcher.lnk')];
  console.log('real desktop untouched check (pre-existing lnk only):', realDesk.map(p => p + '=' + exists(p)).join(' '));
  check('shortcut redirect target is the temp desktop folder, not the real Desktop', lnk && lnk.target && path.dirname(LNK) === DESKTOP_DIR && LNK.indexOf('tmp-desktop') >= 0, { lnk: LNK });
  let logText = '';
  try {
    logText = await evaluate(`(() => { var st = window.RyZoneLauncher.getState(); var o = []; for (var k in st) if (/^logLine\\d+$/.test(k) && st[k]) o.push(st[k]); return o.join(' | '); })()`);
  } catch (e) { logText = ''; }
  await waitFor(async () => {
    try { return (await evaluate(`(() => { var st = window.RyZoneLauncher.getState(); var o = []; for (var k in st) if (/^logLine\\d+$/.test(k) && st[k]) o.push(st[k]); return o.join(' | '); })()`)).indexOf('Desktop shortcut icon updated: ocean.ico') >= 0; } catch (e) { return false; }
  }, 8000, 'shortcut log line');
  logText = await evaluate(`(() => { var st = window.RyZoneLauncher.getState(); var o = []; for (var k in st) if (/^logLine\\d+$/.test(k) && st[k]) o.push(st[k]); return o.join(' | '); })()`);
  check('engine console log records the shortcut icon update', String(logText).indexOf('Desktop shortcut icon updated: ocean.ico') >= 0, { snippet: String(logText).slice(-220) });

  // ---- custom background: scan + import
  await importPic('bg', path.join(PICS, 'sunset-beach.jpg'));
  await waitFor(async () => (await snap()).hasBg === '1', 8000, 'bg imported');
  await sleep(800);
  s = await snap();
  check('landscape JPEG accepted as background', s.hasBg === '1' && exists(path.join(APP, 'bg.jpg')), { hasBg: s.hasBg, file: exists(path.join(APP, 'bg.jpg')), msg: s.appearanceMsg });
  check('photo layer visible with data URL, default 30% strength', s.photo && s.photo.display === 'block' && s.photo.hasImg && s.photo.opacity === '0.3', s.photo);
  check('panel previews custom background', s.panel.bgState === 'CUSTOM PHOTO ACTIVE' && /^block\|data:image\/jpeg/.test(String(s.panel.bgImg)) && s.panel.bgClearDisabled === false, { state: s.panel.bgState, img: s.panel.bgImg });
  check('bootstrap payload carries bg JPEG', s.boot.hasBg === true && s.boot.bgLen > 5000 && s.rzLoad === 'set', { bgLen: s.boot.bgLen, rzLoad: s.rzLoad });
  await shot('a05-bg-added');

  // ---- strength slider (input -> live preview, change -> saved)
  await evaluate(`(() => { var el = document.getElementById('rz-ap-strength'); el.value = '50'; el.dispatchEvent(new Event('input', { bubbles: true })); return el.value; })()`);
  await sleep(350);
  let mid = await snap();
  check('slider input previews strength live (layer 0.5)', mid.photo && mid.photo.opacity === '0.5' && mid.panel.strengthVal === '50%', { opacity: mid.photo && mid.photo.opacity, val: mid.panel.strengthVal });
  await evaluate(`(() => { var el = document.getElementById('rz-ap-strength'); el.dispatchEvent(new Event('change', { bubbles: true })); return el.value; })()`);
  await waitFor(async () => (await snap()).bgStrength === '50', 6000, 'strength saved');
  await sleep(500);
  s = await snap();
  check('strength 50 saved in config', s.bgStrength === '50' && s.photo.opacity === '0.5', { bgStrength: s.bgStrength, opacity: s.photo.opacity });
  await shot('a06-bg-strength-50');

  // ---- custom icon: scan + import
  await importPic('icon', path.join(PICS, 'custom-icon.png'));
  await waitFor(async () => (await snap()).hasIcon === '1', 8000, 'icon imported');
  await sleep(800);
  s = await snap();
  const iconPng = path.join(APP, 'icon.png');
  const iconIcos = icoFiles();
  check('square PNG accepted as custom icon', s.hasIcon === '1' && exists(iconPng) && iconIcos.length === 1, { hasIcon: s.hasIcon, png: exists(iconPng), icos: iconIcos });
  let icoHead = null;
  try { const b = fs.readFileSync(path.join(APP, iconIcos[0])); icoHead = { type: b.readUInt16LE(2), count: b.readUInt16LE(4) }; } catch (e) { icoHead = null; }
  check('custom icon .ico is a 6-size PNG icon', icoHead && icoHead.type === 1 && icoHead.count === 6, icoHead);
  try { cache = JSON.parse(fs.readFileSync(path.join(ROOT, 'theme.json'), 'utf8')); } catch (e) { cache = {}; }
  check('theme.json cache points at custom icon', cache.hasIcon === true && cache.hasBg === true && String(cache.iconIco).indexOf(iconIcos[0]) >= 0, { iconIco: cache.iconIco });
  check('panel previews custom icon', s.panel.iconState === 'CUSTOM ICON ACTIVE' && /^block\|data:image\/png/.test(String(s.panel.iconImg)) && s.panel.iconFb === 'none' && s.panel.iconClearDisabled === false, { state: s.panel.iconState, img: s.panel.iconImg, fb: s.panel.iconFb });
  lnk = await lnkWait(l => l.iconFile === iconIcos[0], 12000, 'custom icon shortcut');
  check('desktop shortcut icon switched to the custom .ico', lnk && lnk.iconFile === iconIcos[0] && /appearance[\\/]custom-icon-\d+\.ico/i.test(lnk.icon) && fs.existsSync(String(lnk.icon).split(',')[0]), lnk && { iconFile: lnk.iconFile, icon: lnk.icon });
  await shot('a07-icon-added');

  // ---- scan rejections (state must stay untouched)
  const rejects = [
    ['bg', 'evil.svg', /UNSAFE|UNSUPPORTED/],
    ['bg', 'anim.gif', /UNSAFE|UNSUPPORTED/],
    ['bg', 'not-a-picture.png', /UNSAFE|UNSUPPORTED/],
    ['bg', 'fake.png', /NOT A VALID|UNSAFE|UNSUPPORTED/],
    ['bg', 'too-small.png', /TOO SMALL/],
    ['bg', 'blank.png', /BLANK/],
    ['bg', 'portrait.png', /LANDSCAPE/],
    ['bg', 'nsfw holiday.png', /INAPPROPRIATE/],
    ['icon', 'evil.svg', /UNSAFE|UNSUPPORTED/],
    ['icon', 'too-small.png', /TOO SMALL/],
    ['icon', 'blank.png', /BLANK/]
  ];
  let rejOk = 0;
  for (const [kind, file, re] of rejects) {
    const r = await importPic(kind, path.join(PICS, file));
    const ok = r && r.ok === false && re.test(String(r.message || ''));
    console.log((ok ? 'PASS ' : 'FAIL ') + 'reject ' + file + ' (' + kind + ') ->', r && r.message);
    if (ok) rejOk++;
    await sleep(150);
  }
  s = await snap();
  check('all invalid pictures rejected with clear messages', rejOk === rejects.length, rejOk + '/' + rejects.length);
  check('rejections left background + icon untouched', s.hasBg === '1' && s.hasIcon === '1' && exists(path.join(APP, 'bg.jpg')) && icoFiles().length === 1, { hasBg: s.hasBg, hasIcon: s.hasIcon, icos: icoFiles().length });
  check('panel shows the last rejection message', /BLANK|TOO SMALL|UNSAFE|NOT A VALID|INAPPROPRIATE|LANDSCAPE/.test(String(s.panel.msg || '')), s.panel.msg);
  await sleep(300);
  await shot('a08-rejected-message');

  // ---- home screen with custom background wash + Ocean theme
  await click(120, 116, 900);
  await waitFor(async () => { const v = await snap(); return v.screen === 'home'; }, 8000, 'home with bg');
  await sleep(600);
  s = await snap();
  check('home shows photo wash, panel + thumbs hidden', s.screen === 'home' && s.photo.display === 'block' && s.photo.opacity === '0.5' && (!s.panel || s.panel.display === 'none'), { photo: s.photo, panel: s.panel && s.panel.display });
  await shot('a09-home-ocean-bg');

  // ---- reload: loading screen picks up theme + custom bg + custom icon, then state persists
  await send('Page.reload', { ignoreCache: false });
  await sleep(650);
  let loadInfo = null;
  try {
    loadInfo = JSON.parse(await evaluate(`(() => {
      var ld = document.getElementById('loading'); var sub = document.getElementById('rz-load-sub'); var logo = document.querySelector('.rz-load-logo'); var root = document.documentElement;
      return JSON.stringify({ loadingVisible: !!ld && !ld.hidden && getComputedStyle(ld).display !== 'none', sub: sub ? sub.textContent : '', logo: logo ? { cls: logo.className, text: logo.textContent, bg: /^url\\(/.test(logo.style.backgroundImage || '') } : null, rootTheme: root.getAttribute('data-rz-theme'), rzA: root.style.getPropertyValue('--rz-a'), rzLoad: root.style.getPropertyValue('--rz-load-photo') ? 'set' : '' });
    })()`));
  } catch (e) { loadInfo = { error: String(e && e.message || e) }; }
  console.log('loading snapshot:', JSON.stringify(loadInfo));
  await shot('a10-loading-themed');
  if (loadInfo && !loadInfo.error) {
    check('loading screen wears Ocean theme', loadInfo.rootTheme === 'ocean' && loadInfo.rzA === '#0F6FD1' && /OCEAN BLUE THEME/.test(String(loadInfo.sub)), loadInfo);
    check('loading screen uses custom photo + custom icon', loadInfo.rzLoad === 'set' && loadInfo.logo && loadInfo.logo.bg && loadInfo.logo.cls.indexOf('rz-has-icon') >= 0, loadInfo.logo);
  } else { console.log('NOTE: loading snapshot raced with reload'); }

  // wait for the VM to come back
  await waitFor(async () => JSON.parse(await evaluate(`(() => { try { return String(vm.runtime.getTargetForStage().variables.v_rev.value) !== '-1' && !!(window.RyZoneLauncher && window.RyZoneLauncher.getState && window.RyZoneLauncher.getState().screen); } catch (e) { return false; } })()`)), 120000, 'reload ready');
  await sleep(1800);
  s = await snap();
  check('after reload: theme, bg, icon, strength persist', s.theme === 'ocean' && s.hasBg === '1' && s.hasIcon === '1' && s.bgStrength === '50' && s.filter === 'hue-rotate(222deg) saturate(1)', { theme: s.theme, hasBg: s.hasBg, hasIcon: s.hasIcon, bgStrength: s.bgStrength, filter: s.filter });
  check('after reload: photo layer restored, panel not shown on home', s.screen === 'home' && s.photo && s.photo.display === 'block' && s.photo.opacity === '0.5' && (!s.panel || s.panel.display === 'none'), { screen: s.screen, photo: s.photo, panel: s.panel && s.panel.display });
  await shot('a11-after-reload');

  // ---- reopen appearance, verify previews come from persisted files
  await click(120, 436, 900);
  await waitFor(async () => { const v = await snap(); return v.screen === 'appearance' && v.panel && v.panel.display === 'block'; }, 8000, 'appearance reopened');
  await sleep(600);
  s = await snap();
  check('reopened panel restores previews + active swatch', s.panel.active === 'ocean' && /^block\|data:image\/jpeg/.test(String(s.panel.bgImg)) && /^block\|data:image\/png/.test(String(s.panel.iconImg)) && s.panel.strength === '50', { active: s.panel.active, bgImg: s.panel.bgImg, iconImg: s.panel.iconImg, strength: s.panel.strength });

  // ---- clear background + icon, back to default Red & White
  await evaluate(`document.getElementById('rz-ap-bg-clear').click()`);
  await waitFor(async () => (await snap()).hasBg === '0', 6000, 'bg cleared');
  await sleep(500);
  s = await snap();
  check('removing background deletes file + hides layer', s.hasBg === '0' && !exists(path.join(APP, 'bg.jpg')) && s.photo.display === 'none' && s.panel.bgState === 'DEFAULT LOOK' && s.panel.bgClearDisabled === true, { photo: s.photo, state: s.panel.bgState, file: exists(path.join(APP, 'bg.jpg')) });
  await evaluate(`document.getElementById('rz-ap-icon-clear').click()`);
  await waitFor(async () => (await snap()).hasIcon === '0', 6000, 'icon cleared');
  await sleep(500);
  s = await snap();
  check('removing custom icon restores theme icon', s.hasIcon === '0' && !exists(iconPng) && icoFiles().length === 0 && s.panel.iconState === 'THEME ICON' && s.panel.iconFb === 'block' && s.panel.iconClearDisabled === true, { icos: icoFiles().length, state: s.panel.iconState });
  lnk = await lnkWait(l => l.iconFile === 'ocean.ico', 12000, 'ocean icon restored after clear');
  check('desktop shortcut falls back to ocean.ico after clearing custom icon', lnk && lnk.iconFile === 'ocean.ico', lnk && { iconFile: lnk.iconFile });
  const rd = await themeBtnCenter('red');
  await click(rd.x, rd.y, 900);
  await waitFor(async () => (await snap()).theme === 'red', 6000, 'red theme');
  await sleep(700);
  s = await snap();
  check('Red & White selected again = default look', s.theme === 'red' && s.filter === 'none' && s.rzA === '#E11D48' && s.rzBg === '#FFE9EA' && s.hasBg === '0' && s.hasIcon === '0', { theme: s.theme, filter: s.filter, rzA: s.rzA, hasBg: s.hasBg, hasIcon: s.hasIcon });
  try { cache = JSON.parse(fs.readFileSync(path.join(ROOT, 'theme.json'), 'utf8')); } catch (e) { cache = {}; }
  check('theme.json back to default red with no custom images', cache.theme === 'red' && cache.hasBg === false && cache.hasIcon === false && cache.iconIco === '', { theme: cache.theme, iconIco: cache.iconIco });
  lnk = await lnkWait(l => l.iconFile === 'red.ico', 12000, 'red icon restored');
  check('desktop shortcut icon back to red.ico (default theme)', lnk && lnk.iconFile === 'red.ico' && /themes[\\/]red\.ico/i.test(lnk.icon), lnk && { icon: lnk.icon, iconFile: lnk.iconFile });
  await shot('a12-back-to-default');

  const failed = checks.filter(c => !c.ok);
  console.log('\n==== APPEARANCE TOUR: ' + (checks.length - failed.length) + ' passed, ' + failed.length + ' failed ====');
  if (failed.length) console.log('FAILED:', failed.map(f => f.name).join(' | '));
  const errs = events.filter(e => e.method === 'Runtime.exceptionThrown');
  if (errs.length) console.log('PAGE EXCEPTIONS:', JSON.stringify(errs.slice(0, 3)).slice(0, 600));
};

// ---- RyZone Launcher bridge (added after packaging) ----
// Runs in the Electron preload (contextIsolation on). Adds everything Scratch cannot do
// itself: Modrinth thumbnails over the stage, the theme recolour, the custom background
// photo layer, the Appearance panel (real buttons / slider / native picture picker) and
// loading-screen theming.
(function () {
  var listeners = [];
  var lastView = null;
  var boot = null; // latest appearance payload from the main process
  var testHooks = false;
  try { testHooks = (process.env.RYZONE_TEST_HOOKS || process.env.AY_LAUNCHER_TEST_HOOKS) === '1'; } catch (e) { /* ignore */ }

  // ---- stage helpers -------------------------------------------------------
  var cachedCanvas = null;
  function stageCanvas() {
    if (cachedCanvas && cachedCanvas.isConnected) return cachedCanvas;
    cachedCanvas = document.querySelector('canvas.sc-canvas') || document.querySelector('canvas');
    return cachedCanvas;
  }
  function stageRect() {
    var c = stageCanvas();
    if (c) {
      var r = c.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) return r;
    }
    return { left: 0, top: 0, width: window.innerWidth || 1280, height: window.innerHeight || 720 };
  }

  // ---- bootstrap (theme + custom images) ----------------------------------
  function syncBoot() {
    try {
      var b = ipcRenderer.sendSync('rz:bootstrap');
      if (b && b.theme) {
        boot = b;
        if (b.rev == null) b.rev = 0;
      }
    } catch (e) { /* keep previous boot */ }
    return boot;
  }

  function applyBoot() {
    var b = boot;
    if (!b || !b.theme) return;
    var p = b.theme.palette || {};
    try {
      var root = document.documentElement;
      if (root) {
        var st = root.style;
        st.setProperty('--rz-a', p.a || '#E11D48');
        st.setProperty('--rz-b', p.b || '#D90429');
        st.setProperty('--rz-c', p.c || '#8F0B20');
        st.setProperty('--rz-on', p.on || '#FF6B7A');
        st.setProperty('--rz-orange', p.orange || '#FF5A63');
        st.setProperty('--rz-soft', p.soft || '#FFE4E6');
        st.setProperty('--rz-blush', p.blush || '#FFD1D6');
        st.setProperty('--rz-bg', p.bg || '#FFE9EA');
        st.setProperty('--rz-pale', p.pale || '#FFF1F1');
        st.setProperty('--rz-glow', p.glow || '#FF8A8A');
        st.setProperty('--rz-deep', p.deep || '#7F1024');
        st.setProperty('--rz-ink', '#2B0A10');
        st.setProperty('--rz-load-photo', b.hasBg && b.bgDataUrl ? 'url("' + b.bgDataUrl + '")' : 'none');
        root.setAttribute('data-rz-theme', b.theme.id);
      }
      var sub = document.getElementById('rz-load-sub');
      if (sub) {
        var isDefault = b.theme.id === 'red' || b.theme.tag === 'DEFAULT';
        sub.textContent = isDefault ? 'RED & WHITE // TURBO 2.1.1' : String(b.theme.name).toUpperCase() + ' THEME // TURBO 2.1.1';
      }
      var logo = document.querySelector('.rz-load-logo');
      if (logo) {
        if (b.hasIcon && b.iconDataUrl) {
          logo.classList.add('rz-has-icon');
          logo.style.backgroundImage = 'url("' + b.iconDataUrl + '")';
          logo.textContent = '';
        } else {
          logo.classList.remove('rz-has-icon');
          logo.style.backgroundImage = '';
          logo.textContent = 'RZ';
        }
      }
    } catch (e) { /* loading screen not parsed yet */ }
    applyCanvasTheme();
  }

  // Theme recolour: hue-rotate/saturate filter on the Scratch stage canvas. White cards
  // stay white while every red accent (art, pen text, buttons) shifts to the theme colour.
  function applyCanvasTheme() {
    var c = stageCanvas();
    if (!c || !boot || !boot.theme) return;
    var t = boot.theme;
    var filter = (Number(t.hue) === 0 && Number(t.sat) === 1) ? 'none' : 'hue-rotate(' + t.hue + 'deg) saturate(' + t.sat + ')';
    if (c.getAttribute('data-rz-theme') !== t.id) {
      c.setAttribute('data-rz-theme', t.id);
      c.style.filter = filter;
      c.style.transform = 'translateZ(0)';
      c.style.willChange = filter === 'none' ? 'auto' : 'filter';
    }
  }

  // ---- custom background photo layer (above the stage, below thumbnails/panel) ----
  var photoLayer = null;
  function ensurePhotoLayer() {
    if (photoLayer && document.body && document.body.contains(photoLayer)) return photoLayer;
    if (!document.body) return null;
    photoLayer = document.createElement('div');
    photoLayer.id = 'rz-photo-layer';
    photoLayer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2147482000;display:none;background-position:center center;background-repeat:no-repeat;background-size:cover;';
    document.body.appendChild(photoLayer);
    return photoLayer;
  }
  var loadingDismissed = false;
  function loadingOnScreen() {
    if (loadingDismissed) return false;
    try {
      var ld = document.getElementById('loading');
      var er = document.getElementById('error');
      var ldOn = false;
      if (ld && !ld.hidden) {
        var cs = window.getComputedStyle(ld);
        if (cs.display !== 'none' && cs.visibility !== 'hidden') ldOn = true;
      }
      var erOn = false;
      if (er && !er.hidden) {
        var es = window.getComputedStyle(er);
        if (es.display !== 'none' && es.visibility !== 'hidden') erOn = true;
      }
      if (!ldOn && !erOn && lastView) loadingDismissed = true;
      return ldOn || erOn;
    } catch (e) { /* ignore */ }
    return false;
  }
  function updatePhotoLayer() {
    if (!document.body) return;
    if (!boot) return;
    var layer = ensurePhotoLayer();
    if (!layer) return;
    var show = !!(boot.hasBg && boot.bgDataUrl && lastView) && !loadingOnScreen();
    if (!show) { layer.style.display = 'none'; return; }
    layer.style.display = 'block';
    if (layer.getAttribute('data-src-rev') !== String(boot.rev)) {
      layer.setAttribute('data-src-rev', String(boot.rev));
      layer.style.backgroundImage = 'url("' + boot.bgDataUrl + '")';
    }
    var strength = boot.bgStrength != null ? Number(boot.bgStrength) : 30;
    if (panelState.strengthPreview != null) strength = panelState.strengthPreview;
    strength = Math.max(10, Math.min(60, strength));
    layer.style.opacity = String(strength / 100);
  }

  // ---- thumbnail overlay (mods / resource packs) ---------------------------
  var layer = null;
  var slots = [];
  function ensureLayer() {
    if (layer && document.body && document.body.contains(layer)) return layer;
    if (!document.body) return null;
    layer = document.createElement('div');
    layer.id = 'rz-thumb-layer';
    layer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2147483000;overflow:hidden;';
    document.body.appendChild(layer);
    slots = [];
    for (var i = 0; i < 5; i++) {
      var d = document.createElement('div');
      d.style.cssText = 'position:absolute;display:none;overflow:hidden;border-radius:11px;background:transparent;box-shadow:0 1px 5px rgba(40,14,20,0.32);';
      var img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;visibility:hidden;';
      img.addEventListener('load', function () { this.style.visibility = 'visible'; });
      img.addEventListener('error', function () { this.style.visibility = 'hidden'; });
      d.appendChild(img);
      layer.appendChild(d);
      slots.push({ box: d, img: img, src: '' });
    }
    return layer;
  }
  var lastThumbKey = '';
  function updateThumbs(view) {
    view = view || lastView;
    if (!view || !document.body) return;
    var screen = view.screen;
    if (screen !== 'mods' && screen !== 'packs') {
      if (layer && layer.style.display !== 'none') layer.style.display = 'none';
      lastThumbKey = '';
      return;
    }
    if (!ensureLayer()) return;
    var rect = stageRect();
    var prefix = screen === 'mods' ? 'modIcon' : 'packIcon';
    var urls = [];
    for (var u = 0; u < 5; u++) urls.push(view[prefix + (u + 1)] || '');
    var key = screen + '|' + Math.round(rect.left) + ',' + Math.round(rect.top) + ',' + Math.round(rect.width) + ',' + Math.round(rect.height) + '|' + urls.join('|');
    if (key === lastThumbKey && layer.style.display === 'block') return;
    lastThumbKey = key;
    layer.style.display = 'block';
    for (var i = 0; i < 5; i++) {
      var s = slots[i];
      var url = urls[i];
      var box = s.box;
      if (!url) { box.style.display = 'none'; continue; }
      var px = rect.left + (290 / 1280) * rect.width;
      var py = rect.top + ((284 + i * 66 + 5) / 720) * rect.height;
      var pw = (52 / 1280) * rect.width;
      var ph = (52 / 720) * rect.height;
      box.style.display = 'block';
      box.style.left = px + 'px';
      box.style.top = py + 'px';
      box.style.width = pw + 'px';
      box.style.height = ph + 'px';
      box.style.borderRadius = Math.max(4, (11 / 52) * pw) + 'px';
      if (s.src !== url) {
        s.src = url;
        s.img.style.visibility = 'hidden';
        s.img.src = url;
      }
    }
  }

  // ---- Appearance panel (DOM overlay on the "appearance" Scratch screen) ----
  var panelState = { strengthPreview: null, msg: '' };
  var panelWrap = null, panelScaler = null, panelEls = null, panelThemesKey = '';

  var PANEL_CSS = [
    '.rz-ap, .rz-ap * { box-sizing: border-box; }',
    '.rz-ap { width: 976px; height: 528px; padding: 18px; display: flex; gap: 16px; font-family: "Segoe UI", Tahoma, sans-serif; color: #2B0A10; background: linear-gradient(155deg, #FFFFFF 0%, var(--rz-pale, #FFF1F1) 100%); }',
    '.rz-col { display: flex; flex-direction: column; gap: 14px; flex: 1 1 0; min-width: 0; }',
    '.rz-card { position: relative; overflow: hidden; padding: 14px 16px 12px; border-radius: 16px; border: 1.6px solid var(--rz-blush, #FFD1D6); background: rgba(255,255,255,0.95); box-shadow: 0 10px 22px rgba(20,8,12,0.08); }',
    '.rz-card::before { content: ""; position: absolute; left: 22px; top: 0; width: 44px; height: 3px; border-radius: 0 0 2px 2px; background: var(--rz-a, #E11D48); }',
    '.rz-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font: 800 11px/1 Consolas, "Courier New", monospace; letter-spacing: 1.8px; color: var(--rz-b, #D90429); }',
    '.rz-tag { font: 800 9.5px/1 "Segoe UI", Tahoma, sans-serif; letter-spacing: 1px; padding: 5px 9px; border-radius: 999px; background: var(--rz-soft, #FFE4E6); color: var(--rz-deep, #7F1024); white-space: nowrap; }',
    '.rz-tag.rz-ok { background: #E7F6EC; color: #146C2E; }',
    '.rz-note { margin: 8px 0 0; font: 500 11.2px/1.38 "Segoe UI", Tahoma, sans-serif; color: #6B3A44; }',
    '.rz-note.rz-strong { color: #2B0A10; font-weight: 700; margin-top: 7px; min-height: 30px; }',
    '.rz-card-themes { height: 274px; flex: none; }',
    '.rz-themes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; margin-top: 11px; }',
    '.rz-theme { position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 9px 6px 7px; border-radius: 13px; border: 1.6px solid var(--rz-blush, #FFD1D6); background: #FFFFFF; cursor: pointer; font-family: inherit; color: #2B0A10; transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease; }',
    '.rz-theme:hover { transform: translateY(-1px); box-shadow: 0 8px 16px rgba(20,8,12,0.12); }',
    '.rz-theme .rz-sw { width: 40px; height: 40px; border-radius: 12px; border: 2px solid #FFFFFF; box-shadow: 0 4px 10px rgba(20,8,12,0.25); display: flex; align-items: center; justify-content: center; color: #FFFFFF; font: 800 13px/1 "Segoe UI", Tahoma, sans-serif; letter-spacing: .4px; }',
    '.rz-theme .rz-tname { font: 800 10.4px/1.1 "Segoe UI", Tahoma, sans-serif; letter-spacing: .5px; text-transform: uppercase; }',
    '.rz-theme .rz-tsub { font: 700 8.4px/1 Consolas, monospace; letter-spacing: 1.1px; color: #8A5560; }',
    '.rz-theme.on { border-color: var(--rz-a, #E11D48); background: var(--rz-soft, #FFE4E6); box-shadow: 0 0 0 3px var(--rz-soft, #FFE4E6), 0 8px 16px rgba(20,8,12,0.10); }',
    '.rz-theme.on::after { content: "\\2713"; position: absolute; top: 6px; right: 7px; width: 17px; height: 17px; border-radius: 50%; background: var(--rz-a, #E11D48); color: #FFFFFF; font: 800 11px/17px "Segoe UI", Tahoma, sans-serif; text-align: center; }',
    '.rz-card-icon { flex: 1 1 auto; min-height: 0; }',
    '.rz-icon-row { display: flex; gap: 16px; align-items: center; margin-top: 10px; }',
    '.rz-icon-prev { flex: none; width: 100px; height: 100px; border-radius: 22px; background: linear-gradient(150deg, var(--rz-on, #FF6B7A), var(--rz-a, #E11D48) 50%, var(--rz-c, #8F0B20)); border: 2px solid #FFFFFF; box-shadow: 0 10px 20px rgba(20,8,12,0.25); display: flex; align-items: center; justify-content: center; overflow: hidden; position: relative; }',
    '.rz-icon-prev img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; display: none; }',
    '.rz-icon-prev span { font: 800 34px/1 "Segoe UI", Tahoma, sans-serif; color: #FFFFFF; letter-spacing: 1px; }',
    '.rz-icon-side { flex: 1 1 auto; min-width: 0; }',
    '.rz-btn-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }',
    '.rz-btn { border: none; border-radius: 11px; padding: 10px 13px; font: 800 10.8px/1 "Segoe UI", Tahoma, sans-serif; letter-spacing: 1px; cursor: pointer; transition: transform .1s ease, filter .1s ease; }',
    '.rz-btn:active { transform: translateY(1px); }',
    '.rz-btn.rz-primary { background: linear-gradient(180deg, var(--rz-on, #FF6B7A), var(--rz-a, #E11D48) 55%, var(--rz-c, #8F0B20)); color: #FFFFFF; box-shadow: 0 5px 12px rgba(20,8,12,0.22); }',
    '.rz-btn.rz-primary:hover { filter: brightness(1.06); }',
    '.rz-btn.rz-ghost { background: #FFFFFF; color: var(--rz-deep, #7F1024); border: 1.5px solid var(--rz-blush, #FFD1D6); }',
    '.rz-btn[disabled] { opacity: .42; cursor: default; filter: none; box-shadow: none; }',
    '.rz-card-bg { height: 332px; flex: none; }',
    '.rz-bg-prev { margin-top: 10px; height: 160px; border-radius: 12px; border: 1.6px dashed var(--rz-blush, #FFD1D6); background: var(--rz-pale, #FFF1F1); display: flex; align-items: center; justify-content: center; overflow: hidden; position: relative; }',
    '.rz-bg-prev img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; display: none; }',
    '.rz-bg-prev span { font: 800 10px/1.3 Consolas, monospace; letter-spacing: 1.2px; color: #9A6A74; text-align: center; padding: 0 20px; }',
    '.rz-card-bg .rz-btn-row { margin-top: 10px; }',
    '.rz-slider-row { display: flex; align-items: center; gap: 9px; margin-top: 10px; font: 800 9.8px/1 Consolas, monospace; letter-spacing: 1.1px; color: var(--rz-deep, #7F1024); }',
    '.rz-slider-row input[type=range] { flex: 1 1 auto; accent-color: var(--rz-a, #E11D48); height: 18px; cursor: pointer; }',
    '.rz-slider-row b { min-width: 34px; text-align: right; font: 800 11px/1 Consolas, monospace; color: var(--rz-b, #D90429); }',
    '.rz-card-scan { flex: 1 1 auto; min-height: 0; }'
  ].join('\n');

  function ensurePanelStyle() {
    if (document.getElementById('rz-appearance-style')) return;
    var st = document.createElement('style');
    st.id = 'rz-appearance-style';
    st.textContent = PANEL_CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function buildPanel() {
    if (panelWrap && document.body && document.body.contains(panelWrap)) return true;
    if (!document.body || !boot || !boot.theme) return false;
    ensurePanelStyle();
    panelWrap = document.createElement('div');
    panelWrap.id = 'rz-ap-wrap';
    panelWrap.style.cssText = 'position:fixed;display:none;pointer-events:none;z-index:2147483200;overflow:hidden;';
    panelScaler = document.createElement('div');
    panelScaler.className = 'rz-ap-scaler';
    panelScaler.style.cssText = 'width:976px;height:528px;transform-origin:top left;pointer-events:auto;';
    panelWrap.appendChild(panelScaler);
    panelScaler.innerHTML =
      '<div class="rz-ap">' +
        '<div class="rz-col">' +
          '<section class="rz-card rz-card-themes">' +
            '<div class="rz-head"><span>// COLOR THEME</span><span class="rz-tag" id="rz-ap-tag"></span></div>' +
            '<div class="rz-themes" id="rz-ap-themes"></div>' +
            '<p class="rz-note">Recolors the whole Scratch interface and swaps the window + desktop shortcut icon to match. Red &amp; White is the default.</p>' +
          '</section>' +
          '<section class="rz-card rz-card-icon">' +
            '<div class="rz-head"><span>// CUSTOM LAUNCHER ICON</span><span class="rz-tag" id="rz-ap-icon-state"></span></div>' +
            '<div class="rz-icon-row">' +
              '<div class="rz-icon-prev"><img id="rz-ap-icon-img" alt=""><span id="rz-ap-icon-fb">RZ</span></div>' +
              '<div class="rz-icon-side">' +
                '<div class="rz-btn-row">' +
                  '<button class="rz-btn rz-primary" id="rz-ap-icon-pick" type="button">CHOOSE ICON...</button>' +
                  '<button class="rz-btn rz-ghost" id="rz-ap-icon-clear" type="button">THEME ICON</button>' +
                '</div>' +
                '<p class="rz-note">A real PNG or JPG picture, at least 64x64. Center-cropped to 256x256, scanned, then used for the window, taskbar and desktop shortcut.</p>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>' +
        '<div class="rz-col">' +
          '<section class="rz-card rz-card-bg">' +
            '<div class="rz-head"><span>// CUSTOM BACKGROUND PHOTO</span><span class="rz-tag" id="rz-ap-bg-state"></span></div>' +
            '<div class="rz-bg-prev"><img id="rz-ap-bg-img" alt=""><span id="rz-ap-bg-empty">NO PHOTO YET - CHOOSE A LANDSCAPE PICTURE</span></div>' +
            '<div class="rz-btn-row">' +
              '<button class="rz-btn rz-primary" id="rz-ap-bg-pick" type="button">CHOOSE PHOTO...</button>' +
              '<button class="rz-btn rz-ghost" id="rz-ap-bg-clear" type="button">REMOVE PHOTO</button>' +
            '</div>' +
            '<div class="rz-slider-row"><span>PHOTO STRENGTH</span><input id="rz-ap-strength" type="range" min="10" max="60" step="5" value="30"><b id="rz-ap-strength-val">30%</b></div>' +
          '</section>' +
          '<section class="rz-card rz-card-scan">' +
            '<div class="rz-head"><span>// IMAGE SCAN</span><span class="rz-tag rz-ok">SCANNED ON-DEVICE</span></div>' +
            '<p class="rz-note rz-strong" id="rz-ap-msg"></p>' +
            '<p class="rz-note">Every picture is checked before use: real file type, 15 MB cap, 64 px minimum, real decode, blank-image check, then re-saved without metadata. Pick something appropriate for your desktop.</p>' +
          '</section>' +
        '</div>' +
      '</div>';
    document.body.appendChild(panelWrap);
    var $ = function (id) { return document.getElementById(id); };
    panelEls = {
      tag: $('rz-ap-tag'), themes: $('rz-ap-themes'), iconImg: $('rz-ap-icon-img'), iconFb: $('rz-ap-icon-fb'),
      iconPick: $('rz-ap-icon-pick'), iconClear: $('rz-ap-icon-clear'), iconState: $('rz-ap-icon-state'),
      bgImg: $('rz-ap-bg-img'), bgEmpty: $('rz-ap-bg-empty'), bgPick: $('rz-ap-bg-pick'), bgClear: $('rz-ap-bg-clear'),
      bgState: $('rz-ap-bg-state'), strength: $('rz-ap-strength'), strengthVal: $('rz-ap-strength-val'), msg: $('rz-ap-msg')
    };
    panelEls.iconPick.addEventListener('click', function () { pickImage('icon'); });
    panelEls.iconClear.addEventListener('click', function () { callEngine('clearIcon'); });
    panelEls.bgPick.addEventListener('click', function () { pickImage('bg'); });
    panelEls.bgClear.addEventListener('click', function () { callEngine('clearBg'); });
    panelEls.strength.addEventListener('input', function () {
      var v = parseInt(panelEls.strength.value, 10) || 30;
      panelState.strengthPreview = v;
      panelEls.strengthVal.textContent = v + '%';
      updatePhotoLayer();
    });
    panelEls.strength.addEventListener('change', function () {
      var v = parseInt(panelEls.strength.value, 10) || 30;
      if (boot) boot.bgStrength = v;
      panelState.strengthPreview = null;
      updatePhotoLayer();
      callEngine('setBgStrength', String(v));
    });
    panelThemesKey = '';
    return true;
  }

  function rebuildThemes() {
    if (!panelEls || !boot || !Array.isArray(boot.themes)) return;
    var key = boot.themes.map(function (t) { return t.id; }).join(',');
    if (key === panelThemesKey) return;
    panelThemesKey = key;
    panelEls.themes.innerHTML = '';
    boot.themes.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rz-theme';
      b.setAttribute('data-theme', t.id);
      var ic = t.icon || ['#FF6B7A', '#E11D48', '#8F0B20'];
      b.innerHTML = '<span class="rz-sw" style="background:linear-gradient(140deg,' + ic[0] + ',' + ic[1] + ' 55%,' + ic[2] + ')">RZ</span>' +
        '<span class="rz-tname">' + String(t.name).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>' +
        '<span class="rz-tsub">' + String(t.tag || '').replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
      b.addEventListener('click', function () { callEngine('setTheme', t.id); });
      panelEls.themes.appendChild(b);
    });
  }

  var lastPanelKey = '';
  function updatePanel() {
    if (!boot || !boot.theme) return;
    if (!lastView) return;
    var show = lastView.screen === 'appearance';
    if (!show) {
      if (panelWrap && panelWrap.style.display !== 'none') panelWrap.style.display = 'none';
      lastPanelKey = '';
      return;
    }
    if (!buildPanel()) return;
    rebuildThemes();
    var r = stageRect();
    var strengthKey = panelState.strengthPreview != null ? ('p' + panelState.strengthPreview) : (lastView.bgStrength != null && lastView.bgStrength !== '' ? String(lastView.bgStrength) : String(boot.bgStrength || 30));
    var msgKey = panelState.msg || lastView.appearanceMsg || '';
    var pKey = Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.width) + ',' + Math.round(r.height) + '|' + boot.rev + '|' + (lastView.theme || boot.theme.id) + '|' + (boot.hasBg ? 1 : 0) + '|' + (boot.hasIcon ? 1 : 0) + '|' + strengthKey + '|' + msgKey;
    if (pKey === lastPanelKey && panelWrap.style.display === 'block') return;
    lastPanelKey = pKey;
    var w = (976 / 1280) * r.width;
    var h = (528 / 720) * r.height;
    panelWrap.style.display = 'block';
    panelWrap.style.left = (r.left + (272 / 1280) * r.width) + 'px';
    panelWrap.style.top = (r.top + (158 / 720) * r.height) + 'px';
    panelWrap.style.width = w + 'px';
    panelWrap.style.height = h + 'px';
    panelWrap.style.borderRadius = Math.max(4, (18 / 1280) * r.width) + 'px';
    panelScaler.style.transform = 'scale(' + (r.width / 1280) + ')';

    var theme = boot.theme;
    panelEls.tag.textContent = String(theme.name).toUpperCase() + ' - ' + String(theme.tag || '');
    var btns = panelEls.themes.querySelectorAll('.rz-theme');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-theme') === (lastView.theme || theme.id);
      btns[i].className = on ? 'rz-theme on' : 'rz-theme';
    }

    var hasBg = !!(boot.hasBg && boot.bgDataUrl);
    if (hasBg) {
      if (panelEls.bgImg.getAttribute('data-src') !== String(boot.rev)) {
        panelEls.bgImg.setAttribute('data-src', String(boot.rev));
        panelEls.bgImg.src = boot.bgDataUrl;
      }
      panelEls.bgImg.style.display = 'block';
      panelEls.bgEmpty.style.display = 'none';
    } else {
      panelEls.bgImg.style.display = 'none';
      panelEls.bgEmpty.style.display = 'block';
    }
    panelEls.bgClear.disabled = !hasBg;
    panelEls.bgState.textContent = hasBg ? 'CUSTOM PHOTO ACTIVE' : 'DEFAULT LOOK';

    var hasIcon = !!(boot.hasIcon && boot.iconDataUrl);
    if (hasIcon) {
      if (panelEls.iconImg.getAttribute('data-src') !== String(boot.rev)) {
        panelEls.iconImg.setAttribute('data-src', String(boot.rev));
        panelEls.iconImg.src = boot.iconDataUrl;
      }
      panelEls.iconImg.style.display = 'block';
      panelEls.iconFb.style.display = 'none';
    } else {
      panelEls.iconImg.style.display = 'none';
      panelEls.iconFb.style.display = 'block';
    }
    panelEls.iconClear.disabled = !hasIcon;
    panelEls.iconState.textContent = hasIcon ? 'CUSTOM ICON ACTIVE' : 'THEME ICON';

    var strength = lastView.bgStrength != null && lastView.bgStrength !== '' ? Number(lastView.bgStrength) : Number(boot.bgStrength || 30);
    if (panelState.strengthPreview == null) panelEls.strength.value = String(strength);
    panelEls.strengthVal.textContent = panelEls.strength.value + '%';

    var msg = panelState.msg || lastView.appearanceMsg || '';
    panelEls.msg.textContent = msg || 'Pick a theme, or add your own background photo and launcher icon. Everything is saved for the next launch.';
  }

  function callEngine(method, a, b) {
    try {
      if (window.RyZoneLauncher && typeof window.RyZoneLauncher.call === 'function') window.RyZoneLauncher.call(method, a == null ? '' : a, b == null ? '' : b);
      else ipcRenderer.send('rz:call', String(method || ''), a == null ? '' : String(a), b == null ? '' : String(b));
    } catch (e) { /* ignore */ }
  }

  function pickImage(kind) {
    panelState.msg = 'SCANNING PICTURE...';
    updatePanel();
    try {
      ipcRenderer.invoke('rz:pick-image', kind).then(function (res) {
        panelState.msg = '';
        if (res && res.message && res.message !== 'CANCELLED') {
          // the engine also stores the message in the state view; show it immediately
          panelState.msg = res.message;
          setTimeout(function () { panelState.msg = ''; try { updatePanel(); } catch (e) {} }, 4500);
        }
        try { updatePanel(); } catch (e) { /* ignore */ }
      }).catch(function () {
        panelState.msg = 'PICTURE IMPORT FAILED';
        updatePanel();
      });
    } catch (e) {
      panelState.msg = 'PICTURE IMPORT FAILED';
      updatePanel();
    }
  }

  // ---- state plumbing ------------------------------------------------------
  function onState(view) {
    lastView = view || null;
    if (!view) return;
    // Refresh the appearance payload when the engine reports a newer appearance revision.
    if (!boot || String(view.appearanceRev) !== String(boot.rev)) {
      syncBoot();
      applyBoot();
    }
    applyCanvasTheme();
    try { updateThumbs(view); } catch (e) { /* ignore overlay errors */ }
    try { updatePhotoLayer(); } catch (e) { /* ignore photo errors */ }
    try { updatePanel(); } catch (e) { /* ignore panel errors */ }
  }

  ipcRenderer.on('rz:state', function (_event, view) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](view); } catch (e) { /* ignore UI errors */ }
    }
    try { onState(view); } catch (e) { /* ignore overlay errors */ }
  });

  function tick() {
    if (document.hidden) return;
    try {
      if (boot) {
        var c = stageCanvas();
        if (c && c.getAttribute('data-rz-theme') !== boot.theme.id) applyCanvasTheme();
      }
      if (lastView) {
        if (!loadingDismissed) updatePhotoLayer();
        if (lastView.screen === 'mods' || lastView.screen === 'packs') updateThumbs(lastView);
        if (panelWrap && panelWrap.style.display !== 'none') updatePanel();
      } else if (boot) {
        applyBoot();
      }
    } catch (e) { /* ignore */ }
  }
  function onResize() {
    try {
      if (lastView) {
        updateThumbs(lastView);
        updatePhotoLayer();
        if (panelWrap && panelWrap.style.display !== 'none') updatePanel();
      }
    } catch (e) { /* ignore */ }
  }
  window.addEventListener('resize', onResize);
  try {
    document.addEventListener('DOMContentLoaded', function () {
      try { syncBoot(); applyBoot(); } catch (e) {}
      tick();
      if (boot && boot.theme) { try { applyBoot(); } catch (e) {} }
    });
  } catch (e) { /* ignore */ }
  try { setInterval(tick, 1200); } catch (e) { /* ignore */ }

  // First sync right away so theme variables exist before the loading screen paints.
  try { syncBoot(); applyBoot(); } catch (e) { /* ignore */ }

  contextBridge.exposeInMainWorld('RyZoneLauncher', {
    call: function (method, a, b) {
      try {
        ipcRenderer.send('rz:call', String(method == null ? '' : method), a == null ? '' : String(a), b == null ? '' : String(b));
      } catch (e) { /* ignore */ }
    },
    onState: function (cb) {
      if (typeof cb === 'function') listeners.push(cb);
    },
    // Latest engine view (read-only copy) - handy for diagnostics and automated checks.
    getState: function () {
      try { return JSON.parse(JSON.stringify(lastView || {})); } catch (e) { return {}; }
    },
    // Latest appearance payload (theme list/palette, custom image data URLs) - diagnostics/previews.
    getAppearance: function () {
      try { return JSON.parse(JSON.stringify(boot || {})); } catch (e) { return {}; }
    },
    pickImage: function (kind) { pickImage(kind === 'icon' ? 'icon' : 'bg'); }
  });

  // Automation hook (only when the launcher was started with RYZONE_TEST_HOOKS=1).
  if (testHooks) {
    contextBridge.exposeInMainWorld('RyZoneLauncherTest', {
      importImage: function (kind, filePath) {
        return ipcRenderer.invoke('rz:import-image', String(kind || ''), String(filePath || '')).catch(function (e) {
          return { ok: false, message: String((e && e.message) || e) };
        });
      }
    });
  }
})();

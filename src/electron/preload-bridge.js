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
        sub.textContent = isDefault ? 'RED & WHITE // TURBO 2.5.0' : String(b.theme.name).toUpperCase() + ' THEME // TURBO 2.5.0';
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

  // ---- Scrollable Mods / Resource Packs list + Adding FX + Sound FX + Update Banner ----
  var listWrap = null, listScaler = null, listScroll = null, lastListKey = '', lastListRectKey = '';
  var fxToast = null, fxTimer = null, lastFxSeq = 0, lastFxPlayed = '';
  var updateBar = null, lastUpdateKey = '';
  var sfxCtx = null;

  var EXTRA_CSS = [
    /* Scrollable list panel */
    '.rz-list-box { width:976px; height:344px; padding:6px 8px 6px 2px; overflow-y:auto; overflow-x:hidden; background:linear-gradient(180deg, rgba(255,245,246,0.97) 0%, rgba(255,255,255,0.96) 100%); font-family:"Segoe UI",Tahoma,sans-serif; }',
    '.rz-list-box::-webkit-scrollbar { width:10px; }',
    '.rz-list-box::-webkit-scrollbar-track { background:var(--rz-pale,#FFF1F1); border-radius:999px; }',
    '.rz-list-box::-webkit-scrollbar-thumb { background:linear-gradient(180deg, var(--rz-on,#FF6B7A), var(--rz-a,#E11D48)); border-radius:999px; border:2px solid var(--rz-pale,#FFF1F1); }',
    '.rz-list-box::-webkit-scrollbar-thumb:hover { background:var(--rz-b,#D90429); }',
    '.rz-row { position:relative; display:flex; align-items:center; gap:13px; height:64px; padding:0 14px 0 12px; margin-bottom:7px; border-radius:14px; border:1.6px solid var(--rz-blush,#FFD1D6); background:rgba(255,255,255,0.97); box-shadow:0 4px 12px rgba(20,8,12,0.06); overflow:hidden; transition:transform .14s ease, border-color .14s ease, box-shadow .14s ease; }',
    '.rz-row:hover { transform:translateX(2px); border-color:var(--rz-on,#FF6B7A); box-shadow:0 7px 16px rgba(20,8,12,0.11); }',
    '.rz-row::before { content:""; position:absolute; left:0; top:10px; bottom:10px; width:4px; border-radius:0 4px 4px 0; background:var(--rz-a,#E11D48); }',
    '.rz-row.rz-busy { border-color:var(--rz-a,#E11D48); background:linear-gradient(90deg,#FFFFFF 0%, var(--rz-soft,#FFE4E6) 50%, #FFFFFF 100%); background-size:220% 100%; animation:rz-shimmer 1.1s linear infinite; }',
    '.rz-row.rz-done { border-color:#10B981; box-shadow:0 0 0 2px rgba(16,185,129,0.22), 0 6px 14px rgba(16,185,129,0.12); }',
    '@keyframes rz-shimmer { 0% { background-position:200% 0; } 100% { background-position:-200% 0; } }',
    '.rz-row-ico { flex:none; width:48px; height:48px; border-radius:11px; overflow:hidden; background:linear-gradient(140deg, var(--rz-soft,#FFE4E6), var(--rz-blush,#FFD1D6)); display:flex; align-items:center; justify-content:center; font:900 18px/1 "Segoe UI",sans-serif; color:var(--rz-b,#D90429); box-shadow:0 2px 6px rgba(20,8,12,0.16); }',
    '.rz-row-ico img { width:100%; height:100%; object-fit:cover; display:block; }',
    '.rz-row-main { flex:1 1 auto; min-width:0; }',
    '.rz-row-top { display:flex; align-items:center; gap:8px; min-width:0; }',
    '.rz-row-title { font:800 15.5px/1.15 "Segoe UI",Tahoma,sans-serif; color:#2B0A10; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }',
    '.rz-row-badge { flex:none; font:800 9.5px/1 Consolas,monospace; letter-spacing:0.8px; padding:4px 7px; border-radius:999px; background:#E7F6EC; color:#146C2E; border:1px solid #A7F3D0; }',
    '.rz-row-meta { margin-top:3px; font:600 11.5px/1.2 Consolas,monospace; color:#7E4550; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }',
    '.rz-row-tag { flex:none; font:800 9.5px/1 Consolas,monospace; letter-spacing:1px; padding:6px 10px; border-radius:999px; background:var(--rz-pale,#FFF1F1); border:1px solid var(--rz-blush,#FFD1D6); color:var(--rz-deep,#7F1024); }',
    '.rz-row-btn { flex:none; min-width:110px; height:36px; border:none; border-radius:11px; padding:0 14px; font:800 12px/1 "Segoe UI",Tahoma,sans-serif; letter-spacing:0.7px; cursor:pointer; color:#FFFFFF; background:linear-gradient(180deg, var(--rz-on,#FF6B7A), var(--rz-a,#E11D48) 52%, var(--rz-c,#8F0B20)); box-shadow:0 4px 10px rgba(20,8,12,0.20); transition:transform .12s ease, filter .12s ease, box-shadow .12s ease; display:inline-flex; align-items:center; justify-content:center; gap:6px; }',
    '.rz-row-btn:hover { transform:scale(1.04); filter:brightness(1.06); box-shadow:0 6px 14px rgba(20,8,12,0.26); }',
    '.rz-row-btn:active { transform:scale(0.95); }',
    '.rz-row-btn.rz-btn-remove { background:linear-gradient(180deg,#FB7185,#BE123C 60%,#881337); }',
    '.rz-row-btn.rz-btn-busy { pointer-events:none; opacity:0.92; background:linear-gradient(135deg,#F59E0B,#EA580C); }',
    '.rz-row-btn .rz-spin-dot { width:11px; height:11px; border:2px solid rgba(255,255,255,0.4); border-top-color:#FFFFFF; border-radius:50%; animation:rz-dot-spin .65s linear infinite; }',
    '@keyframes rz-dot-spin { to { transform:rotate(360deg); } }',
    '.rz-list-empty { height:290px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:8px; color:var(--rz-deep,#7F1024); font:700 13.5px/1.4 "Segoe UI",Tahoma,sans-serif; }',
    /* Floating Adding / Added Animation Toast */
    '#rz-fx-toast { position:fixed; right:26px; bottom:24px; z-index:2147483500; pointer-events:none; display:none; align-items:center; gap:14px; min-width:290px; max-width:440px; padding:14px 18px; border-radius:18px; background:rgba(28,8,14,0.95); color:#FFFFFF; border:2px solid var(--rz-on,#FF6B7A); box-shadow:0 18px 42px rgba(0,0,0,0.42), 0 0 24px rgba(225,29,72,0.34); font-family:"Segoe UI",Tahoma,sans-serif; transform:translateY(24px) scale(0.88); opacity:0; }',
    '#rz-fx-toast.rz-show { display:flex; animation:rz-toast-pop .38s cubic-bezier(0.22,1.35,0.36,1) forwards; }',
    '#rz-fx-toast.rz-hide { display:flex; animation:rz-toast-out .28s ease forwards; }',
    '#rz-fx-toast.rz-fx-ok { border-color:#34D399; box-shadow:0 18px 42px rgba(0,0,0,0.42), 0 0 28px rgba(16,185,129,0.45); }',
    '#rz-fx-toast.rz-fx-err { border-color:#F87171; }',
    '@keyframes rz-toast-pop { 0% { opacity:0; transform:translateY(28px) scale(0.82); } 100% { opacity:1; transform:translateY(0) scale(1); } }',
    '@keyframes rz-toast-out { 0% { opacity:1; transform:translateY(0) scale(1); } 100% { opacity:0; transform:translateY(14px) scale(0.92); } }',
    '.rz-fx-badge { position:relative; flex:none; width:46px; height:46px; border-radius:13px; background:linear-gradient(145deg,var(--rz-on,#FF6B7A),var(--rz-a,#E11D48)); display:flex; align-items:center; justify-content:center; overflow:visible; }',
    '#rz-fx-toast.rz-fx-ok .rz-fx-badge { background:linear-gradient(145deg,#34D399,#059669); }',
    '.rz-fx-badge svg { width:26px; height:26px; }',
    '.rz-fx-check { stroke-dasharray:30; stroke-dashoffset:30; animation:rz-draw-check .42s ease .08s forwards; }',
    '@keyframes rz-draw-check { to { stroke-dashoffset:0; } }',
    '.rz-fx-ring { position:absolute; inset:-6px; border-radius:16px; border:3px solid #34D399; animation:rz-ring-burst .6s ease-out forwards; pointer-events:none; }',
    '@keyframes rz-ring-burst { 0% { opacity:0.95; transform:scale(0.85); } 100% { opacity:0; transform:scale(1.65); } }',
    '.rz-fx-spark { position:absolute; left:50%; top:50%; width:7px; height:7px; border-radius:2px; background:#34D399; pointer-events:none; animation:rz-spark-fly .65s cubic-bezier(0.16,1,0.3,1) forwards; }',
    '@keyframes rz-spark-fly { 0% { opacity:1; transform:translate(-50%,-50%) scale(1.1) rotate(0deg); } 100% { opacity:0; transform:translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.3) rotate(180deg); } }',
    '.rz-fx-text strong { display:block; font:800 13.5px/1.15 "Segoe UI",sans-serif; letter-spacing:0.6px; }',
    '.rz-fx-text span { display:block; margin-top:3px; font:600 12px/1.2 Consolas,monospace; color:rgba(255,255,255,0.82); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:300px; }',
    /* Update notification banner */
    '#rz-update-bar { position:fixed; top:12px; left:50%; transform:translateX(-50%) translateY(-120%); z-index:2147483600; display:none; align-items:center; gap:12px; padding:10px 14px 10px 16px; border-radius:999px; background:rgba(28,8,14,0.96); color:#FFFFFF; border:2px solid var(--rz-on,#FF6B7A); box-shadow:0 12px 32px rgba(0,0,0,0.36); font-family:"Segoe UI",Tahoma,sans-serif; transition:transform .32s cubic-bezier(0.22,1.3,0.36,1); }',
    '#rz-update-bar.rz-up-show { display:flex; transform:translateX(-50%) translateY(0); }',
    '.rz-up-pill { font:900 10px/1 Consolas,monospace; letter-spacing:1px; padding:5px 9px; border-radius:999px; background:linear-gradient(135deg,#34D399,#059669); color:#FFFFFF; white-space:nowrap; }',
    '.rz-up-msg { font:700 12.5px/1.2 "Segoe UI",sans-serif; white-space:nowrap; }',
    '.rz-up-btn { border:none; border-radius:999px; padding:7px 13px; font:800 11px/1 "Segoe UI",sans-serif; letter-spacing:0.5px; cursor:pointer; background:linear-gradient(180deg,var(--rz-on,#FF6B7A),var(--rz-a,#E11D48)); color:#FFFFFF; }',
    '.rz-up-btn:hover { filter:brightness(1.1); }',
    '.rz-up-close { border:1px solid rgba(255,255,255,0.28); border-radius:999px; padding:7px 11px; font:700 11px/1 "Segoe UI",sans-serif; cursor:pointer; background:transparent; color:rgba(255,255,255,0.85); }',
    /* Polished top-bar Skins Studio button (anchored right of v2.3 badge) */
    '#rz-skins-btn { position:fixed; z-index:2147482400; display:none; align-items:center; gap:7px; padding:4px 12px 4px 5px; border-radius:999px; border:1.6px solid rgba(255,255,255,0.92); background:linear-gradient(135deg,var(--rz-on,#FF6B7A),var(--rz-a,#E11D48)); color:#FFFFFF; box-shadow:0 4px 14px rgba(127,16,36,0.26); cursor:pointer; font:800 11px/1 "Segoe UI",Tahoma,sans-serif; letter-spacing:0.8px; transition:transform .14s ease, box-shadow .16s ease, filter .16s ease; }',
    '#rz-skins-btn:hover { transform:translateY(-1px); filter:brightness(1.07); box-shadow:0 8px 20px rgba(127,16,36,0.34); }',
    '#rz-skins-btn:active { transform:translateY(0) scale(0.97); }',
    '#rz-skins-btn canvas { width:22px; height:22px; border-radius:6px; background:rgba(255,255,255,0.18); image-rendering:pixelated; border:1px solid rgba(255,255,255,0.6); }',
    '#rz-discord-btn { position:fixed; z-index:2147482400; display:none; align-items:center; gap:6px; padding:6px 12px; border-radius:999px; border:1.6px solid rgba(255,255,255,0.85); background:linear-gradient(135deg,#5865F2,#404EED); color:#FFFFFF; box-shadow:0 4px 14px rgba(64,78,237,0.34); cursor:pointer; font:800 10.5px/1 "Segoe UI",Tahoma,sans-serif; letter-spacing:0.6px; transition:transform .14s ease, filter .14s ease; }',
    '#rz-discord-btn:hover { transform:translateY(-1px); filter:brightness(1.1); }',
    '.rz-vip-btn { width:100%; margin-top:4px; padding:9px 10px; border-radius:11px; border:1.5px solid #FACC15; background:linear-gradient(135deg,#78350F,#B45309 55%,#E11D48); color:#FFFFFF; font:800 10.5px/1.15 "Segoe UI",sans-serif; letter-spacing:0.4px; cursor:pointer; }',
    '.rz-vip-btn:hover { filter:brightness(1.12); }',
    '.rz-vip-btn.eq { border-color:#34D399; background:linear-gradient(135deg,#065F46,#059669); }',
    /* Skins Studio Modal */
    '#rz-skins-modal { position:fixed; inset:0; z-index:2147483500; display:none; align-items:center; justify-content:center; background:rgba(22,6,12,0.72); backdrop-filter:blur(8px); font-family:"Segoe UI",Tahoma,sans-serif; animation:rz-sk-fade .18s ease-out; }',
    '#rz-skins-modal.rz-sk-open { display:flex; }',
    '@keyframes rz-sk-fade { from { opacity:0; } to { opacity:1; } }',
    '.rz-sk-shell { width:min(1080px,94vw); height:min(640px,90vh); display:flex; flex-direction:column; border-radius:22px; overflow:hidden; background:linear-gradient(160deg,#1F0B13 0%,#14080E 100%); color:#FFFFFF; border:2px solid var(--rz-on,#FF6B7A); box-shadow:0 28px 80px rgba(0,0,0,0.58), 0 0 0 1px rgba(255,255,255,0.08) inset; }',
    '.rz-sk-head { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 20px; background:linear-gradient(90deg,rgba(225,29,72,0.22),rgba(255,255,255,0.03)); border-bottom:1px solid rgba(255,255,255,0.10); }',
    '.rz-sk-title { display:flex; align-items:center; gap:10px; }',
    '.rz-sk-title strong { font:900 18px/1 "Segoe UI",sans-serif; letter-spacing:0.6px; }',
    '.rz-sk-title span { font:800 10px/1 Consolas,monospace; padding:4px 8px; border-radius:999px; background:var(--rz-a,#E11D48); letter-spacing:0.8px; }',
    '.rz-sk-hact { display:flex; align-items:center; gap:8px; }',
    '.rz-sk-btn { border:none; border-radius:10px; padding:9px 14px; font:800 11.5px/1 "Segoe UI",sans-serif; letter-spacing:0.5px; cursor:pointer; color:#FFFFFF; background:linear-gradient(135deg,var(--rz-on,#FF6B7A),var(--rz-a,#E11D48)); transition:transform .12s ease, filter .14s ease; }',
    '.rz-sk-btn:hover { filter:brightness(1.1); transform:translateY(-1px); }',
    '.rz-sk-btn:disabled { opacity:0.5; cursor:wait; transform:none; }',
    '.rz-sk-btn.rz-ghost { background:rgba(255,255,255,0.09); border:1px solid rgba(255,255,255,0.18); }',
    '.rz-sk-close { width:34px; height:34px; border-radius:10px; border:1px solid rgba(255,255,255,0.2); background:rgba(255,255,255,0.06); color:#FFFFFF; font-size:20px; line-height:1; cursor:pointer; }',
    '.rz-sk-close:hover { background:rgba(225,29,72,0.5); }',
    '.rz-sk-body { flex:1; min-height:0; display:grid; grid-template-columns:280px 1fr; }',
    '.rz-sk-left { display:flex; flex-direction:column; align-items:center; gap:10px; padding:18px; border-right:1px solid rgba(255,255,255,0.09); background:radial-gradient(circle at 50% 34%,rgba(255,107,122,0.18),transparent 65%); }',
    '.rz-sk-stage { width:100%; flex:1; min-height:220px; display:flex; align-items:center; justify-content:center; border-radius:16px; background:linear-gradient(180deg,rgba(255,255,255,0.04),rgba(0,0,0,0.24)); border:1px solid rgba(255,255,255,0.10); position:relative; }',
    '.rz-sk-stage canvas { image-rendering:pixelated; filter:drop-shadow(0 16px 20px rgba(0,0,0,0.45)); transition:transform .22s ease; }',
    '.rz-sk-flip { position:absolute; right:10px; bottom:10px; border:1px solid rgba(255,255,255,0.22); background:rgba(0,0,0,0.45); color:#FFFFFF; border-radius:8px; padding:5px 9px; font:700 10px/1 Consolas,monospace; cursor:pointer; }',
    '.rz-sk-name { font:900 16px/1.15 "Segoe UI",sans-serif; text-align:center; }',
    '.rz-sk-sub { font:700 10.5px/1.2 Consolas,monospace; color:rgba(255,255,255,0.68); text-align:center; }',
    '.rz-sk-seg { display:flex; width:100%; gap:6px; padding:3px; border-radius:10px; background:rgba(255,255,255,0.07); }',
    '.rz-sk-seg button { flex:1; border:none; border-radius:7px; padding:7px 6px; font:800 10.5px/1 "Segoe UI",sans-serif; cursor:pointer; background:transparent; color:rgba(255,255,255,0.7); }',
    '.rz-sk-seg button.active { background:var(--rz-a,#E11D48); color:#FFFFFF; }',
    '.rz-sk-apply { width:100%; padding:12px; font-size:13px; border-radius:12px; }',
    '.rz-sk-msg { min-height:16px; font:600 10.5px/1.25 Consolas,monospace; color:#34D399; text-align:center; }',
    '.rz-sk-msg.err { color:#FCA5A5; }',
    '.rz-sk-right { display:flex; flex-direction:column; min-height:0; padding:14px 18px 16px; }',
    '.rz-sk-tabs { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px; }',
    '.rz-sk-tab { border:1px solid rgba(255,255,255,0.16); background:rgba(255,255,255,0.05); color:rgba(255,255,255,0.82); border-radius:999px; padding:6px 12px; font:800 10.5px/1 "Segoe UI",sans-serif; letter-spacing:0.6px; cursor:pointer; }',
    '.rz-sk-tab.active { background:var(--rz-a,#E11D48); border-color:var(--rz-on,#FF6B7A); color:#FFFFFF; }',
    '.rz-sk-grid { flex:1; min-height:0; overflow-y:auto; display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:10px; padding-right:4px; align-content:start; }',
    '.rz-sk-grid::-webkit-scrollbar { width:8px; }',
    '.rz-sk-grid::-webkit-scrollbar-track { background:rgba(255,255,255,0.05); border-radius:999px; }',
    '.rz-sk-grid::-webkit-scrollbar-thumb { background:var(--rz-on,#FF6B7A); border-radius:999px; }',
    '.rz-sk-card { position:relative; display:flex; flex-direction:column; align-items:center; gap:6px; padding:10px 6px 8px; border-radius:14px; border:1.6px solid rgba(255,255,255,0.10); background:rgba(255,255,255,0.05); cursor:pointer; transition:transform .12s ease, border-color .14s ease, background .14s ease; }',
    '.rz-sk-card:hover { transform:translateY(-2px); background:rgba(255,255,255,0.10); border-color:rgba(255,255,255,0.28); }',
    '.rz-sk-card.sel { border-color:var(--rz-on,#FF6B7A); background:rgba(225,29,72,0.18); box-shadow:0 0 0 1px var(--rz-on,#FF6B7A); }',
    '.rz-sk-card.eq { border-color:#34D399; }',
    '.rz-sk-card canvas { width:56px; height:72px; image-rendering:pixelated; }',
    '.rz-sk-card b { font:800 10.5px/1.15 "Segoe UI",sans-serif; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%; }',
    '.rz-sk-eq { position:absolute; top:5px; left:5px; font:900 8px/1 Consolas,monospace; padding:3px 5px; border-radius:6px; background:#059669; color:#FFFFFF; letter-spacing:0.4px; }',
    '.rz-sk-del { position:absolute; top:4px; right:4px; width:18px; height:18px; border:none; border-radius:5px; background:rgba(239,68,68,0.85); color:#FFFFFF; font:900 12px/1 sans-serif; cursor:pointer; }'
  ].join('\n');

  function ensureExtraStyle() {
    if (document.getElementById('rz-extra-style')) return;
    var st = document.createElement('style');
    st.id = 'rz-extra-style';
    st.textContent = EXTRA_CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // Synthesized Web Audio sound effects (zero external audio files needed!)
  function getSfxCtx() {
    try {
      if (!sfxCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) sfxCtx = new AC();
      }
      if (sfxCtx && sfxCtx.state === 'suspended') sfxCtx.resume().catch(function () {});
    } catch (e) { sfxCtx = null; }
    return sfxCtx;
  }

  function tone(ctx, type, f0, f1, start, dur, gainPeak) {
    try {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, start);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), start + dur);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(gainPeak, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(start);
      o.stop(start + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  function playSfx(kind) {
    lastFxPlayed = kind + '@' + Date.now();
    var ctx = getSfxCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (kind === 'adding') {
      tone(ctx, 'sine', 520, 880, now, 0.07, 0.12);
    } else if (kind === 'mod-added' || kind === 'pack-added' || kind === 'skin-applied' || kind === 'vip-cape') {
      // Sparkling ascending chime arpeggio (C6 -> E6 -> G6 -> C7)
      tone(ctx, 'triangle', 1046.5, 1046.5, now, 0.18, 0.14);
      tone(ctx, 'triangle', 1318.5, 1318.5, now + 0.07, 0.20, 0.14);
      tone(ctx, 'triangle', 1568.0, 1568.0, now + 0.14, 0.24, 0.15);
      tone(ctx, 'sine', 2093.0, 2093.0, now + 0.21, 0.36, 0.12);
    } else if (kind === 'fps-added' || kind === 'vip-unlocked') {
      // Epic power-up chord burst
      tone(ctx, 'triangle', 523.25, 523.25, now, 0.48, 0.12);
      tone(ctx, 'triangle', 659.25, 659.25, now + 0.05, 0.48, 0.12);
      tone(ctx, 'triangle', 783.99, 783.99, now + 0.10, 0.50, 0.13);
      tone(ctx, 'triangle', 1046.5, 1046.5, now + 0.16, 0.56, 0.14);
      tone(ctx, 'sine', 1568.0, 1568.0, now + 0.24, 0.60, 0.10);
    } else if (kind === 'removed') {
      tone(ctx, 'sine', 560, 240, now, 0.16, 0.11);
    } else if (kind === 'error') {
      tone(ctx, 'sawtooth', 210, 165, now, 0.14, 0.08);
      tone(ctx, 'sawtooth', 165, 130, now + 0.15, 0.16, 0.08);
    }
  }

  function showFxToast(ev) {
    if (!document.body || !ev) return;
    ensureExtraStyle();
    if (!fxToast || !document.body.contains(fxToast)) {
      fxToast = document.createElement('div');
      fxToast.id = 'rz-fx-toast';
      document.body.appendChild(fxToast);
    }
    var kind = ev.kind || 'mod-added';
    var isOk = kind === 'mod-added' || kind === 'pack-added' || kind === 'fps-added' || kind === 'skin-applied' || kind === 'vip-unlocked' || kind === 'vip-cape';
    var isErr = kind === 'error';
    var isAdding = kind === 'adding';
    var isRm = kind === 'removed';
    var heading = isAdding ? 'ADDING...' : (kind === 'vip-unlocked' ? 'VIP CAPE UNLOCKED!' : (kind === 'vip-cape' ? 'VIP CAPE EQUIPPED!' : (kind === 'fps-added' ? 'FPS PACK READY!' : (kind === 'pack-added' ? 'RESOURCE PACK ADDED!' : (kind === 'mod-added' ? 'MOD ADDED!' : (kind === 'skin-applied' ? 'SKIN APPLIED!' : (isRm ? 'REMOVED' : 'COULD NOT ADD')))))));

    var iconHtml = '';
    if (isOk) {
      var sparks = '';
      var cols = ['#34D399', '#FDE047', '#FFFFFF', '#60A5FA', '#FF6B7A', '#A78BFA', '#34D399', '#FBBF24'];
      for (var i = 0; i < 8; i++) {
        var ang = (i / 8) * Math.PI * 2;
        var dx = Math.round(Math.cos(ang) * 46) + 'px';
        var dy = Math.round(Math.sin(ang) * 46) + 'px';
        sparks += '<span class="rz-fx-spark" style="--dx:' + dx + ';--dy:' + dy + ';background:' + cols[i] + '"></span>';
      }
      iconHtml = '<div class="rz-fx-ring"></div>' + sparks +
        '<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline class="rz-fx-check" points="5 13 10 18 19 7"/></svg>';
    } else if (isAdding) {
      iconHtml = '<span class="rz-spin-dot" style="width:20px;height:20px;border-width:3px;border-color:rgba(255,255,255,0.35);border-top-color:#FFFFFF;border-radius:50%;animation:rz-dot-spin .65s linear infinite;"></span>';
    } else {
      iconHtml = '<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
    }

    fxToast.className = 'rz-show' + (isOk ? ' rz-fx-ok' : (isErr ? ' rz-fx-err' : ''));
    fxToast.innerHTML =
      '<div class="rz-fx-badge">' + iconHtml + '</div>' +
      '<div class="rz-fx-text"><strong>' + heading + '</strong><span>' + escHtml(ev.title || '') + '</span></div>';

    clearTimeout(fxTimer);
    if (!isAdding) {
      fxTimer = setTimeout(function () {
        if (fxToast) fxToast.className = 'rz-hide' + (isOk ? ' rz-fx-ok' : (isErr ? ' rz-fx-err' : ''));
        setTimeout(function () {
          if (fxToast && fxToast.className.indexOf('rz-hide') >= 0) fxToast.className = '';
        }, 300);
      }, 2800);
    }
    playSfx(kind);
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function ensureListWrap() {
    if (listWrap && document.body && document.body.contains(listWrap)) return true;
    if (!document.body) return false;
    ensureExtraStyle();
    listWrap = document.createElement('div');
    listWrap.id = 'rz-list-wrap';
    listWrap.style.cssText = 'position:fixed;display:none;pointer-events:none;z-index:2147483100;overflow:hidden;';
    listScaler = document.createElement('div');
    listScaler.style.cssText = 'width:976px;height:344px;transform-origin:top left;pointer-events:auto;';
    listScroll = document.createElement('div');
    listScroll.className = 'rz-list-box';
    listScroll.id = 'rz-list-scroll';
    listScaler.appendChild(listScroll);
    listWrap.appendChild(listScaler);
    document.body.appendChild(listWrap);
    return true;
  }

  function updateListOverlay(view) {
    view = view || lastView;
    if (!view || !document.body) return;
    var screen = view.screen;
    if (screen !== 'mods' && screen !== 'packs') {
      if (listWrap && listWrap.style.display !== 'none') listWrap.style.display = 'none';
      lastListKey = '';
      return;
    }
    if (!ensureListWrap()) return;
    var r = stageRect();
    var rKey = Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.width) + ',' + Math.round(r.height);
    if (rKey !== lastListRectKey || listWrap.style.display !== 'block') {
      lastListRectKey = rKey;
      listWrap.style.display = 'block';
      listWrap.style.left = (r.left + (272 / 1280) * r.width) + 'px';
      listWrap.style.top = (r.top + (278 / 720) * r.height) + 'px';
      listWrap.style.width = ((976 / 1280) * r.width) + 'px';
      listWrap.style.height = ((344 / 720) * r.height) + 'px';
      listWrap.style.borderRadius = Math.max(6, (12 / 1280) * r.width) + 'px';
      listScaler.style.transform = 'scale(' + (r.width / 1280) + ')';
    }

    var isMods = screen === 'mods';
    var items = isMods ? (view.modItems || []) : (view.packItems || []);
    var packMode = view.packMode || 'browse';
    var busyId = view.busyItemId || '';
    var dataKey = screen + '|' + packMode + '|' + busyId + '|' + (view.mcVersion || '') + '|' +
      items.map(function (it) { return it.id + ':' + (it.installed ? 1 : 0); }).join(',');
    if (dataKey === lastListKey) return;
    lastListKey = dataKey;

    var prevScroll = listScroll.scrollTop;
    if (!items.length) {
      var emptyMsg = view.busy === '1'
        ? 'Loading from Modrinth...'
        : (isMods ? 'Press SEARCH MODS or INSTALL FPS PACK above.' : (packMode === 'installed' ? 'No resource packs installed yet.' : 'Press SEARCH PACKS or TOP PACKS above.'));
      listScroll.innerHTML = '<div class="rz-list-empty"><span>' + escHtml(emptyMsg) + '</span></div>';
      return;
    }

    var frag = document.createDocumentFragment();
    items.forEach(function (it) {
      var row = document.createElement('div');
      var isBusy = !!(busyId && busyId === it.id);
      row.className = 'rz-row' + (isBusy ? ' rz-busy' : '') + (it.installed && !isBusy ? ' rz-done' : '');

      var ico = document.createElement('div');
      ico.className = 'rz-row-ico';
      if (it.icon) {
        var img = document.createElement('img');
        img.src = it.icon;
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', function () {
          ico.textContent = String(it.title || '?').charAt(0).toUpperCase();
        });
        ico.appendChild(img);
      } else {
        ico.textContent = String(it.title || '?').charAt(0).toUpperCase();
      }

      var main = document.createElement('div');
      main.className = 'rz-row-main';
      var top = document.createElement('div');
      top.className = 'rz-row-top';
      var title = document.createElement('span');
      title.className = 'rz-row-title';
      title.textContent = it.title || it.id;
      top.appendChild(title);
      if (it.installed) {
        var badge = document.createElement('span');
        badge.className = 'rz-row-badge';
        badge.textContent = 'INSTALLED';
        top.appendChild(badge);
      }
      var meta = document.createElement('div');
      meta.className = 'rz-row-meta';
      meta.textContent = it.downloads
        ? (it.downloads + ' downloads · ' + it.author + (it.desc ? (' · ' + it.desc) : ''))
        : (it.desc || '');
      main.appendChild(top);
      main.appendChild(meta);

      var tag = document.createElement('span');
      tag.className = 'rz-row-tag';
      tag.textContent = isMods ? 'FABRIC' : (packMode === 'installed' ? 'ZIP' : 'PACK');

      var btn = document.createElement('button');
      btn.type = 'button';
      var isRemove = !isMods && packMode === 'installed';
      btn.className = 'rz-row-btn' + (isRemove ? ' rz-btn-remove' : '') + (isBusy ? ' rz-btn-busy' : '');
      if (isBusy) {
        btn.innerHTML = '<span class="rz-spin-dot"></span>' + (isRemove ? 'REMOVING' : 'ADDING...');
      } else if (isRemove) {
        btn.textContent = 'REMOVE';
      } else {
        btn.textContent = it.installed ? 'UPDATE' : '+ ADD';
      }
      btn.addEventListener('click', function () {
        if (view.busy === '1') return;
        playSfx('adding');
        if (isMods) callEngine('modInstall', it.id);
        else if (isRemove) callEngine('packRemove', it.id);
        else callEngine('packInstall', it.id);
      });

      row.appendChild(ico);
      row.appendChild(main);
      row.appendChild(tag);
      row.appendChild(btn);
      frag.appendChild(row);
    });
    listScroll.innerHTML = '';
    listScroll.appendChild(frag);
    listScroll.scrollTop = prevScroll;
  }

  function updateUpdateBanner(view) {
    if (!view || !document.body) return;
    var show = view.updateAvailable === '1' && !!view.updateVersion;
    var key = show + '|' + (view.updateVersion || '');
    if (key === lastUpdateKey) return;
    lastUpdateKey = key;
    if (!show) {
      if (updateBar) updateBar.className = '';
      return;
    }
    ensureExtraStyle();
    if (!updateBar || !document.body.contains(updateBar)) {
      updateBar = document.createElement('div');
      updateBar.id = 'rz-update-bar';
      document.body.appendChild(updateBar);
    }
    updateBar.innerHTML =
      '<span class="rz-up-pill">NEW UPDATE</span>' +
      '<span class="rz-up-msg">RyZone v' + escHtml(view.updateVersion) + ' is available!</span>' +
      '<button class="rz-up-btn" id="rz-up-dl" type="button">DOWNLOAD UPDATE</button>' +
      '<button class="rz-up-close" id="rz-up-later" type="button">LATER</button>';
    var dl = document.getElementById('rz-up-dl');
    var lt = document.getElementById('rz-up-later');
    if (dl) dl.addEventListener('click', function () { callEngine('openUpdate'); });
    if (lt) lt.addEventListener('click', function () { callEngine('dismissUpdate'); });
    updateBar.className = 'rz-up-show';
  }

  // ---- Skins Studio (30 built-in skins + custom PNG import + live preview) ----
  var skinsBtn = null, skinsBtnCanvas = null, skinsModal = null, discordBtn = null;
  var skinsData = null, skinsLoadedRev = -1;
  var skinSelId = 'ryzone-pro', skinVariant = 'classic', skinFacing = 'front', skinCat = 'ALL';
  var skinBusy = false, skinStatus = '', skinStatusErr = false;
  var skinImgCache = {};

  function loadSkinImg(url, cb) {
    if (!url) return;
    if (skinImgCache[url] && skinImgCache[url].complete) { cb(skinImgCache[url]); return; }
    var im = new Image();
    im.onload = function () { skinImgCache[url] = im; cb(im); };
    im.src = url;
  }

  function renderSkinCharacter(cv, img, facing, variant, scale) {
    if (!cv || !img) return;
    var slim = variant === 'slim';
    var aw = slim ? 3 : 4;
    var w = (8 + aw * 2) * scale;
    var h = 32 * scale;
    if (cv.width !== w) cv.width = w;
    if (cv.height !== h) cv.height = h;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    var legacy = img.height === 32;
    var ox = aw * scale;
    if (facing === 'back') {
      // Head + hat
      ctx.drawImage(img, 24, 8, 8, 8, ox, 0, 8 * scale, 8 * scale);
      ctx.drawImage(img, 56, 8, 8, 8, ox, 0, 8 * scale, 8 * scale);
      // Body + jacket
      ctx.drawImage(img, 32, 20, 8, 12, ox, 8 * scale, 8 * scale, 12 * scale);
      if (!legacy) ctx.drawImage(img, 32, 36, 8, 12, ox, 8 * scale, 8 * scale, 12 * scale);
      // Arms
      if (!legacy) {
        ctx.drawImage(img, slim ? 43 : 44, 52, aw, 12, 0, 8 * scale, aw * scale, 12 * scale);
        ctx.drawImage(img, slim ? 59 : 60, 52, aw, 12, 0, 8 * scale, aw * scale, 12 * scale);
        ctx.drawImage(img, slim ? 51 : 52, 20, aw, 12, ox + 8 * scale, 8 * scale, aw * scale, 12 * scale);
        ctx.drawImage(img, slim ? 51 : 52, 36, aw, 12, ox + 8 * scale, 8 * scale, aw * scale, 12 * scale);
      } else {
        ctx.drawImage(img, 52, 20, 4, 12, 0, 8 * scale, aw * scale, 12 * scale);
        ctx.drawImage(img, 52, 20, 4, 12, ox + 8 * scale, 8 * scale, aw * scale, 12 * scale);
      }
      // Legs
      if (!legacy) {
        ctx.drawImage(img, 28, 52, 4, 12, ox, 20 * scale, 4 * scale, 12 * scale);
        ctx.drawImage(img, 12, 20, 4, 12, ox + 4 * scale, 20 * scale, 4 * scale, 12 * scale);
      } else {
        ctx.drawImage(img, 12, 20, 4, 12, ox, 20 * scale, 4 * scale, 12 * scale);
        ctx.drawImage(img, 12, 20, 4, 12, ox + 4 * scale, 20 * scale, 4 * scale, 12 * scale);
      }
    } else {
      // Head + hat
      ctx.drawImage(img, 8, 8, 8, 8, ox, 0, 8 * scale, 8 * scale);
      ctx.drawImage(img, 40, 8, 8, 8, ox, 0, 8 * scale, 8 * scale);
      // Body + jacket
      ctx.drawImage(img, 20, 20, 8, 12, ox, 8 * scale, 8 * scale, 12 * scale);
      if (!legacy) ctx.drawImage(img, 20, 36, 8, 12, ox, 8 * scale, 8 * scale, 12 * scale);
      // Right arm
      ctx.drawImage(img, 44, 20, aw, 12, 0, 8 * scale, aw * scale, 12 * scale);
      if (!legacy) ctx.drawImage(img, 44, 36, aw, 12, 0, 8 * scale, aw * scale, 12 * scale);
      // Left arm
      if (!legacy) {
        ctx.drawImage(img, 36, 52, aw, 12, ox + 8 * scale, 8 * scale, aw * scale, 12 * scale);
        ctx.drawImage(img, 52, 52, aw, 12, ox + 8 * scale, 8 * scale, aw * scale, 12 * scale);
      } else {
        ctx.drawImage(img, 44, 20, 4, 12, ox + 8 * scale, 8 * scale, aw * scale, 12 * scale);
      }
      // Legs
      ctx.drawImage(img, 4, 20, 4, 12, ox, 20 * scale, 4 * scale, 12 * scale);
      if (!legacy) ctx.drawImage(img, 20, 52, 4, 12, ox + 4 * scale, 20 * scale, 4 * scale, 12 * scale);
      else ctx.drawImage(img, 4, 20, 4, 12, ox + 4 * scale, 20 * scale, 4 * scale, 12 * scale);
    }
  }

  function renderSkinHead(cv, img) {
    if (!cv || !img) return;
    cv.width = 16; cv.height = 16;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 16, 16);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 16, 16);
    ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 16, 16);
  }

  function allSkinsList() {
    if (!skinsData) return [];
    return (skinsData.customs || []).concat(skinsData.builtins || []);
  }

  function findSkin(id) {
    var list = allSkinsList();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0] || null;
  }

  function updateSkinsButton(view) {
    if (!document.body) return;
    ensureExtraStyle();
    if (!skinsBtn || !document.body.contains(skinsBtn)) {
      skinsBtn = document.createElement('button');
      skinsBtn.id = 'rz-skins-btn';
      skinsBtn.type = 'button';
      skinsBtn.title = 'Open Skins Studio (30 skins + Custom PNG)';
      skinsBtn.innerHTML = '<canvas id="rz-skins-btn-cv" width="16" height="16"></canvas><span>SKINS</span>';
      skinsBtn.addEventListener('click', function () { openSkinsStudio(); });
      document.body.appendChild(skinsBtn);
      skinsBtnCanvas = document.getElementById('rz-skins-btn-cv');
    }
    var hide = !view || loadingOnScreen();
    if (hide) {
      skinsBtn.style.display = 'none';
      if (discordBtn) discordBtn.style.display = 'none';
      return;
    }
    var r = stageRect();
    var sx = r.width / 1280, sy = r.height / 720;
    skinsBtn.style.left = Math.round(r.left + 392 * sx) + 'px';
    skinsBtn.style.top = Math.round(r.top + 11 * sy) + 'px';
    skinsBtn.style.display = 'flex';
    if (!discordBtn || !document.body.contains(discordBtn)) {
      discordBtn = document.createElement('button');
      discordBtn.id = 'rz-discord-btn';
      discordBtn.type = 'button';
      discordBtn.title = 'Join RyZone Discord & unlock the VIP Cape!';
      discordBtn.innerHTML = '<span>DISCORD · VIP CAPE</span>';
      discordBtn.addEventListener('click', function () {
        ipcRenderer.invoke('rz:open-discord').then(function () { loadSkinsData(true); }).catch(function () {});
      });
      document.body.appendChild(discordBtn);
    }
    discordBtn.style.left = Math.round(r.left + 498 * sx) + 'px';
    discordBtn.style.top = Math.round(r.top + 15 * sy) + 'px';
    discordBtn.style.display = 'flex';
    // Lazy-load skins data once so the head avatar shows the equipped skin
    if (skinsData === null || (view.skinRev && String(view.skinRev) !== String(skinsLoadedRev))) {
      loadSkinsData(false);
    } else if (skinsBtnCanvas) {
      var act = findSkin((view.skinId) || (skinsData.active && skinsData.active.id));
      if (act && act.dataUrl) loadSkinImg(act.dataUrl, function (im) { renderSkinHead(skinsBtnCanvas, im); });
    }
  }

  function loadSkinsData(renderAfter) {
    ipcRenderer.invoke('rz:skins').then(function (data) {
      if (!data) return;
      skinsData = data;
      skinsLoadedRev = data.rev || 0;
      if (data.active && data.active.id) {
        if (!skinSelId || skinSelId === 'ryzone-pro') skinSelId = data.active.id;
        skinVariant = data.active.variant === 'slim' ? 'slim' : 'classic';
      }
      if (skinsBtnCanvas) {
        var act = findSkin(data.active && data.active.id);
        if (act && act.dataUrl) loadSkinImg(act.dataUrl, function (im) { renderSkinHead(skinsBtnCanvas, im); });
      }
      if (renderAfter || (skinsModal && skinsModal.classList.contains('rz-sk-open'))) renderSkinsModal();
    }).catch(function () {});
  }

  function ensureSkinsModal() {
    if (skinsModal && document.body.contains(skinsModal)) return;
    ensureExtraStyle();
    skinsModal = document.createElement('div');
    skinsModal.id = 'rz-skins-modal';
    skinsModal.addEventListener('click', function (e) { if (e.target === skinsModal) closeSkinsStudio(); });
    skinsModal.innerHTML =
      '<div class="rz-sk-shell">' +
        '<div class="rz-sk-head">' +
          '<div class="rz-sk-title"><strong>SKINS STUDIO</strong><span id="rz-sk-count">30 SKINS</span></div>' +
          '<div class="rz-sk-hact">' +
            '<button type="button" class="rz-sk-btn" id="rz-sk-import">+ IMPORT PNG</button>' +
            '<button type="button" class="rz-sk-btn rz-ghost" id="rz-sk-reset">DEFAULT</button>' +
            '<button type="button" class="rz-sk-close" id="rz-sk-close" aria-label="Close">&times;</button>' +
          '</div>' +
        '</div>' +
        '<div class="rz-sk-body">' +
          '<div class="rz-sk-left">' +
            '<div class="rz-sk-stage">' +
              '<canvas id="rz-sk-preview" width="96" height="192"></canvas>' +
              '<button type="button" class="rz-sk-flip" id="rz-sk-flip">FRONT &#8635;</button>' +
            '</div>' +
            '<div class="rz-sk-name" id="rz-sk-name">RyZone Pro</div>' +
            '<div class="rz-sk-sub" id="rz-sk-mode">OFFLINE PACK (RyZoneSkin.zip)</div>' +
            '<div class="rz-sk-seg">' +
              '<button type="button" id="rz-sk-classic" class="active">CLASSIC (STEVE)</button>' +
              '<button type="button" id="rz-sk-slim">SLIM (ALEX)</button>' +
            '</div>' +
            '<button type="button" class="rz-sk-btn rz-sk-apply" id="rz-sk-apply">APPLY SKIN</button>' +
            '<button type="button" class="rz-vip-btn" id="rz-vip-cape">JOIN DISCORD → VIP CAPE</button>' +
            '<div class="rz-sk-msg" id="rz-sk-msg"></div>' +
          '</div>' +
          '<div class="rz-sk-right">' +
            '<div class="rz-sk-tabs" id="rz-sk-tabs"></div>' +
            '<div class="rz-sk-grid" id="rz-sk-grid"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(skinsModal);
    document.getElementById('rz-sk-close').addEventListener('click', closeSkinsStudio);
    document.getElementById('rz-sk-flip').addEventListener('click', function () {
      skinFacing = skinFacing === 'front' ? 'back' : 'front';
      renderSkinsModal();
    });
    document.getElementById('rz-sk-classic').addEventListener('click', function () { skinVariant = 'classic'; renderSkinsModal(); });
    document.getElementById('rz-sk-slim').addEventListener('click', function () { skinVariant = 'slim'; renderSkinsModal(); });
    document.getElementById('rz-sk-import').addEventListener('click', function () {
      if (skinBusy) return;
      skinBusy = true; skinStatus = 'Opening PNG picker...'; skinStatusErr = false; renderSkinsModal();
      ipcRenderer.invoke('rz:pick-skin').then(function (r) {
        skinBusy = false;
        if (r && r.ok && r.skin) {
          skinSelId = r.skin.id;
          skinStatus = r.message || 'Custom skin imported!';
          skinStatusErr = false;
          loadSkinsData(true);
        } else {
          skinStatus = (r && r.message && r.message !== 'CANCELLED') ? r.message : '';
          skinStatusErr = !!(r && r.message && r.message !== 'CANCELLED');
          renderSkinsModal();
        }
      }).catch(function (e) { skinBusy = false; skinStatus = String(e.message || e); skinStatusErr = true; renderSkinsModal(); });
    });
    document.getElementById('rz-sk-reset').addEventListener('click', function () {
      if (skinBusy) return;
      skinBusy = true;
      ipcRenderer.invoke('rz:reset-skin').then(function (r) {
        skinBusy = false;
        skinStatus = (r && r.message) || 'Reset to default skin.';
        skinStatusErr = false;
        loadSkinsData(true);
      }).catch(function () { skinBusy = false; renderSkinsModal(); });
    });
    document.getElementById('rz-sk-apply').addEventListener('click', function () {
      if (skinBusy) return;
      var s = findSkin(skinSelId);
      if (!s) return;
      skinBusy = true; skinStatus = 'Applying ' + s.name + '...'; skinStatusErr = false; renderSkinsModal();
      ipcRenderer.invoke('rz:apply-skin', { id: s.id, variant: skinVariant }).then(function (r) {
        skinBusy = false;
        if (r && r.ok) {
          skinStatus = r.message || 'Skin applied!';
          skinStatusErr = false;
        } else {
          skinStatus = (r && r.message) || 'Could not apply skin';
          skinStatusErr = true;
        }
        loadSkinsData(true);
      }).catch(function (e) { skinBusy = false; skinStatus = String(e.message || e); skinStatusErr = true; renderSkinsModal(); });
    });
    document.getElementById('rz-vip-cape').addEventListener('click', function () {
      ipcRenderer.invoke('rz:toggle-vip-cape').then(function (r) {
        if (r && r.vipCapeUnlocked) {
          skinStatus = r.vipCapeEquipped ? 'VIP Discord Cape equipped!' : 'VIP Cape turned off.';
          skinStatusErr = false;
        }
        loadSkinsData(true);
      }).catch(function () {});
    });
  }

  function renderSkinsModal() {
    ensureSkinsModal();
    if (!skinsData) return;
    var all = allSkinsList();
    var eqId = skinsData.active && skinsData.active.id;
    var sel = findSkin(skinSelId) || findSkin(eqId);
    if (sel) skinSelId = sel.id;
    var cnt = document.getElementById('rz-sk-count');
    if (cnt) cnt.textContent = (skinsData.builtins || []).length + ' BUILT-IN' + ((skinsData.customs || []).length ? ' + ' + skinsData.customs.length + ' CUSTOM' : '');
    var nameEl = document.getElementById('rz-sk-name');
    if (nameEl && sel) nameEl.textContent = sel.name;
    var modeEl = document.getElementById('rz-sk-mode');
    if (modeEl) {
      if (skinsData.accountType === 'ms') modeEl.textContent = 'MICROSOFT UPLOAD (' + (skinsData.accountName || 'MSA') + ')';
      else modeEl.textContent = 'OFFLINE PACK (RyZoneSkin.zip)';
    }
    var flipEl = document.getElementById('rz-sk-flip');
    if (flipEl) flipEl.innerHTML = (skinFacing === 'front' ? 'FRONT' : 'BACK') + ' &#8635;';
    var cl = document.getElementById('rz-sk-classic');
    var sl = document.getElementById('rz-sk-slim');
    if (cl) cl.className = skinVariant === 'classic' ? 'active' : '';
    if (sl) sl.className = skinVariant === 'slim' ? 'active' : '';
    var applyBtn = document.getElementById('rz-sk-apply');
    if (applyBtn) { applyBtn.disabled = skinBusy; applyBtn.textContent = skinBusy ? 'APPLYING...' : (sel && sel.id === eqId ? 'RE-APPLY SKIN' : 'APPLY SKIN'); }
    var vipBtn = document.getElementById('rz-vip-cape');
    if (vipBtn) {
      if (skinsData.vipCapeUnlocked) {
        vipBtn.textContent = skinsData.vipCapeEquipped ? 'VIP CAPE: ON (DISCORD)' : 'VIP CAPE: OFF (EQUIP)';
        vipBtn.className = 'rz-vip-btn' + (skinsData.vipCapeEquipped ? ' eq' : '');
      } else {
        vipBtn.textContent = 'JOIN DISCORD → VIP CAPE';
        vipBtn.className = 'rz-vip-btn';
      }
    }
    var msgEl = document.getElementById('rz-sk-msg');
    if (msgEl) { msgEl.textContent = skinStatus; msgEl.className = 'rz-sk-msg' + (skinStatusErr ? ' err' : ''); }
    var pv = document.getElementById('rz-sk-preview');
    if (pv && sel && sel.dataUrl) {
      loadSkinImg(sel.dataUrl, function (im) { renderSkinCharacter(pv, im, skinFacing, skinVariant, 7); });
    }
    // Category tabs
    var tabsEl = document.getElementById('rz-sk-tabs');
    if (tabsEl) {
      var cats = ['ALL', 'PRO', 'HERO', 'CYBER', 'MAGIC', 'WILD'];
      if ((skinsData.customs || []).length) cats.splice(1, 0, 'CUSTOM');
      tabsEl.innerHTML = '';
      cats.forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'rz-sk-tab' + (skinCat === c ? ' active' : '');
        b.textContent = c === 'ALL' ? ('ALL (' + all.length + ')') : c;
        b.addEventListener('click', function () { skinCat = c; renderSkinsModal(); });
        tabsEl.appendChild(b);
      });
    }
    // Grid
    var grid = document.getElementById('rz-sk-grid');
    if (grid) {
      var filtered = all.filter(function (s) { return skinCat === 'ALL' || s.category === skinCat; });
      grid.innerHTML = '';
      filtered.forEach(function (s) {
        var card = document.createElement('div');
        card.className = 'rz-sk-card' + (s.id === skinSelId ? ' sel' : '') + (s.id === eqId ? ' eq' : '');
        if (s.id === eqId) {
          var badge = document.createElement('span');
          badge.className = 'rz-sk-eq';
          badge.textContent = 'ACTIVE';
          card.appendChild(badge);
        }
        if (s.source === 'custom') {
          var del = document.createElement('button');
          del.type = 'button';
          del.className = 'rz-sk-del';
          del.title = 'Delete custom skin';
          del.innerHTML = '&times;';
          del.addEventListener('click', function (ev) {
            ev.stopPropagation();
            ipcRenderer.invoke('rz:delete-skin', s.id).then(function () { loadSkinsData(true); });
          });
          card.appendChild(del);
        }
        var cv = document.createElement('canvas');
        cv.width = 48; cv.height = 64;
        card.appendChild(cv);
        var nm = document.createElement('b');
        nm.textContent = s.name;
        card.appendChild(nm);
        card.addEventListener('click', function () {
          skinSelId = s.id;
          skinVariant = s.variant === 'slim' ? 'slim' : 'classic';
          skinStatus = '';
          renderSkinsModal();
        });
        grid.appendChild(card);
        loadSkinImg(s.dataUrl, function (im) { renderSkinCharacter(cv, im, 'front', s.variant || 'classic', 2); });
      });
    }
  }

  function openSkinsStudio() {
    ensureSkinsModal();
    skinStatus = ''; skinStatusErr = false;
    skinsModal.classList.add('rz-sk-open');
    loadSkinsData(true);
  }
  function closeSkinsStudio() {
    if (skinsModal) skinsModal.classList.remove('rz-sk-open');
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
    try { if (layer && layer.style.display !== 'none') layer.style.display = 'none'; } catch (e) {}
    try { updateListOverlay(view); } catch (e) { /* ignore list errors */ }
    try { updatePhotoLayer(); } catch (e) { /* ignore photo errors */ }
    try { updatePanel(); } catch (e) { /* ignore panel errors */ }
    try { updateUpdateBanner(view); } catch (e) { /* ignore banner errors */ }
    try { updateSkinsButton(view); } catch (e) { /* ignore skins btn errors */ }
    try {
      if (view.fxEvent && view.fxEvent.seq && view.fxEvent.seq !== lastFxSeq) {
        lastFxSeq = view.fxEvent.seq;
        showFxToast(view.fxEvent);
      }
    } catch (e) { /* ignore fx errors */ }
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
        if (lastView.screen === 'mods' || lastView.screen === 'packs') updateListOverlay(lastView);
        if (panelWrap && panelWrap.style.display !== 'none') updatePanel();
      } else if (boot) {
        applyBoot();
      }
    } catch (e) { /* ignore */ }
  }
  function onResize() {
    try {
      if (lastView) {
        lastListRectKey = '';
        updateListOverlay(lastView);
        updatePhotoLayer();
        updateSkinsButton(lastView);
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
    getLastFx: function () { return lastFxPlayed; },
    pickImage: function (kind) { pickImage(kind === 'icon' ? 'icon' : 'bg'); },
    openSkins: function () { openSkinsStudio(); },
    closeSkins: function () { closeSkinsStudio(); }
  });

  // Automation hook (only when the launcher was started with RYZONE_TEST_HOOKS=1).
  if (testHooks) {
    contextBridge.exposeInMainWorld('RyZoneLauncherTest', {
      importImage: function (kind, filePath) {
        return ipcRenderer.invoke('rz:import-image', String(kind || ''), String(filePath || '')).catch(function (e) {
          return { ok: false, message: String((e && e.message) || e) };
        });
      },
      importSkin: function (filePath) {
        return ipcRenderer.invoke('rz:import-skin', String(filePath || '')).catch(function (e) {
          return { ok: false, message: String((e && e.message) || e) };
        });
      }
    });
  }
})();

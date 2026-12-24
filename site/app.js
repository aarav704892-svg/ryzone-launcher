/* RyZone Launcher website interactions — v2.5.0 (zero dependencies) */
(function () {
  const CFG = window.RYZONE_SITE || {};
  const MOB = CFG.mobile || {};

  // ---- Toast helper ----
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }

  // ---- Apply config.js values (PC + Mobile + Discord) ----
  document.querySelectorAll('.js-download').forEach(a => {
    if (CFG.downloadUrl) a.href = CFG.downloadUrl;
    if (CFG.fileName) a.setAttribute('download', CFG.fileName);
    a.addEventListener('click', () => {
      toast('Starting PC download: ' + (CFG.fileName || 'RyZone Launcher'));
    });
  });
  document.querySelectorAll('.js-size').forEach(el => { if (CFG.sizeMb) el.textContent = CFG.sizeMb; });
  document.querySelectorAll('.js-filename').forEach(el => { if (CFG.fileName) el.textContent = CFG.fileName; });
  document.querySelectorAll('.js-hash-full').forEach(el => { if (CFG.sha256) el.textContent = CFG.sha256; });
  document.querySelectorAll('.js-hash-short').forEach(el => {
    if (CFG.sha256) el.textContent = CFG.sha256.slice(0, 8) + '...' + CFG.sha256.slice(-7);
  });

  document.querySelectorAll('.js-mobile-download').forEach(a => {
    if (MOB.downloadUrl) a.href = MOB.downloadUrl;
    if (MOB.fileName) a.setAttribute('download', MOB.fileName);
    a.addEventListener('click', () => {
      toast('Starting Android download: ' + (MOB.fileName || 'RyZone Mobile APK'));
    });
  });
  document.querySelectorAll('.js-mobile-size').forEach(el => { if (MOB.sizeMb) el.textContent = MOB.sizeMb; });
  document.querySelectorAll('.js-mobile-filename').forEach(el => { if (MOB.fileName) el.textContent = MOB.fileName; });
  document.querySelectorAll('.js-mobile-hash-full').forEach(el => { if (MOB.sha256) el.textContent = MOB.sha256; });

  if (CFG.discordUrl) {
    document.querySelectorAll('.js-discord').forEach(a => { a.href = CFG.discordUrl; });
  }

  // ---- Copy SHA-256 ----
  document.querySelectorAll('.js-copy-hash').forEach(btn => {
    btn.addEventListener('click', async () => {
      const h = CFG.sha256 || '';
      try {
        await navigator.clipboard.writeText(h);
        toast('SHA-256 checksum copied!');
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = h;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        toast('SHA-256 checksum copied!');
      }
    });
  });

  // ---- Navbar scroll state ----
  const nav = document.getElementById('navbar');
  const onScroll = () => { if (nav) nav.classList.toggle('scrolled', window.scrollY > 12); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---- Live 6-Theme Switcher ----
  const THEMES = {
    red:     { name: 'Red & White',   img: './assets/screens/home.png',         dot: '#E11D48' },
    ocean:   { name: 'Ocean Blue',    img: './assets/screens/theme-ocean.png',  raw: true, dot: '#2563EB' },
    emerald: { name: 'Emerald',       img: './assets/screens/home.png',         dot: '#059669' },
    violet:  { name: 'Royal Purple',  img: './assets/screens/theme-violet.png', raw: true, dot: '#7C3AED' },
    sunset:  { name: 'Sunset Orange', img: './assets/screens/home.png',         dot: '#EA580C' },
    candy:   { name: 'Bubblegum',     img: './assets/screens/home.png',         dot: '#DB2777' }
  };
  let activeThemeColor = THEMES.red.dot;
  const navIcon = document.getElementById('nav-icon');
  const favicon = document.getElementById('favicon');
  const themeImg = document.getElementById('theme-preview-img');
  const themeLbl = document.getElementById('theme-preview-label');
  const themeLightbox = document.getElementById('theme-lightbox');

  function setTheme(id) {
    if (!THEMES[id]) id = 'red';
    activeThemeColor = THEMES[id].dot;
    document.documentElement.setAttribute('data-theme', id);
    const iconUrl = './assets/icons/' + id + '.png';
    if (navIcon) navIcon.src = iconUrl;
    if (favicon) favicon.href = iconUrl;
    document.querySelectorAll('[data-set-theme]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-set-theme') === id);
    });
    if (themeImg) {
      const t = THEMES[id];
      themeImg.src = t.img;
      themeImg.style.filter = t.raw ? 'none' : '';
      if (themeLightbox) themeLightbox.setAttribute('data-src', t.img);
    }
    if (themeLbl) themeLbl.textContent = 'Preview — ' + THEMES[id].name + ' Theme';
    try { localStorage.setItem('rz_site_theme', id); } catch (e) { /* ignore */ }
  }
  document.querySelectorAll('[data-set-theme]').forEach(btn => {
    btn.addEventListener('click', () => setTheme(btn.getAttribute('data-set-theme')));
  });
  try {
    const saved = localStorage.getItem('rz_site_theme');
    if (saved && THEMES[saved]) setTheme(saved);
  } catch (e) { /* ignore */ }

  // ---- Subtle Cinematic Hero Particles Canvas (respects reduced motion) ----
  const heroCanvas = document.getElementById('hero-canvas');
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (heroCanvas && !reduceMotion) {
    const ctx = heroCanvas.getContext('2d');
    const heroSection = heroCanvas.closest('.hero');
    let w = 0, h = 0, raf = 0;
    const COUNT = 26;
    const pts = [];
    function resize() {
      const rect = heroSection ? heroSection.getBoundingClientRect() : { width: window.innerWidth, height: 640 };
      w = heroCanvas.width = Math.max(320, Math.floor(rect.width));
      h = heroCanvas.height = Math.max(320, Math.floor(rect.height));
    }
    function init() {
      resize();
      pts.length = 0;
      for (let i = 0; i < COUNT; i++) {
        pts.push({
          x: Math.random() * w,
          y: Math.random() * h,
          s: 3 + Math.random() * 6,
          vx: (Math.random() - 0.5) * 0.28,
          vy: -0.18 - Math.random() * 0.34,
          a: 0.08 + Math.random() * 0.16,
          r: Math.random() * Math.PI
        });
      }
    }
    function tick() {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = activeThemeColor;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.x += p.vx;
        p.y += p.vy;
        p.r += 0.004;
        if (p.y < -16) { p.y = h + 12; p.x = Math.random() * w; }
        if (p.x < -16) p.x = w + 12;
        if (p.x > w + 16) p.x = -12;
        ctx.save();
        ctx.globalAlpha = p.a;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s);
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    }
    init();
    tick();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else raf = requestAnimationFrame(tick);
    });
  }

  // ---- Pixel-crisp Skin Head Renderers (64x64 MC skin -> 8x8 face + hat layer) ----
  document.querySelectorAll('canvas[data-skin]').forEach(canvas => {
    const src = canvas.getAttribute('data-skin');
    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 8, 8);
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8);   // base face
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);  // hat overlay
    };
    img.src = src;
  });

  // ---- Pixel-crisp VIP Cape Renderer (64x32 MC cape UV -> 10x16 back face) ----
  const capeCanvas = document.getElementById('vip-cape-canvas');
  if (capeCanvas) {
    const img = new Image();
    img.onload = () => {
      const ctx = capeCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 10, 16);
      ctx.drawImage(img, 1, 1, 10, 16, 0, 0, 10, 16); // cape back face
    };
    img.src = capeCanvas.getAttribute('data-cape');
  }

  // ---- Smooth Screenshot Crossfade Helper ----
  function swapImg(imgEl, src, alt) {
    if (!imgEl || !src || imgEl.getAttribute('src') === src) return;
    imgEl.classList.add('is-swapping');
    setTimeout(() => {
      imgEl.src = src;
      if (alt) imgEl.alt = alt;
      imgEl.onload = () => imgEl.classList.remove('is-swapping');
      setTimeout(() => imgEl.classList.remove('is-swapping'), 180);
    }, 110);
  }

  // ---- Hero mini-tabs ----
  const heroImg = document.getElementById('hero-img');
  const heroWrap = heroImg && heroImg.closest('.js-lightbox');
  document.querySelectorAll('.mini-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mini-tab').forEach(b => b.classList.toggle('active', b === btn));
      const src = btn.getAttribute('data-hero-src');
      const lbl = btn.getAttribute('data-hero-label');
      if (heroImg && src) {
        swapImg(heroImg, src, 'RyZone Launcher — ' + lbl);
        if (heroWrap) {
          heroWrap.setAttribute('data-src', src);
          heroWrap.setAttribute('data-alt', 'RyZone Launcher — ' + lbl);
        }
      }
    });
  });

  // ---- Interactive Gallery ----
  const SCREENS = {
    home: {
      title: 'RyZone Launcher — Home',
      kicker: '// 01 — Command Deck',
      heading: 'Launch in one click',
      desc: 'See your selected version, active account, mod status, Java runtime, and Turbo preset state right on the home screen.',
      src: './assets/screens/home.png',
      bullets: [
        'Big tactile PLAY button with live progress bar',
        'Minimizes itself automatically while Minecraft runs',
        'Top-bar Skins Studio & Discord VIP Cape buttons'
      ]
    },
    skins: {
      title: 'RyZone Launcher — Skins Studio',
      kicker: '// 02 — Skins Studio',
      heading: '30 cool skins + custom PNG + VIP Cape',
      desc: 'Open Skins Studio from the top bar on any screen. Browse 30 built-in skins, flip Front/Back preview, toggle Classic/Slim, import a custom 64×64 PNG, or equip your VIP Discord Cape.',
      src: './assets/screens/skins.png',
      bullets: [
        '30 original shaded Minecraft skins across PRO, HERO, CYBER, MAGIC & WILD',
        'Upload custom 64×64 (or legacy 64×32) PNG with local safety scan',
        'VIP Discord Cape synced locally via CustomSkinLoader/LocalSkin/capes/'
      ]
    },
    versions: {
      title: 'RyZone Launcher — Versions',
      kicker: '// 03 — Version Vault',
      heading: 'Every Minecraft version, cached offline',
      desc: 'Browse the full Mojang version manifest — releases, snapshots, old beta, and alpha — with instant filtering and search.',
      src: './assets/screens/versions.png',
      bullets: [
        'One-click chips: ALL, RELEASES, SNAPSHOTS, OLD VERSIONS',
        'Fast text search (e.g. 1.20, 24w, b1.7.3) & 7-row paging',
        'Manifest cached locally so it works without internet'
      ]
    },
    mods: {
      title: 'RyZone Launcher — Mods & FPS',
      kicker: '// 04 — Mod Forge',
      heading: 'Modrinth mods with real pictures',
      desc: 'Scroll through 25 Modrinth mods with real thumbnails, shimmer loading, animated checkmark bursts & sound FX on add.',
      src: './assets/screens/mods.png',
      bullets: [
        '25-item scrollable list with lazy-loaded icons & INSTALLED badges',
        'Animated adding toast + checkmark burst + synthesized Web Audio SFX',
        'One-click Turbo FPS Pack (up to 15 optimization mods)'
      ]
    },
    packs: {
      title: 'RyZone Launcher — Resource Packs',
      kicker: '// 05 — Resource Packs',
      heading: 'Search, preview, install & auto-enable',
      desc: 'Scroll through 25 top or searched Modrinth resource packs (and every installed pack) with adding animations & sound FX.',
      src: './assets/screens/packs.png',
      bullets: [
        '25-item scrollable browser + full INSTALLED view with REMOVE FX',
        'Works across vanilla and Fabric versions',
        'Auto-enables every .zip inside options.txt'
      ]
    },
    settings: {
      title: 'RyZone Launcher — Settings',
      kicker: '// 06 — Control Room',
      heading: 'RAM slider, preset toggle & Java info',
      desc: 'Smart low-RAM default (1024–2048 MB) instead of grabbing 4 GB on weak laptops, adjustable in 256 MB steps.',
      src: './assets/screens/settings.png',
      bullets: [
        'One-click LOW-END PRESET toggle (Turbo vs vanilla)',
        'Shows detected or auto-downloaded Java runtime path',
        'Direct shortcut to your game & launcher folder'
      ]
    },
    appearance: {
      title: 'RyZone Launcher — Appearance',
      kicker: '// 07 — Look & Feel',
      heading: 'Your theme, your background, your icon',
      desc: 'Six themes switch the whole Scratch interface and desktop shortcut icon. Import custom backgrounds and icons with on-device safety checks.',
      src: './assets/screens/appearance.png',
      bullets: [
        'Live photo strength slider (10–60%)',
        'PNG/JPG magic-byte check, real decode & metadata stripping',
        'Persisted across restarts & reflected on the loading screen'
      ]
    },
    accounts: {
      title: 'RyZone Launcher — Accounts',
      kicker: '// 08 — Identity',
      heading: 'Offline or official Microsoft sign-in',
      desc: 'Keep up to 5 accounts and switch in one click. Offline uses standard OfflinePlayer UUIDs; Microsoft uses device-code OAuth.',
      src: './assets/screens/accounts.png',
      bullets: [
        'Username-only offline accounts for solo & offline servers',
        'Official Microsoft device-code flow (no password entered)',
        'Silent refresh token support for returning sessions'
      ]
    },
    loading: {
      title: 'RyZone Launcher — Startup Loader',
      kicker: '// 09 — First Impression',
      heading: 'Pixel-art startup loading screen',
      desc: 'No blank window while the Scratch VM boots — enjoy four Minecraft-style pixel-art scenes, rotating facts, and your active theme.',
      src: './assets/screens/loading.png',
      bullets: [
        'Matches your selected theme, custom photo & custom icon',
        'Smooth compositor-only spinner & progress bar',
        'Rotating fun facts about RyZone features'
      ]
    }
  };

  const gImg = document.getElementById('gallery-img');
  const gTitle = document.getElementById('gallery-title');
  const gKicker = document.getElementById('gallery-kicker');
  const gHeading = document.getElementById('gallery-heading');
  const gDesc = document.getElementById('gallery-desc');
  const gBullets = document.getElementById('gallery-bullets');
  const gLightbox = document.getElementById('gallery-lightbox');

  document.querySelectorAll('[data-screen]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-screen');
      const s = SCREENS[key];
      if (!s) return;
      document.querySelectorAll('[data-screen]').forEach(b => b.classList.toggle('active', b === btn));
      swapImg(gImg, s.src, s.title);
      if (gTitle) gTitle.textContent = s.title;
      if (gKicker) gKicker.textContent = s.kicker;
      if (gHeading) gHeading.textContent = s.heading;
      if (gDesc) gDesc.textContent = s.desc;
      if (gLightbox) { gLightbox.setAttribute('data-src', s.src); gLightbox.setAttribute('data-alt', s.title); }
      if (gBullets) {
        gBullets.innerHTML = '';
        s.bullets.forEach(txt => {
          const li = document.createElement('li');
          li.textContent = txt;
          gBullets.appendChild(li);
        });
      }
    });
  });

  // ---- Mod stack filter ----
  document.querySelectorAll('[data-mod-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-mod-cat');
      document.querySelectorAll('[data-mod-cat]').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('#mod-grid .mod-card').forEach(card => {
        card.hidden = (cat !== 'all' && card.getAttribute('data-cat') !== cat);
      });
    });
  });

  // ---- FAQ accordion ----
  document.querySelectorAll('.faq-q').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      if (item) item.classList.toggle('open');
    });
  });

  // ---- Lightbox ----
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbClose = document.getElementById('lightbox-close');
  function openLightbox(src, alt) {
    if (!lb || !lbImg || !src) return;
    lbImg.src = src;
    lbImg.alt = alt || '';
    lb.classList.add('open');
  }
  function closeLightbox() {
    if (lb) lb.classList.remove('open');
  }
  document.querySelectorAll('.js-lightbox').forEach(el => {
    el.addEventListener('click', () => openLightbox(el.getAttribute('data-src'), el.getAttribute('data-alt')));
  });
  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lb) lb.addEventListener('click', e => { if (e.target === lb) closeLightbox(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });

  // ---- Scroll reveal ----
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.08 });
    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('in'));
  }
})();

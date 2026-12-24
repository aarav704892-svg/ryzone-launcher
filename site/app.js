/* RyZone Launcher website interactions (zero dependencies) */
(function () {
  const CFG = window.RYZONE_SITE || {};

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

  // ---- Apply config.js values ----
  document.querySelectorAll('.js-download').forEach(a => {
    if (CFG.downloadUrl) a.href = CFG.downloadUrl;
    if (CFG.fileName) a.setAttribute('download', CFG.fileName);
    a.addEventListener('click', () => {
      toast('Starting download: ' + (CFG.fileName || 'RyZone Launcher'));
    });
  });
  document.querySelectorAll('.js-size').forEach(el => { if (CFG.sizeMb) el.textContent = CFG.sizeMb; });
  document.querySelectorAll('.js-filename').forEach(el => { if (CFG.fileName) el.textContent = CFG.fileName; });
  document.querySelectorAll('.js-hash-full').forEach(el => { if (CFG.sha256) el.textContent = CFG.sha256; });
  document.querySelectorAll('.js-hash-short').forEach(el => {
    if (CFG.sha256) el.textContent = CFG.sha256.slice(0, 8) + '...' + CFG.sha256.slice(-7);
  });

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
    red: { name: 'Red & White', img: './assets/screens/home.png' },
    ocean: { name: 'Ocean Blue', img: './assets/screens/theme-ocean.png', raw: true },
    emerald: { name: 'Emerald', img: './assets/screens/home.png' },
    violet: { name: 'Royal Purple', img: './assets/screens/theme-violet.png', raw: true },
    sunset: { name: 'Sunset Orange', img: './assets/screens/home.png' },
    candy: { name: 'Bubblegum', img: './assets/screens/home.png' }
  };
  const navIcon = document.getElementById('nav-icon');
  const favicon = document.getElementById('favicon');
  const themeImg = document.getElementById('theme-preview-img');
  const themeLbl = document.getElementById('theme-preview-label');
  const themeLightbox = document.getElementById('theme-lightbox');

  function setTheme(id) {
    if (!THEMES[id]) id = 'red';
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

  // ---- Hero mini-tabs ----
  const heroImg = document.getElementById('hero-img');
  const heroWrap = heroImg && heroImg.closest('.js-lightbox');
  document.querySelectorAll('.mini-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mini-tab').forEach(b => b.classList.toggle('active', b === btn));
      const src = btn.getAttribute('data-hero-src');
      const lbl = btn.getAttribute('data-hero-label');
      if (heroImg && src) {
        heroImg.src = src;
        heroImg.alt = 'RyZone Launcher — ' + lbl;
        if (heroWrap) {
          heroWrap.setAttribute('data-src', src);
          heroWrap.setAttribute('data-alt', 'RyZone Launcher — ' + lbl);
        }
      }
    });
  });

  // ---- Interactive Gallery ----
  const SCREENS = {
    skins: {
      title: 'RyZone Launcher — Skins Studio',
      kicker: '// 09 — Skins Studio',
      heading: '30 cool skins + custom PNG import',
      desc: 'Open Skins Studio from the top bar on any screen. Browse 30 built-in skins by category, flip Front/Back preview, toggle Classic/Slim, or import your own 64×64 PNG.',
      src: './assets/screens/skins.png',
      bullets: [
        '30 original shaded Minecraft skins across PRO, HERO, CYBER, MAGIC & WILD',
        'Upload custom 64×64 (or legacy 64×32) PNG with local safety scan',
        'Applies offline via RyZoneSkin.zip (+ CustomSkinLoader) or uploads directly to Microsoft'
      ]
    },
    home: {
      title: 'RyZone Launcher — Home',
      kicker: '// 01 — Command Deck',
      heading: 'Launch in one click',
      desc: 'See your selected version, active account, mod status, Java runtime, and Turbo preset state right on the home screen.',
      src: './assets/screens/home.png',
      bullets: [
        'Big tactile PLAY button with live progress bar',
        'Minimizes itself automatically while Minecraft runs',
        'Quick-jump cards straight to Versions, Accounts & Settings'
      ]
    },
    versions: {
      title: 'RyZone Launcher — Versions',
      kicker: '// 02 — Version Vault',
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
      kicker: '// 03 — Mod Forge',
      heading: 'Modrinth mods with real pictures',
      desc: 'Scroll through 25 Modrinth mods with real thumbnails, shimmer loading, animated checkmark bursts & sound FX on add. Dependencies resolve automatically per version.',
      src: './assets/screens/mods.png',
      bullets: [
        '25-item scrollable list with lazy-loaded icons & INSTALLED badges',
        'Animated adding toast + checkmark burst + synthesized Web Audio SFX',
        'One-click Turbo FPS Pack (up to 15 optimization mods)'
      ]
    },
    packs: {
      title: 'RyZone Launcher — Resource Packs',
      kicker: '// 04 — Resource Packs',
      heading: 'Search, preview, install & auto-enable',
      desc: 'Scroll through 25 top or searched Modrinth resource packs (and every installed pack) with adding animations & sound FX. RyZone auto-enables every .zip in options.txt.',
      src: './assets/screens/packs.png',
      bullets: [
        '25-item scrollable browser + full INSTALLED view with REMOVE FX',
        'Works across vanilla and Fabric versions',
        'Leaves all your other options.txt settings untouched'
      ]
    },
    settings: {
      title: 'RyZone Launcher — Settings',
      kicker: '// 05 — Control Room',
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
      kicker: '// 06 — Look & Feel',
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
      kicker: '// 07 — Identity',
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
      kicker: '// 08 — First Impression',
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
      if (gImg) { gImg.src = s.src; gImg.alt = s.title; }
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

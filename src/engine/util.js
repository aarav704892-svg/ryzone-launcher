'use strict';
// Small networking / filesystem helpers shared by the launcher engine.
// Uses only Node built-ins so it runs both in Electron 22's main process (Node 16) and newer Node.

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const UA = 'RyZoneLauncher/2.1.0 (Scratch-built launcher; +https://github.com/)';
const agents = {
  'https:': new https.Agent({ keepAlive: true, maxSockets: 24 }),
  'http:': new http.Agent({ keepAlive: true, maxSockets: 24 })
};

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function rmrf(target) {
  try { fs.rmSync(target, { recursive: true, force: true }); } catch (e) { /* ignore */ }
}

function exists(p) {
  try { fs.accessSync(p); return true; } catch (e) { return false; }
}

function sha1File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha1');
    const s = fs.createReadStream(file);
    s.on('data', d => h.update(d));
    s.on('end', () => resolve(h.digest('hex')));
    s.on('error', reject);
  });
}

function md5(str) {
  return crypto.createHash('md5').update(str).digest('hex');
}

function formatBytes(n) {
  if (!n || n < 0) return '0 B';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
  if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}

function formatCount(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n || 0);
}

// Basic HTTP(S) request with redirect handling. Returns { status, headers, body: Buffer }.
function request(url, opts, redirects, redirectState) {
  opts = opts || {};
  redirects = redirects || 0;
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { return reject(new Error('Bad URL: ' + url)); }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return reject(new Error('Unsupported protocol: ' + u.protocol));
    const lib = u.protocol === 'http:' ? http : https;
    const method = (opts.method || 'GET').toUpperCase();
    const headers = Object.assign({ 'User-Agent': UA, 'Accept': '*/*' }, opts.headers || {});
    let body = opts.body;
    if (body != null && typeof body === 'string') body = Buffer.from(body);
    if (body && !headers['Content-Length']) headers['Content-Length'] = Buffer.byteLength(body);
    const req = lib.request({
      protocol: u.protocol,
      hostname: u.hostname,
      port: u.port || undefined,
      path: u.pathname + u.search,
      method,
      headers,
      agent: agents[u.protocol],
      timeout: opts.timeout || 30000
    }, res => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && status !== 304 && res.headers.location) {
        res.resume();
        if (redirects > 10) return reject(new Error('Too many redirects'));
        let next;
        try { next = new URL(res.headers.location, u).href; } catch (e) { return reject(new Error('Bad redirect')); }
        const keep = status === 307 || status === 308;
        const nextOpts = Object.assign({}, opts);
        if (!keep && method !== 'GET' && method !== 'HEAD') {
          nextOpts.method = 'GET';
          nextOpts.body = null;
          nextOpts.headers = Object.assign({}, opts.headers || {});
          delete nextOpts.headers['Content-Type'];
          delete nextOpts.headers['Content-Length'];
        }
        return resolve(request(next, nextOpts, redirects + 1));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('timeout', () => { req.destroy(new Error('Request timed out')); });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function getJson(url, opts) {
  opts = opts || {};
  const res = await request(url, opts);
  if (res.status < 200 || res.status >= 300) {
    let snippet = '';
    try { snippet = res.body.toString('utf8').replace(/\s+/g, ' ').slice(0, 200); } catch (e) { /* ignore */ }
    const err = new Error('HTTP ' + res.status + ' from ' + shortUrl(url) + (snippet ? ' (' + snippet + ')' : ''));
    err.status = res.status;
    err.isHttp = true;
    throw err;
  }
  try {
    return JSON.parse(res.body.toString('utf8'));
  } catch (e) {
    throw new Error('Invalid JSON from ' + shortUrl(url));
  }
}

function postJson(url, obj, opts) {
  opts = Object.assign({}, opts || {});
  opts.method = 'POST';
  opts.headers = Object.assign({ 'Content-Type': 'application/json', 'Accept': 'application/json' }, opts.headers || {});
  opts.body = JSON.stringify(obj);
  return getJson(url, opts);
}

function postForm(url, params, opts) {
  opts = Object.assign({}, opts || {});
  opts.method = 'POST';
  opts.headers = Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' }, opts.headers || {});
  const body = new URLSearchParams(params).toString();
  opts.body = body;
  return getJson(url, opts);
}

function shortUrl(url) {
  try { const u = new URL(url); return u.hostname + u.pathname; } catch (e) { return String(url).slice(0, 60); }
}

// Streams a URL to a file. Follows redirects. Returns { received, total }.
function downloadTo(url, destPath, onProgress, redirects) {
  redirects = redirects || 0;
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { return reject(new Error('Bad URL: ' + URL)); }
    const lib = u.protocol === 'http:' ? http : https;
    const req = lib.get({
      hostname: u.hostname,
      port: u.port || undefined,
      path: u.pathname + u.search,
      headers: { 'User-Agent': UA, 'Accept': '*/*' },
      agent: agents[u.protocol],
      timeout: 60000
    }, res => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        if (redirects > 10) return reject(new Error('Too many redirects'));
        let next;
        try { next = new URL(res.headers.location, u).href; } catch (e) { return reject(new Error('Bad redirect')); }
        return downloadTo(next, destPath, onProgress, redirects + 1).then(resolve, reject);
      }
      if (status !== 200) {
        res.resume();
        return reject(new Error('HTTP ' + status + ' downloading ' + shortUrl(url)));
      }
      const total = parseInt(res.headers['content-length'] || '0', 10) || 0;
      const out = fs.createWriteStream(destPath);
      let received = 0;
      let lastTick = 0;
      res.on('data', c => {
        received += c.length;
        const now = Date.now();
        if (onProgress && (now - lastTick > 150 || received === total)) {
          lastTick = now;
          try { onProgress(received, total); } catch (e) { /* ignore */ }
        }
      });
      res.on('error', err => { try { out.destroy(); } catch (e) {} reject(err); });
      out.on('error', reject);
      out.on('finish', () => resolve({ received, total }));
      res.pipe(out);
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(new Error('Download timed out')); });
  });
}

// Download a file if missing / wrong size. Returns 'cached' or 'downloaded'.
async function downloadFile(url, destPath, opts) {
  opts = opts || {};
  ensureDir(path.dirname(destPath));
  if (exists(destPath)) {
    let ok = false;
    try {
      const st = fs.statSync(destPath);
      if (opts.size != null) ok = st.size === opts.size;
      else ok = st.size > 0;
    } catch (e) { ok = false; }
    if (ok && opts.verifyCachedSha1) {
      try { ok = (await sha1File(destPath)) === opts.sha1; } catch (e) { ok = false; }
    }
    if (ok) return 'cached';
  }
  const part = destPath + '.part';
  try {
    await downloadTo(url, part, opts.onProgress);
    if (opts.sha1) {
      const got = await sha1File(part);
      if (got !== opts.sha1) throw new Error('Checksum mismatch for ' + path.basename(destPath));
    }
    try { if (exists(destPath)) fs.unlinkSync(destPath); } catch (e) { /* ignore */ }
    fs.renameSync(part, destPath);
    return 'downloaded';
  } catch (e) {
    try { if (exists(part)) fs.unlinkSync(part); } catch (e2) { /* ignore */ }
    throw e;
  }
}

// Run async worker over items with bounded concurrency.
async function pool(items, concurrency, worker) {
  let index = 0;
  let firstError = null;
  const runners = [];
  const n = Math.min(concurrency, items.length);
  for (let i = 0; i < n; i++) {
    runners.push((async () => {
      while (true) {
        if (firstError) return;
        const my = index++;
        if (my >= items.length) return;
        try {
          await worker(items[my], my);
        } catch (e) {
          if (!firstError) firstError = e;
          return;
        }
      }
    })());
  }
  await Promise.all(runners);
  if (firstError) throw firstError;
}

function cleanAscii(str, maxLen) {
  let s = String(str == null ? '' : str);
  s = s.replace(/[\r\n\t]+/g, ' ').replace(/[^\x20-\x7E]/g, '?');
  if (maxLen && s.length > maxLen) s = s.slice(0, Math.max(0, maxLen - 3)) + '...';
  return s;
}

function wrapText(text, cols, maxLines) {
  const out = [];
  const lines = String(text == null ? '' : text).split(/\r?\n/);
  for (const line of lines) {
    const clean = cleanAscii(line, 0);
    if (clean.length === 0) { out.push(''); continue; }
    for (let i = 0; i < clean.length; i += cols) out.push(clean.slice(i, i + cols));
  }
  if (maxLines && out.length > maxLines) return out.slice(out.length - maxLines);
  return out;
}

module.exports = {
  UA, ensureDir, rmrf, exists, sha1File, md5, formatBytes, formatCount,
  request, getJson, postJson, postForm, downloadTo, downloadFile, pool,
  cleanAscii, wrapText, shortUrl
};

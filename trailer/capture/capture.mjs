// Plays the real game in a headless browser on a virtual clock and saves every frame.
//   node capture/capture.mjs [clip ...]      (the game dev server must run: npx vite --port 5180)
// Output: public/footage/<clip>.mp4 (2560×1440, 60 fps) + public/footage/taps.json + stills.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const GAME = process.env.GAME_URL || 'http://localhost:5180/';
const OUT = path.join(root, 'public', 'footage');
const TMP = path.join(root, 'capture', '.frames');
const FPS = 60;
const W = 1920;
const H = 1080;
const DPR = 2;
const shim = fs.readFileSync(path.join(here, 'virtual-time.js'), 'utf8');

function chromePath() {
  const base = path.join(root, 'node_modules', '.remotion', 'chrome-headless-shell');
  const find = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { const r = find(p); if (r) return r; } else if (/^chrome-headless-shell(\.exe)?$/.test(e.name)) return p;
    }
    return null;
  };
  return find(base);
}

const settings = (theme) => ({ sound: true, musicVol: 0, sfxVol: 0.8, theme, tutorialSeen: true, coach: 1 });

async function open({ theme = 'night', query = '', viewport = { width: W, height: H, deviceScaleFactor: DPR } } = {}) {
  const browser = await puppeteer.launch({
    executablePath: chromePath(),
    headless: 'shell',
    protocolTimeout: 60000,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required', '--font-render-hinting=none'],
  });
  const page = await browser.newPage();
  await page.setViewport(viewport);
  page.on('pageerror', (e) => console.warn('  page error:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.warn('  console:', m.text().slice(0, 200)); });
  page.on('dialog', (d) => { console.warn('  dialog:', d.message()); d.dismiss(); });
  await page.evaluateOnNewDocument(shim);
  await page.evaluateOnNewDocument((s) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('meltdown:v1', JSON.stringify({ v: 1, days: {}, settings: s }));
      sessionStorage.setItem('seeded', '1');
    }
  }, settings(theme));
  await page.goto(GAME + query, { waitUntil: 'domcontentloaded' });
  // let the virtual clock run (without recording) until the preloader is gone
  for (let i = 0; i < 4000; i++) {
    await page.evaluate(() => window.__vt.step(1000 / 60));
    const ready = await page.evaluate(() => !!window.__meltdown && !document.body.classList.contains('is-loading') && document.fonts.status === 'loaded');
    if (ready) break;
    await new Promise((r) => setTimeout(r, 4));
  }
  const cdp = await page.createCDPSession();
  const s = { browser, page, cdp, clip: null, frame: 0, taps: [] };
  return s;
}

async function step(s, record) {
  await s.page.evaluate(() => window.__vt.step(1000 / 60));
  if (!record || !s.clip) return;
  const t0 = Date.now();
  const { data } = await s.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true });
  if (process.env.DEBUG || Date.now() - t0 > 3000) console.log(`  frame ${s.frame}: ${Date.now() - t0} ms`);
  fs.writeFileSync(path.join(TMP, s.clip, `${String(s.frame).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
  s.frame++;
}
const wait = async (s, sec, record = true) => { for (let k = 0; k < Math.round(sec * FPS); k++) await step(s, record); };

function begin(s, name) {
  s.clip = name;
  s.frame = 0;
  fs.rmSync(path.join(TMP, name), { recursive: true, force: true });
  fs.mkdirSync(path.join(TMP, name), { recursive: true });
  console.log(`● ${name}`);
}
function end(s) {
  const name = s.clip;
  const out = path.join(OUT, `${name}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(TMP, name, '%05d.jpg'),
    '-vf', 'scale=2560:1440:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-g', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  console.log(`  → ${path.relative(root, out)} (${s.frame} frames)`);
  fs.rmSync(path.join(TMP, name), { recursive: true, force: true });
  s.clip = null;
}

async function tapEl(s, selector, { record = true, pause = 0 } = {}) {
  const r = await s.page.evaluate((sel) => {
    const el = typeof sel === 'string' ? document.querySelector(sel) : null;
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, selector);
  if (!r) throw new Error(`no element ${selector}`);
  await tapAt(s, r.x, r.y, { record });
  if (pause) await wait(s, pause, record);
}
async function tapAt(s, x, y, { record = true } = {}) {
  if (record && s.clip) s.taps.push({ clip: s.clip, frame: s.frame, x, y });
  await s.page.mouse.move(x, y);
  await s.page.mouse.down();
  await step(s, record);
  await s.page.mouse.up();
}
const tileSel = (i) => `#icicle .tile[data-i="${i}"], .icicle .tile[data-i="${i}"]`;
async function tapTile(s, i, opts) {
  const r = await s.page.evaluate((i) => {
    const t = document.querySelector(`.tile[data-i="${i}"]`);
    const b = t.querySelector('.tile__block').getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, i);
  await tapAt(s, r.x, r.y, opts);
}

// index to melt so the active icicle follows its best route; null if it is done
async function nextMelt(s) {
  return s.page.evaluate(() => {
    const { board, lex } = window.__meltdown;
    const ice = board.ice;
    if (ice.done) return null;
    const route = lex.bestScore(ice.word).route.filter((m) => m.move === 'melt' || m.move === 'melt*');
    const next = route[0]?.word;
    const w = ice.word;
    for (let i = 0; i < w.length; i++) if (w.slice(0, i) + w.slice(i + 1) === next) return i;
    const ok = ice.validMeltIndices();
    return ok.length ? ok[0] : null;
  });
}
async function badIndex(s, avoid = []) {
  return s.page.evaluate((avoid) => {
    const ice = window.__meltdown.board.ice;
    const ok = ice.validMeltIndices();
    const bad = [...ice.word].map((_, i) => i).filter((i) => !ok.includes(i) && !avoid.includes(i));
    return bad.length ? bad[Math.floor(bad.length / 2)] : null;
  }, avoid);
}
async function melt(s, { gap = 0.42, after = 1.25, record = true } = {}) {
  const i = await nextMelt(s);
  if (i === null) return false;
  await tapTile(s, i, { record });
  await wait(s, gap, record);
  await tapTile(s, i, { record });
  await wait(s, after, record);
  return true;
}
const busy = (s) => s.page.evaluate(() => window.__meltdown.board.busy);
async function settle(s, record) { for (let k = 0; k < 400 && (await busy(s)); k++) await step(s, record); }
async function finishIcicle(s, { keep = 0, record = false } = {}) {
  // melt along the best route until `keep` melts are left (fast, not recorded)
  for (let guard = 0; guard < 20; guard++) {
    const left = await s.page.evaluate(() => {
      const { board, lex } = window.__meltdown;
      return board.ice.done ? 0 : lex.bestScore(board.ice.word).route.filter((m) => m.move !== 'freeze').length;
    });
    if (left <= keep) return;
    await melt(s, { gap: 0.1, after: 0.1, record });
    await settle(s, record);
  }
}
const selectTab = (s, i) => s.page.evaluate((i) => window.__meltdown.board.select(i, { animate: false }), i);

// ------------------------------------------------------------------ clips
const CLIPS = {
  // the title screen, then Play → The Big Melt → the board
  async title() {
    const s = await open();
    begin(s, 'title');
    await wait(s, 2.6);
    await tapEl(s, '.daycard__play');
    await wait(s, 3.6);
    end(s);
    await s.browser.close();
    return s.taps;
  },
  // melts, a miss that cracks the ice, more melts, the full-melt card, the day finale and the report
  async play() {
    const s = await open({ query: '#play' });
    await wait(s, 2.8, false);
    begin(s, 'melt');
    await wait(s, 0.5);
    await melt(s, { after: 1.15 });
    await melt(s, { after: 1.15 });
    await melt(s, { after: 1.3 });
    end(s);

    begin(s, 'crack');
    await wait(s, 0.35);
    const b1 = await badIndex(s);
    await tapTile(s, b1); await wait(s, 0.4); await tapTile(s, b1);
    await wait(s, 1.15);
    const b2 = await badIndex(s, [b1]);
    if (b2 !== null) { await tapTile(s, b2); await wait(s, 0.35); await tapTile(s, b2); }
    await wait(s, 1.6);
    end(s);

    await s.browser.close();
    return s.taps;
  },
  // the last melt of the first icicle and its result card
  async won() {
    const s = await open({ query: '#play' });
    await wait(s, 2.8, false);
    await finishIcicle(s, { keep: 1 });
    await wait(s, 0.4, false);
    begin(s, 'won');
    await wait(s, 0.3);
    await melt(s, { after: 3.4 });
    end(s);
    await s.browser.close();
    return s.taps;
  },
  // all three icicles done: the last melt, the day finale and the report
  async finale() {
    const s = await open({ query: '#play' });
    await wait(s, 2.8, false);
    for (const k of [0, 1]) {
      await selectTab(s, k); await wait(s, 0.6, false);
      await finishIcicle(s, { keep: 0 });
      await wait(s, 1.6, false);
    }
    await selectTab(s, 2); await wait(s, 0.8, false);
    await finishIcicle(s, { keep: 1 });
    await wait(s, 0.5, false);
    begin(s, 'finale');
    await wait(s, 0.3);
    await melt(s, { after: 7.2 });
    end(s);

    // the share card as a still
    const png = await s.page.evaluate(async () => {
      const g = window.__meltdown;
      const { drawStoryCard } = await import('/src/ui/storycard.js');
      const d = g.board.day;
      const c = await drawStoryCard({ dayNo: d, dateLabel: g.cal.label(d), forecast: g.cal.forecast(d)?.name, icicles: g.board.icicles, streak: 1 });
      return c.toDataURL('image/png');
    });
    fs.writeFileSync(path.join(OUT, 'story-card.png'), Buffer.from(png.split(',')[1], 'base64'));

    // stats
    await s.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await wait(s, 0.3, false);
    begin(s, 'stats');
    await tapEl(s, '.bar [data-action="stats"]');
    await wait(s, 2.6);
    end(s);
    await s.browser.close();
    return s.taps;
  },
  // the same game at noon
  async day() {
    const s = await open({ theme: 'day', query: '?day=13' });
    await wait(s, 2.8, false);
    await selectTab(s, 1); await wait(s, 0.6, false);
    begin(s, 'day');
    await wait(s, 0.4);
    await melt(s, { after: 1.2 });
    await melt(s, { after: 1.4 });
    end(s);
    await s.browser.close();
    return s.taps;
  },
  // still screenshots for the repository README: node capture/capture.mjs shots
  async shots() {
    const dir = path.resolve(root, '..', 'docs', 'screenshots');
    fs.mkdirSync(dir, { recursive: true });
    const shot = async (s, name) => {
      const { data } = await s.cdp.send('Page.captureScreenshot', { format: 'png' });
      const raw = path.join(TMP, `${name}.png`);
      fs.writeFileSync(raw, Buffer.from(data, 'base64'));
      // 1600 px wide is sharp on GitHub and keeps the repository small
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-vf', 'scale=\'min(1600,iw)\':-1:flags=lanczos', path.join(dir, `${name}.png`)]);
      fs.rmSync(raw);
      console.log(`  → docs/screenshots/${name}.png`);
    };
    const closeDialogs = (s) => s.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    const only = process.env.SHOTS; // e.g. SHOTS=mobile to retake one group
    // night: the title, the board mid-melt, the result card and its melt tree
    let s;
    if (!only || only === 'night') {
    s = await open();
    await wait(s, 4, false);
    await shot(s, 'title');
    await tapEl(s, '.daycard__play', { record: false });
    await wait(s, 4, false);
    await melt(s, { record: false, after: 1.6 });
    await shot(s, 'board');
    await finishIcicle(s, { keep: 0 });
    await wait(s, 3, false);
    await shot(s, 'full-melt');
    await tapEl(s, '[data-res="tree"]', { record: false });
    await wait(s, 2, false);
    await shot(s, 'melt-tree');
    await closeDialogs(s);
    await tapEl(s, '.bar [data-action="howto"]', { record: false });
    await wait(s, 2.5, false);
    await shot(s, 'how-to-play');
    await closeDialogs(s);
    await tapEl(s, '.bar [data-action="archive"]', { record: false });
    await wait(s, 1.5, false);
    await shot(s, 'archive');
    await s.browser.close();
    }
    if (!only || only === 'day') {

    // noon, and the board on a phone
    s = await open({ theme: 'day', query: '#play' });
    await wait(s, 3, false);
    await melt(s, { record: false, after: 1.6 });
    await shot(s, 'light-theme');
    await s.browser.close();
    }
    s = await open({ query: '#play', viewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } });
    await wait(s, 3, false);
    await melt(s, { record: false, after: 1.6 });
    await shot(s, 'mobile');
    await s.browser.close();
    return [];
  },
};

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIPS);
const tapsFile = path.join(OUT, 'taps.json');
const all = fs.existsSync(tapsFile) ? JSON.parse(fs.readFileSync(tapsFile, 'utf8')) : {};
for (const name of want) {
  const t0 = Date.now();
  const taps = await CLIPS[name]();
  for (const t of taps) (all[t.clip] ||= []).length = 0;
  for (const t of taps) all[t.clip].push({ frame: t.frame, x: Math.round(t.x), y: Math.round(t.y) });
  console.log(`  ${name} done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
fs.writeFileSync(tapsFile, JSON.stringify(all, null, 1));

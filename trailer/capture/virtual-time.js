// Injected into the game page before any of its scripts run.
// Replaces the page's clocks with a virtual one so the capture script can step the game
// exactly 1/60 s at a time and screenshot every frame: timers, requestAnimationFrame,
// performance.now, Date and every CSS animation / transition follow window.__vt.t.
(() => {
  const realNow = performance.now.bind(performance);
  const RealDate = Date;
  const realDateNow = RealDate.now;
  const V = (window.__vt = {
    t: realNow(),
    dateBase: realDateNow(),
    timeBase: realNow(),
    timers: new Map(),
    rafs: new Map(),
    anims: new WeakMap(),
    seq: 1e7,
  });

  performance.now = () => V.t;
  const vDateNow = () => Math.round(V.dateBase + (V.t - V.timeBase));
  function VDate(...a) {
    if (!new.target) return new RealDate(vDateNow()).toString();
    return a.length ? new RealDate(...a) : new RealDate(vDateNow());
  }
  VDate.prototype = RealDate.prototype;
  VDate.now = vDateNow;
  VDate.UTC = RealDate.UTC;
  VDate.parse = RealDate.parse;
  window.Date = VDate;

  window.setTimeout = (fn, ms = 0, ...args) => {
    const id = V.seq++;
    V.timers.set(id, { at: V.t + Math.max(0, +ms || 0), fn, args, every: null });
    return id;
  };
  window.setInterval = (fn, ms = 0, ...args) => {
    const id = V.seq++;
    const every = Math.max(1, +ms || 0);
    V.timers.set(id, { at: V.t + every, fn, args, every });
    return id;
  };
  window.clearTimeout = window.clearInterval = (id) => { V.timers.delete(id); };
  window.requestAnimationFrame = (cb) => { const id = V.seq++; V.rafs.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { V.rafs.delete(id); };

  const call = (fn, args) => {
    try { typeof fn === 'function' ? fn(...args) : (0, eval)(String(fn)); } catch (e) { console.error(e); }
  };

  V.step = (dt) => {
    const target = V.t + dt;
    for (let guard = 0; guard < 5000; guard++) {
      let id = null; let tm = null;
      for (const [k, v] of V.timers) if (v.at <= target && (!tm || v.at < tm.at)) { id = k; tm = v; }
      if (!tm) break;
      V.t = Math.max(V.t, tm.at);
      if (tm.every != null) tm.at += tm.every; else V.timers.delete(id);
      call(tm.fn, tm.args);
    }
    V.t = target;
    const cbs = [...V.rafs.values()];
    V.rafs.clear();
    for (const cb of cbs) call(cb, [V.t]);
    // CSS animations and transitions: hold them still and set their clock by hand
    for (const a of document.getAnimations()) {
      let start = V.anims.get(a);
      if (start === undefined) {
        start = V.t - (a.currentTime || 0);
        V.anims.set(a, start);
        a.playbackRate = 0;
      }
      try { a.currentTime = (V.t - start) * 1; } catch { /* finished */ }
    }
  };
})();

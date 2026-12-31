// Pictures, camera, David, things and effects
(function (BR) {
  const C = BR.config, M = BR.manifest, { pos, ground } = BR.physics, { terrain } = BR, K = C.colours;
  const VIEW_W = C.screen.width / C.screen.zoom, VIEW_H = C.screen.height / C.screen.zoom, ORDER = ['teton', 'yellowstone', 'glacier'], PARK_SECONDS = 60, FADE = 4;
  const img = {}, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), deg = Math.PI / 180;

  function load(progress) {
    const files = new Set(Object.values(M.elements).map(e => e.file).concat(Object.values(M.david.moves).map(e => e.file), Object.values(M.backgrounds.parks).flatMap(p => p.layers.map(l => l.file))));
    let done = 0;
    return Promise.all([...files].map(f => new Promise((ok, no) => { const i = new Image(); i.onload = () => { img[f] = i; progress(++done / files.size); ok(); }; i.onerror = () => no(new Error(`Missing picture: assets/${f}`)); i.src = `assets/${f}`; })));
  }
  function thing(c, name, x, y, r = 0, s = 1, frame = 0) {
    const e = M.elements[name], k = e.worldScale * s, im = img[e.file];
    c.save(); c.translate(x, y); if (r) c.rotate(r); c.scale(k, k);
    if (e.frame) { const [w, h] = e.frame; c.drawImage(im, frame % e.cols * w, Math.floor(frame / e.cols) * h, w, h, -e.anchor[0], -e.anchor[1], w, h); }
    else c.drawImage(im, -e.anchor[0], -e.anchor[1]);
    c.restore();
  }
  function david(c, move, frame, x, y, lean = 0, turn = 0, size = 1) {
    const m = M.david.moves[move], k = M.david.worldScale * size, [w, h] = m.frame, f = clamp(Math.floor(frame), 0, m.frames - 1);
    c.save(); c.translate(x, y); c.rotate(lean); c.scale(k, k);
    if (turn) { const dy = m.pivot[1] - m.feet[1]; c.translate(0, dy); c.rotate(turn); c.translate(0, -dy); }
    c.drawImage(img[m.file], f % m.cols * w, Math.floor(f / m.cols) * h, w, h, -m.feet[0], -m.feet[1], w, h); c.restore();
  }
  function parkLayers(c, name, w, h, px, alpha) {
    const p = M.backgrounds.parks[name], W = p.size[0] / p.size[1] * h; c.globalAlpha = alpha;
    for (const l of p.layers) { const off = ((px * l.speed) % W + W) % W; for (let x = -off; x < w; x += W) c.drawImage(img[l.file], x, 0, W + .7, h); }
    c.globalAlpha = 1;
  }

  class View {
    constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false }); this.fit(); this.reset(0); }
    // The size comes from the canvas itself, not from the window: just after a turn, an iPhone can still report the old window size
    check() { if (this.cv.clientWidth !== this.w || this.cv.clientHeight !== this.h) this.fit(); }
    fit() {
      const r = Math.min(window.devicePixelRatio || 1, 3); this.w = this.cv.clientWidth || window.innerWidth; this.h = this.cv.clientHeight || window.innerHeight; this.cy = null;
      const k = Math.min(1, 2600 / (this.w * r)); this.r = r * k;   // very big screens: fewer pixels, same picture
      this.cv.width = Math.round(this.w * this.r); this.cv.height = Math.round(this.h * this.r);
      this.z = Math.min(this.w / VIEW_W, this.h / VIEW_H); this.VW = this.w / this.z; this.VH = this.h / this.z;
    }
    reset(park) { this.bits = []; this.pops = []; this.lean = 0; this.cy = null; this.shake = 0; this.first = park; this.time = 0; this.drops = 0; }

    camera(run, x, y, dt) {
      const s = run.s, m = run.m.surfs, H = this.VH; let look;
      if (run.phase === 'dead') look = y;
      else { const ax = s.x + s.v * .4, low = s.on || s.ride; look = low ? null : y + s.vy * .4 + .5 * C.physics.gravity * .16; for (const w of m) if (w.x0 <= ax && ax <= w.x1) { const v = w.y(ax); if (low ? look === null || Math.abs(v - y) < Math.abs(look - y) : v > y - 40 && v < look) look = v; } look ??= y; }
      const gy = terrain.under(m, x + 120, y - 60); let t = y * .55 + look * .45 - H * C.screen.davidFromTop;
      if (gy - y < C.screen.groundInViewWithin) t = Math.max(t, Math.min(gy + 48 - H, y - 165));
      if (this.cy === null) this.cy = t;
      if (!(run.dead && run.dead.floor === null)) { this.cy += (t - this.cy) * (1 - Math.exp(-dt * 3.6)); this.cy = clamp(this.cy, y + 110 - H, y - 150); }
      this.cx = x - this.VW * C.screen.davidFromLeft;
    }
    bit(name, x, y, vx, vy, life, o = {}) { if (this.bits.length < 160) this.bits.push({ name, x, y, vx, vy, life, t: 0, g: 900, r: 0, spin: 0, s: 1, ...o }); }
    burst(name, n, x, y, v, o = {}) { for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(), q = v * (.4 + .6 * Math.random()); this.bit(name, x, y, Math.cos(a) * q + (o.vx || 0), Math.sin(a) * q, .45 + .35 * Math.random(), { spin: (Math.random() - .5) * 14, ...o, vx: Math.cos(a) * q + (o.vx || 0) }); } }
    hear(e, run) {   // turns what happened into effects
      const v = run.s.v, puff = { g: -60, grow: 1, spin: 0 };
      if (e.type === 'points') this.pops.push({ t: 0, x: e.x, y: e.y, text: e.text, big: /[a-z]/i.test(e.text) });
      if (e.type === 'jump') this.burst('snow-puff', 4, e.x, e.y, 120, { ...puff, vx: v * .4 });
      if (e.type === 'land') { this.burst('snow-puff', 7, e.x + 20, e.y, 90 + Math.min(200, e.v * .16), { ...puff, vx: v * .7 }); if (e.v > 1100) this.shake = .18; }
      if (e.type === 'smash') this.burst('icicle-shard', 6, e.o.x, e.o.y - 40, 420, { vx: v * .6 });
      if (e.type === 'eat') this.burst('crumb', 6, e.o.x, e.o.y, 220, { vx: v * .8, col: { canelon: '#f8dc94', tortilla: '#f8cb48', croqueta: '#cf8630' }[e.o.k] });
      if (e.type === 'plank') this.burst('crumb', 4, e.x, e.y + 15, 170, { vx: v * .1, col: ['#a9683a', '#7d4a27', '#ffffff'], s: 1.3 });
      if (e.type === 'oil') this.burst('oil-drop', 9, e.o.x, e.o.y - 40, 320, { vx: v * .6, s: 1.5 });
      if (e.type === 'bounce' && e.o.k === 'pine') this.burst('snow-puff', 7, e.x, e.y - 110, 170, { g: 500, spin: 0 });
      if (e.type === 'board' || e.type === 'bounce' && e.o.k !== 'pine') this.burst('snow-puff', 5, e.x, e.y, 150, puff);
      if (e.type === 'present') this.burst('crumb', 14, e.x, e.y, 420, { vx: v * .4, col: ['#4fae4a', '#6cc763', '#ffd23e'], s: 1.7 });
      if (e.type === 'fiveFlags' || e.type === 'record') this.burst('crumb', 26, run.s.x + 40, run.s.y - 170, 520, { vx: v * .7, col: ['#c8202f', '#ffc72c'], s: 1.6 });
      if (e.type === 'crash') { if (e.how !== 'gap') { this.shake = .35; this.bit('hit-star', e.x + 34, e.y - 55, 0, 0, .3, { g: 0, grow: 2.5, s: 1.6 }); } if (e.how === 'mayo') this.burst('mayo-drop', 14, e.x + 25, e.y - 70, 420); else if (e.how !== 'gap') this.burst('snow-puff', 8, e.x, e.y, 200, puff); }
    }

    frame(run, alpha, dt, now, opt = {}) {
      const c = this.c, s = run.s, x = lerp(run.px, s.x, alpha), y = lerp(run.py, s.y, alpha); this.time += dt;
      this.camera(run, x, y, dt);
      const z = this.z * this.r, W = this.cv.width, H = this.cv.height, px = (x - run.x0) * z; let sx = 0, sy = 0;
      if (this.shake > 0) { this.shake -= dt; sx = Math.sin(now * 90) * this.shake * 26; sy = Math.cos(now * 77) * this.shake * 26; }
      c.setTransform(1, 0, 0, 1, 0, 0);
      const u = run.t / PARK_SECONDS, i = Math.floor(u), f = (u - i) * PARK_SECONDS; parkLayers(c, ORDER[(this.first + i) % 3], W, H, px, 1);
      if (f > PARK_SECONDS - FADE) parkLayers(c, ORDER[(this.first + i + 1) % 3], W, H, px, (f - PARK_SECONDS + FADE) / FADE);
      c.fillStyle = 'rgba(216,238,250,.2)'; c.fillRect(0, 0, W, H);
      const cx = this.cx + sx, cy = this.cy + sy; c.setTransform(z, 0, 0, z, -cx * z, -cy * z);
      terrain.draw(c, run.m.surfs, cx, cx + this.VW, cy + this.VH + 30, run.clock);
      this.things(c, run, x, cx, now);
      this.david(c, run, x, y, dt);
      this.effects(c, dt);
      if (opt.hits) this.hits(c, run, x);
    }
    things(c, run, dx, cx, now) {
      const S = run.m.surfs, t = run.clock;
      for (const o of run.m.objs) {
        const q = pos(o, dx, S); let X = q.x, Y = q.y; const k = o.k;
        if (X < cx - 130 || X > cx + this.VW + 130 || Y > 90000) continue;
        const gone = o.gone > 0 ? t - o.gone : 0;
        if (o.gone && k !== 'flag' && k !== 'icicle') { if (gone && gone < .16) thing(c, k === 'oil' ? 'olive-oil' : k, X, Y + (k === 'oil' ? 48 : 0), 0, 1 + gone * 4); continue; }
        let a = 0; for (const w of S) if (w.x0 <= X && X <= w.x1 && Math.abs(w.y(X) - Y) < 40) { a = Math.atan(w.slope(X)); if (!['canelon', 'tortilla', 'croqueta', 'mayo', 'oil'].includes(k)) Y = w.y(X); break; }
        const bob = Math.sin(now * 4 + X * .02) * 5;
        if (k === 'canelon' || k === 'tortilla') thing(c, k, X, Y + bob, 0);
        else if (k === 'croqueta') { const u = o.born ? clamp((t - o.born) / C.croquetas.flySeconds, 0, 1) : 1; if (u < 1) { X = lerp(o.fx, o.x, u); Y = lerp(o.fy, o.y, u) - 600 * u * (1 - u); } thing(c, k, X, Y + (u < 1 ? 0 : bob * .5), u < 1 ? u * 12 : 0); }
        else if (k === 'oil') thing(c, 'olive-oil', X, Y + 48 + bob * .6, a * .5);
        else if (k === 'icicle') thing(c, o.gone ? 'icicle-broken' : k, X, Y + 2, a);
        else if (k === 'flag') { const up = gone ? 1 + .25 * Math.exp(-gone * 5) * Math.cos(gone * 18) + .12 : 1; thing(c, k, X, Y + 3, 0, up, Math.floor((now / M.elements.flag.loopSeconds + X * .003) * 12 % 12 + 12) % 12); }
        else if (k === 'olive') { const R = 52 * .8; c.save(); c.translate(X, Y); c.rotate(a); c.translate(0, -R); c.rotate(X / R); c.translate(0, R); thing(c, 'olive', 0, 0); c.restore(); }
        else if (k === 'sled') {
          const press = o.used ? .22 * Math.exp(-(t - o.used) * 9) : 0; c.save(); c.translate(X, Y); c.rotate(a);
          if (o.n) thing(c, 'sled-chain', -70, -16); c.scale(1, 1 - press); thing(c, o.load ? 'sled-loaded' : 'sled-empty', 0, 0); c.restore();
        } else if (k === 'mayo') {
          const f = C.mayo, h = o.used ? 0 : clamp((X - dx - f.startsFallingWhenAhead) * 1.1, 0, f.fromHeight);
          if (h > 0) { c.fillStyle = `rgba(226,65,47,${.35 + .2 * Math.sin(now * 12)})`; c.beginPath(); c.ellipse(X, Y, 48, 9, a, 0, 7); c.fill(); thing(c, 'mayo-jar', X, Y - h - 34, h * .02, .9); }
          else { if (!o.splat) { o.splat = 1; this.burst('mayo-drop', 9, X, Y - 20, 330); BR.sound.play('splat'); } thing(c, 'mayo-splat', X, Y + 3, a); }
        } else {
          const u = o.used ? t - o.used : 9, dip = k === 'pine' || k === 'flan' ? Math.exp(-u * 5) * Math.sin(u * 22) : 0;
          c.save(); c.translate(X, Y + 2); c.rotate(k === 'pine' ? a * .3 : a); c.scale(1 + dip * .12, 1 - dip * (k === 'flan' ? .35 : .16)); thing(c, k, 0, 0); c.restore();
        }
      }
    }
    david(c, run, x, y, dt) {
      const s = run.s, cl = run.clock; let move = 'ski', f = 0, turn = 0, to;
      const on = s.on || (s.ride && ground(run.m.surfs, s.x)) || null, sp = run.spins; to = on ? Math.atan(on.slope(s.x)) : clamp(Math.atan2(s.vy, s.v) * .5, -25 * deg, 28 * deg);
      if (run.phase === 'dead') {
        const d = run.dead, m = M.david.moves[d.move], fr = Math.min(m.frames - 1, 4 + d.t * 17); move = d.move; f = fr;
        if (d.move === 'crash') { const i = Math.floor(fr); if (d.floor === null) { turn = d.t * 9; f = 9; } else { turn = m.rot[i] * deg; y += m.y[i]; } }
        to = d.floor === null ? 0 : (() => { for (const w of run.m.surfs) if (w.x0 <= s.x && s.x <= w.x1 && Math.abs(w.y(s.x) - d.floor) < 2) return Math.atan(w.slope(s.x)); return 0; })();
      } else if (run.phase === 'ready') { move = 'start'; f = cl / BR.game.READY * 24; }
      else if (on) {
        if (s.oil > 0) { move = 'boost'; f = 5 + cl * 20 % 14; }
        else if (run.landT < .26) { move = 'jump'; f = 16 + run.landT / .26 * 5; }
        else if (run.eatT < .75) { move = 'eat'; f = 11 + run.eatT * 16; }
        else { f = cl * 14 % 12; for (const o of run.m.objs) if (!o.gone && o.x - s.x > 0 && o.x - s.x < 150 && (o.k === 'canelon' || o.k === 'tortilla' || o.k === 'croqueta') && Math.abs(o.y - s.y + 50) < 70) { move = 'eat'; f = 8.5; break; } }
      } else if (sp.n > sp.done) {
        const u = sp.u; move = 'spin'; f = u < .15 && !sp.done ? 8 : u < .8 || sp.n - sp.done > 1 ? 11 : 16; turn = -2 * Math.PI * (sp.n > 1 ? u : u * u * (3 - 2 * u) * .5 + u * .5); to *= .4;
      } else if (run.bounceK && s.vy < -350) { move = run.bounceK === 'flan' ? 'flan' : 'sled'; f = move === 'flan' ? 8 : 9; }
      else { move = 'jump'; f = s.vy < -250 ? lerp(5, 7.9, clamp((s.vy + 800) / 550, 0, 1)) : s.vy < 200 ? lerp(8, 11.9, (s.vy + 250) / 450) : lerp(12, 15.9, clamp((s.vy - 200) / 600, 0, 1)); }
      this.lean += (to - this.lean) * (1 - Math.exp(-dt * 14));
      if (s.oil > 0 && run.phase === 'run') for (let i = 0; i < 5; i++) {   // oil streaks
        const u = (cl * 900 + i * 53) % 60; c.save(); c.translate(x, y); c.rotate(this.lean); c.beginPath(); c.moveTo(-42 - u * .3, -14 - i * 17); c.lineTo(-42 - u * .3 - 60 - i * 8, -14 - i * 17); c.strokeStyle = i % 2 ? '#fff' : K.oil; c.lineWidth = i % 2 ? 3 : 5; c.lineCap = 'round'; c.stroke(); c.restore();
      }
      const rush = s.oil > 0 || run.phase !== 'run' ? 0 : clamp((Math.hypot(s.v, on ? 0 : s.vy * .3) / run.m.zone(s.x).pace - 1.12) / .5, 0, 1);
      if (rush > 0) for (let i = 0; i < 4; i++) {   // speed lines: white, then golden when he is really fast
        const u = (cl * 1000 + i * 47) % 70; c.save(); c.translate(x, y); c.rotate(this.lean); c.globalAlpha = rush * .85; c.beginPath(); c.moveTo(-40 - u * .3, -18 - i * 21); c.lineTo(-40 - u * .3 - (30 + 60 * rush) - i * 6, -18 - i * 21); c.strokeStyle = rush > .6 && i % 2 ? '#ffd23e' : '#fff'; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(); c.restore();
      }
      if (s.oil > 0 && Math.random() < dt * 22) this.bit('oil-drop', x - 20, y - 10, s.v * .3, -120 * Math.random(), .4, { r: 1.2 });
      if (on && run.phase === 'run' && Math.random() < dt * 16) this.bit('snow-puff', x - 28, y, s.v * .45, -50 - 60 * Math.random(), .35, { g: 100, s: .45, grow: 1 });
      david(c, move, f, x, y + 2, this.lean, turn);
      if (run.phase === 'run' && run.air > .07 && !run.hop) this.circles(c, sp, x, y + 30);
      if (run.dead && run.dead.floor !== null && run.dead.t > 1) for (let i = 0; i < 3; i++) thing(c, 'dizzy-star', x + 4 + 27 * Math.cos(cl * 6 + i * 2.09), y - 92 + 6 * Math.sin(cl * 6 + i * 2.09));
    }
    circles(c, sp, x, y) {   // four empty circles in the air: each extra tap starts filling one, a finished spin turns it green
      const R = 10, n = C.physics.maxSpins; c.lineWidth = 3;
      for (let i = 0; i < n; i++) {
        const X = x + (i - (n - 1) / 2) * 27, done = i < sp.done; c.beginPath(); c.arc(X, y, R, 0, 7); c.fillStyle = done ? '#63cf45' : i < sp.n ? 'rgba(28,26,34,.5)' : 'rgba(255,255,255,.45)'; c.fill();
        if (i === sp.done && i < sp.n) { c.beginPath(); c.moveTo(X, y); c.arc(X, y, R, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * sp.u); c.fillStyle = '#ffd23e'; c.fill(); }
        c.beginPath(); c.arc(X, y, R, 0, 7); c.strokeStyle = K.outline; c.stroke();
      }
    }
    effects(c, dt) {
      this.bits = this.bits.filter(b => (b.t += dt) < b.life);
      for (const b of this.bits) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; b.vx *= Math.exp(-dt * 1.5); b.r += b.spin * dt; const u = b.t / b.life;
        c.globalAlpha = clamp((1 - u) * 1.8, 0, 1);
        if (b.name === 'crumb') { c.save(); c.translate(b.x, b.y); c.rotate(b.r); c.fillStyle = Array.isArray(b.col) ? b.col[Math.floor(Math.abs(b.vx * 7 + b.life * 997)) % b.col.length] : b.col; if (Array.isArray(b.col)) b.col = c.fillStyle; c.strokeStyle = K.outline; c.lineWidth = 1.5; c.beginPath(); c.rect(-4 * b.s, -3 * b.s, 8 * b.s, 6 * b.s); c.fill(); c.stroke(); c.restore(); }
        else thing(c, b.name, b.x, b.y, b.r, b.s * (1 + (b.grow || 0) * u));
      }
      c.globalAlpha = 1; this.pops = this.pops.filter(p => (p.t += dt) < 1); c.textAlign = 'center'; c.lineJoin = 'round';
      for (const p of this.pops) {
        const u = p.t, s = u < .12 ? u / .12 * 1.15 : 1 + .15 * Math.max(0, 1 - (u - .12) * 8); p.x += dt * 260 * (1 - u); c.globalAlpha = clamp((1 - u) * 3, 0, 1);
        c.font = `900 ${(p.big ? 34 : 38) * s}px ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif`; c.lineWidth = 9; c.strokeStyle = K.outline; c.fillStyle = p.big ? '#ffd23e' : '#fff'; c.strokeText(p.text, p.x, p.y - 60 * u); c.fillText(p.text, p.x, p.y - 60 * u);
      }
      c.globalAlpha = 1;
    }
    hits(c, run, dx) {   // for testing: shows what can be hit
      c.lineWidth = 3;
      for (const o of run.m.objs) { const h = C.hitboxes[o.k]; if (!h || o.gone) continue; const q = pos(o, dx, run.m.surfs), H = o.k === 'sled' && !o.load ? 42 : h.height; c.strokeStyle = '#f0f'; c.strokeRect(q.x - h.halfWidth - 10, q.y - H, 2 * h.halfWidth + 20, H); }
      c.fillStyle = '#f0f'; c.beginPath(); c.arc(run.s.x, run.s.y, 5, 0, 7); c.fill();
    }
    // Title and new record: David big, on a gentle slope
    still(move, now, park, o = {}) {
      const c = this.c, W = this.cv.width, H = this.cv.height; c.setTransform(1, 0, 0, 1, 0, 0);
      parkLayers(c, ORDER[park], W, H, now * 26 * this.r, 1); c.fillStyle = 'rgba(216,238,250,.2)'; c.fillRect(0, 0, W, H);
      const z = this.z * this.r, x0 = this.scroll = now * (o.speed ?? 200), g = this.VH * .85; c.setTransform(z, 0, 0, z, -x0 * z, 0);
      const S = new BR.physics.Surf('rock', Array.from({ length: 80 }, (_, i) => { const X = (Math.floor(x0 / 25) - 3 + i) * 25 * Math.max(1, this.VW / 1700); return [X, g + (X - x0 - this.VW * .5) * .05]; }));
      terrain.draw(c, [S], x0, x0 + this.VW, this.VH + 30);
      const X = x0 + this.VW * (o.at ?? .235), m = M.david.moves[move]; david(c, move, now * 14 % m.frames, X, S.y(X) + 3, .05, 0, o.size ?? 1.75);
    }
  }
  BR.draw = { load, View };
})(globalThis.BR ??= {});

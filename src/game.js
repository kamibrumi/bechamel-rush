// One run down the mountain: the rules, the points and what happens when. No drawing.
(function (BR) {
  const { step, pos } = BR.physics, { Mountain, LEAD } = BR.generator, C = BR.config, P = C.physics, PT = C.points, COL = C.collect;
  const DT = BR.generator.FINE, READY = 1.35, BUFFER = .1;   // a tap up to 0.1 s too early still counts
  const FOOD = ['canelon', 'tortilla', 'croqueta'];

  class Run {
    constructor(seed, opts = {}) {
      this.seed = seed; this.m = new Mountain(seed, opts); this.m.work(1500, 1e9);
      const S = this.m.surfs[0], x = opts.quick ? -400 : -LEAD + 300;
      this.s = { x, y: S.y(x), v: 420, vy: 0, on: S, ride: 0, lift: 0, taps: 2, cool: P.tapCooldown, oil: 0 };
      this.px = x; this.py = this.s.y; this.x0 = x;
      this.phase = opts.quick ? 'run' : 'ready'; this.t = 0; this.clock = 0; this.score = 0; this.events = [];
      this.combo = 0; this.comboLine = 0; this.flags = 0; this.spins = this.noSpins(); this.late = 0; this.air = 0; this.hop = false; this.slab = 0; this.want = 0;
      this.maps = []; this.landT = 9; this.eatT = 9; this.bounceK = null; this.dead = null;
    }
    noSpins() { return { n: 0, done: 0, u: 0 }; }   // asked for, finished, and how far the current one is (0 to 1)
    say(type, d) { this.events.push({ type, ...d }); }
    add(n, x, y, text) { this.score += n; this.say('points', { n, x, y, text: text ? `${text} +${n}` : `+${n}` }); }
    tap() { if (this.phase === 'run') this.want = BUFFER; }
    begin() { this.phase = 'run'; }

    tick() {
      this.clock += DT; this.px = this.s.x; this.py = this.s.y;
      if (this.phase === 'ready') { if (this.clock >= READY) this.begin(); return; }
      if (this.phase === 'dead') return this.fall();
      const s = this.s, m = this.m, z = m.zone(s.x), ev = {}; m.score = this.score; if (z.number && this.map !== z.number) { this.map = z.number; this.maps.push(z.name); } this.t += DT;
      let tap = 0;
      if (this.want > 0) {
        this.want -= DT;
        if (s.on || s.ride || s.taps > 0) { if (s.cool >= P.tapCooldown - 1e-6) { tap = 1; this.want = 0; } }
        else { this.want = 0; this.late = BUFFER; if (this.spins.n && this.spins.n < P.maxSpins) this.spins.n++; }   // one more spin, no extra height
      }
      this.late -= DT; const low = !!(s.on || s.ride);
      const alive = step(s, tap, m.surfs, m.objs, z.pace, z.floor, DT, ev);
      if (ev.smash) for (const o of ev.smash) { o.gone = this.clock; this.add(PT.icicle, o.x, o.y - 90); this.say('smash', { o }); }
      if (!alive) return this.crash(ev);
      if (tap && low) this.say('jump', { x: s.x, y: s.y });
      if (ev.flip) { this.hop = false; this.spins = { n: 1, done: 0, u: 0 }; this.say('flip', { x: s.x, y: s.y }); }
      this.spin(); this.air = s.on || s.ride || ev.bounce ? 0 : this.air + DT; if (ev.bounce) this.hop = !!ev.hop;
      this.landT += DT; this.eatT += DT;
      if (ev.landed !== undefined) {
        this.landed(); this.landT = 0; this.bounceK = null; this.say('land', { x: s.x, y: s.y, v: ev.landed });
      }
      if (ev.oil && !ev.oil.gone) { ev.oil.gone = this.clock; this.say('oil', { o: ev.oil }); }
      if (ev.bounce) this.bounce(ev.bounce);
      if (ev.board) { this.landed(); this.landT = 0; this.bounceK = null; this.say('board', { x: s.x, y: s.y }); }
      if (ev.ride) for (const o of ev.ride) if (!o.used) { const q = pos(o, s.x, m.surfs), x = q.x, y = q.y; this.add(PT.sledBounce, x, y - 150); this.open(o, x, y); o.used = this.clock; }
      this.crumble();
      if (s.on && s.on.kind === 'slab') { this.slab += DT; if (this.slab >= .5) { this.slab -= .5; this.add(PT.lasanaPerHalfSecond, s.x, s.y - 130, 'Lasaña'); } }
      this.collect();
      if (Math.floor(this.clock * 2) !== Math.floor((this.clock - DT) * 2)) m.forget(s.x - 1600);
    }
    crumble() {   // a barra de pan falls to pieces behind him, once he has been on it
      const s = this.s, n = 7; if (s.on && s.on.kind === 'beam' && !s.on.fell) { s.on.fell = []; this.beams = [...(this.beams || []).slice(-3), s.on]; this.say('crumble', { x: s.x, y: s.y }); }
      for (const b of this.beams || []) while (b.fell.length < n && s.x > b.x0 + (b.x1 - b.x0) * (b.fell.length + 1) / n + 28) { const x = b.x0 + (b.x1 - b.x0) * (b.fell.length + .5) / n; b.fell.push(this.clock); this.say('plank', { x, y: b.y(x) }); }
    }
    spin() {
      const p = this.spins; if (p.done >= p.n) return;
      p.u += DT / (p.n - p.done > 1 ? P.spinSecondsWhenMoreWait : P.spinSeconds);
      if (p.u >= 1) { p.done++; p.u = 0; this.say('spin', { n: p.done }); }
    }
    landed() {   // finished spins pay when he touches anything he can land on
      const p = this.spins; if (p.u >= P.spinCountsFrom) p.done++;
      if (p.done) this.add([0, PT.flip, PT.doubleFlip, PT.tripleFlip, PT.quadrupleFlip][p.done], this.s.x + 70, this.s.y - 185, ['', 'Flip', 'Double flip', 'Triple flip', 'Quadruple flip!'][p.done]);
      if (this.late > 0 && !this.want) this.want = this.late;   // that last tap was meant as the next jump
      this.late = 0; this.spins = this.noSpins();
    }
    bounce(o) {
      const s = this.s, q = pos(o, s.x, this.m.surfs), x = q.x, y = q.y;
      this.landed(); this.bounceK = o.k; this.say('bounce', { o, x, y });
      if (o.k !== 'flan' && !o.used) this.add({ pine: PT.treetop, stump: PT.stumpBounce, olive: PT.oliveBounce, sled: PT.sledBounce }[o.k], x, y - 150);
      o.used = this.clock; this.open(o, x, y);
    }
    open(o, x, y) {   // the present bursts and the croquetas fly ahead
      const s = this.s;
      if (o.k === 'sled' && o.load) {
        o.load = 0; this.say('present', { x, y: y - 60 });
        const from = Math.max(s.x + s.v * .98 + 50, (this.lastCroqueta || -1e9) + 75);
        for (let i = 0; i < C.croquetas.perSled; i++) {
          const cx = this.lastCroqueta = from + i * 75; let gy = null;
          for (const w of this.m.surfs) if (w.kind === 'rock' && w.x0 <= cx && cx <= w.x1) { gy = w.y(cx); break; }
          if (gy !== null) this.m.objs.push({ k: 'croqueta', x: cx, y: gy - 34, born: this.clock, fx: x, fy: y - 60 });
        }
      }
    }
    collect() {
      const s = this.s;
      for (const o of this.m.objs) {
        if (o.gone || o.passed) continue;
        const dx = o.x - s.x;
        if (o.k === 'canelon' && dx < -110) { o.passed = true; if (o.line === this.comboLine && this.combo) { if (this.combo >= 5) this.say('comboLost', {}); this.combo = 0; } continue; }
        if (dx > 160 || dx < -160) continue;
        if (o.k === 'flag') {
          if (Math.abs(dx) < COL.flag.x && Math.abs(o.y - s.y) < COL.flag.y) {
            o.gone = this.clock; this.flags++; this.add(PT.flag, o.x, o.y - 130); this.say('flag', { n: this.flags });
            if (this.flags === 5) { this.flags = 0; this.add(PT.everyFifthFlag, o.x + 40, o.y - 190, 'Five flags!'); this.say('fiveFlags', {}); }
          }
        } else if (FOOD.includes(o.k)) {
          if (o.born && this.clock - o.born < .3) continue;
          const F = COL.food;
          if (Math.abs(dx - F.ahead) < F.x && Math.abs(o.y - (s.y - F.bodyAbove)) < F.y) this.eat(o);
        }
      }
    }
    eat(o) {
      o.gone = this.clock; this.eatT = 0; let n = PT[o.k], text;
      if (o.k === 'canelon') {
        this.combo++; this.comboLine = o.line; n = Math.min(5, 1 + Math.floor((this.combo - 1) / 5) );
        if (this.combo % 5 === 0) text = `${this.combo} canelones!`;
      }
      this.add(n, o.x, o.y - 40, text); this.say('eat', { o, combo: o.k === 'canelon' ? this.combo : 0 });
    }
    crash(ev) {
      const s = this.s; this.phase = 'dead'; this.spins = this.noSpins(); s.on = null; s.ride = 0;
      if (ev.wall) s.x = Math.min(s.x, ev.wall.x0 - 34);
      const d = this.dead = { t: 0, how: ev.crash, hit: ev.hit, move: ev.crash === 'mayo' ? 'mayo' : 'crash', vy: Math.max(0, ev.crash === 'gap' ? s.vy : 0), floor: null };
      for (const w of this.m.surfs) if (w.x0 <= s.x && s.x <= w.x1) { const y = w.y(s.x); if (y >= s.y - 60 && (d.floor === null || y < d.floor)) d.floor = y; }
      if (d.floor !== null && s.y > d.floor) s.y = d.floor;
      if (ev.hit && ev.hit.k === 'mayo') ev.hit.used = this.clock;
      this.say('crash', { how: d.how, x: s.x, y: s.y });
    }
    fall() {
      const d = this.dead, s = this.s; d.t += DT;
      if (d.floor === null || s.y < d.floor) { d.vy += P.gravity * DT; s.y += d.vy * DT; if (d.floor !== null && s.y >= d.floor) { s.y = d.floor; d.vy = 0; } }
    }
    get over() { return this.dead && this.dead.t > (this.dead.how === 'gap' ? .4 : .95); }
  }

  // The best scores live on the device
  const KEY = 'bechamel-rush';
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const scores = {
    load() { let v = {}; try { v = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* first time, or storage is off */ } if (v.date !== today()) { v.date = today(); v.day = 0; } return { best: 0, day: 0, soundOn: true, runs: 0, ...v }; },
    save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage is off: keep playing */ } },
    add(v, n) { const old = v.best, record = n > old; v.best = Math.max(old, n); v.day = Math.max(v.day, n); v.runs++; scores.save(v); return { record, old }; },
  };
  BR.game = { Run, DT, READY, scores };
})(globalThis.BR ??= {});

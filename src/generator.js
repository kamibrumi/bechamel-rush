// Puts whole maps one after the other, and checks each piece before David gets there.
(function (BR) {
  const { curve, Surf, step } = BR.physics, P = BR.config.physics, DT = P.step, SUB = 5, FINE = DT / SUB;   // a choice every 0.04 s, checked with the same small steps as the game

  function random(seed) {   // small repeatable random source: the same seed gives the same mountain
    let a = seed >>> 0;
    const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.uniform = (x, y) => x + (y - x) * f();
    f.int = (x, y) => x + Math.floor(f() * (y - x + 1));
    f.choice = l => l[Math.floor(f() * l.length)];
    return f;
  }

  const FOOD = { canelon: 45, tortilla: 45, croqueta: 45, flag: 0 };
  /* Plays a scene with the real physics, trying to tap or not at every step and keeping the best few hundred runs.
     Yields now and then so the game can draw in between. Returns the last layer of survivors, or null.
     Each survivor has q (state), up (where it came from) and tap. */
  function* solve(start, surfs, objs, end, pc, floor, rnd, cap = 140, zone = null) {
    const near = objs.filter(o => o.k in FOOD); let S = start.map(q => ({ q, up: null, tap: 0, e: 0 }));
    for (let n = 0; n < 400; n++) {
      const next = new Map(); let c = 0;
      for (const a of S) {
        const ready = a.q.cool >= P.tapCooldown - 1e-6 && (a.q.on || a.q.ride || a.q.taps > 0);
        for (let tap = 0; tap <= (ready ? 1 : 0); tap++) {
          const q = { ...a.q }, ev = {};
          let ok = true;
          for (let i = 0; i < SUB && ok; i++) { const z = zone ? zone(q.x) : null; ok = step(q, i ? 0 : tap, surfs, objs, z ? z.pace : pc, z ? z.floor : floor, FINE, ev); }
          if (!ok) continue;
          let e = a.e + (tap ? 3.2 : 0) - (ev.board || ev.bounce && ev.bounce.k !== 'flan' ? 5 : 0);
          for (const o of near) if (Math.abs(o.x - q.x) < 26 && Math.abs(o.y - q.y + FOOD[o.k]) < 55) e -= 2;
          const key = `${Math.round(q.x / 14)},${Math.round(q.y / 14)},${Math.round(q.vy / 80)},${Math.round(q.v / 50)},${q.on ? surfs.indexOf(q.on) : q.ride ? -2 : -1},${q.taps},${q.cool >= P.tapCooldown - 1e-6},${q.oil > 0}`;
          const old = next.get(key);
          if (!old || old.e > e) next.set(key, { q, up: a, tap, e });
        }
        if (++c % 12 === 0) yield;
      }
      if (!next.size) return null;
      let L = [...next.values()];
      if (L.length > cap) {   // keep the best half, and a random half so it does not get stuck
        L.sort((a, b) => a.e - b.e); const h = cap >> 1;
        for (let i = h; i < cap; i++) { const j = i + Math.floor(rnd() * (L.length - i)); [L[i], L[j]] = [L[j], L[i]]; }
        L.length = cap;
      }
      const done = L.filter(a => a.q.on && a.q.x >= end);
      if (done.length) { done.steps = n + 1; return done; }
      S = L.filter(a => a.q.x < end + 200);
      if (!S.length) return null;
      yield;
    }
    return null;
  }

  const plain = k => ({ surfs: [new Surf('rock', curve([[0, 0], [400 * k, 20], [900 * k, 30], [1400 * k, 60]]))], objs: [], ex: 1400 * k, ey: 60 });
  const LEAD = 1500;   // flat snow before the first map
  class Mountain {
    constructor(seed, o = {}) {
      this.rnd = random(seed); this.t = o.time || 0; this.only = o.map; this.pc = o.pace;
      this.surfs = [new Surf('rock', curve([[-LEAD - 700, -150], [-LEAD, -110], [-700, -60], [-200, -25], [0, 0]]))];
      this.objs = []; this.X = 0; this.Y = 0; this.last = [...(o.recent || [])]; this.rejected = 0; this.harder = 0; this.map = null; this.piece = 0; this.dropped = 0; this.keepPaths = !!o.keepPaths;
      this.floors = [{ x: -Infinity, floor: 900, pace: this.paceNow(), name: 'start' }];
      this.S = [{ x: -260, y: this.surfs[0].y(-260), v: this.paceNow(), vy: 0, on: this.surfs[0], taps: 2, cool: P.tapCooldown, oil: 0 }];
      this.line = 0; this.chains = 0; this.score = 0; this.nextJar = this.rnd.uniform(4, 14); this.paths = []; this.job = null;
    }
    // A steady speed until 150 points. From then on he gets faster and faster, without a limit.
    paceNow() {
      const U = P.speedUp; if (this.pc) return this.pc;
      if (this.fast === undefined && this.score >= U.fromPoints) this.fast = this.t;
      return P.startPace + (this.fast === undefined ? 0 : U.perSecond * (this.t - this.fast));
    }
    // Mayo falls from the sky at random moments. From 100 points on it falls more often, and more and more often as time goes by.
    jarEvery() {
      const R = BR.config.mayo.rain; if (this.heavy === undefined && this.score >= R.heavierFromPoints) this.heavy = this.t;
      return this.heavy === undefined ? R.everySeconds : Math.max(R.atMostEvery, R.everySecondsThen / (1 + (this.t - this.heavy) / R.twiceAsOftenAfter));
    }
    // Only on open snow, with room to see it and jump
    rain(surfs, objs, pc, seconds) {
      const R = BR.config.mayo.rain, out = [], every = this.jarEvery(); let jars = this.owed || 0;
      for (this.nextJar -= seconds; this.nextJar <= 0; this.nextJar += every * this.rnd.uniform(.3, 1.7)) jars++;   // never the same wait twice
      const room = pc * R.clearSecondsAround, near = [...this.objs.slice(-12), ...objs].filter(o => BR.config.hitboxes[o.k]).map(o => o.r === undefined ? o.x : o.x - o.r * o.D / (1 + o.r)), over = surfs.filter(s => s.kind !== 'rock');
      for (let i = 0; i < 60 && jars >= 1; i++) {
        const w = this.rnd.choice(surfs.filter(s => s.kind === 'rock')), x = this.rnd.uniform(w.x0, w.x1);
        if (x < w.x0 + room * .6 || x > w.x1 - 160 || Math.abs(w.slope(x)) > .35 || near.some(n => Math.abs(n - x) < room) || over.some(s => x > s.x0 - 60 && x < s.x1 + 60)) continue;
        out.push({ k: 'mayo', x, y: w.y(x), rain: 1 }); near.push(x); jars--;
      }
      this.owed = Math.min(2, jars);   // no room here: they fall on the next piece
      return out;
    }
    // What comes next: the next piece of the map he is on, or the first piece of a new map
    nextPiece() {
      const list = BR.courses, g = BR.config.generator; this.piece++;
      if (!this.map || this.piece >= this.map.pieces.length) {
        const ok = this.only !== undefined ? [list[this.only]] : list.filter(c => !this.last.includes(c.name));
        this.map = this.rnd.choice(ok.length ? ok : list); this.piece = 0; this.last = [...this.last, this.map.name].slice(-g.noRepeatWithin);
      }
      return this.map.pieces[this.piece];
    }
    // Adds one piece. Yields while it works. A map is the same every time, only longer when he is faster.
    *grow() {
      const p = this.nextPiece(), map = this.map, X = this.X, Y = this.Y, pc = this.paceNow();
      for (let tries = 0; tries < 14; tries++) {
        // The whole map leans downhill. If David can't get through: look harder, change the piece a little, take things away (only happens when he is extremely fast), and in the end just snow
        const q = map.tilt, r = random(p.seed + (tries < 3 ? 0 : tries)), s = tries < 11 ? p.make(r, pc / 480) : plain(pc / 480);
        if (tries > 5) s.objs = s.objs.filter(o => o.k in FOOD || r() < (11 - tries) / 7);
        const surfs = s.surfs.map(a => new Surf(a.kind, a.p.map(([x, y]) => [x + X, y + q * x + Y]), a.legs.map(l => l + X)));
        this.chains++; const objs = s.objs.map(o => ({ ...o, x: o.x + X, y: o.y + q * o.x + Y, ...(o.chain && { chain: this.chains * 1e5 + o.chain }) }));
        const floor = Math.max(...surfs.flatMap(a => a.p.map(p => p[1]))) + 260;
        const from = this.S.map(q => ({ ...q })), cap = 140 * (1 + Math.min(tries, 3));
        const ex = s.ex + X, near = [...this.surfs.filter(a => a.x1 > X - 900), ...surfs], nob = [...this.objs.filter(o => o.x > X - 700), ...objs];
        let jars = tries ? [] : this.rain(surfs, objs, pc, (ex - X) / pc / 1.2);
        let L = yield* solve(from, near, [...nob, ...jars], ex - 60, pc, floor, this.rnd, cap);
        if (L) objs.push(...jars);
        while (!L && jars.length) {   // no way through: fewer jars
          const less = jars.filter((_, i) => i % 2); this.dropped += jars.length - less.length; jars = less;
          L = yield* solve(from, near, [...nob, ...jars], ex - 60, pc, floor, this.rnd, cap); if (L) objs.push(...jars);
        }
        if (!L) { if (tries < 2) this.harder++; else this.rejected++; continue; }
        // canelones that hang together make one line, for the combo
        let px = -Infinity; for (const o of objs) if (o.k === 'canelon') { if (Math.abs(o.x - px) > 280) this.line++; o.line = this.line; px = o.x; }
        this.surfs.push(...surfs); this.objs.push(...objs); this.floors.push({ x: X, floor, pace: pc, name: map.name, number: map.number, piece: this.piece, what: p.name });
        if (this.keepPaths) this.paths.push({ L, pc, floor });
        this.S = L.map(a => a.q); this.t += L.steps * DT;
        this.X = ex; this.Y = s.ey + q * s.ex + Y; return map.name;
      }
      throw new Error(`No way through ${map.name}, piece ${this.piece}`);
    }
    // Work for at most `ms`, so the game never stutters
    work(until, ms) {
      const t0 = performance.now();
      while ((this.job || this.X < until) && performance.now() - t0 < ms) { this.job ??= this.grow(); if (this.job.next().done) this.job = null; }
      return this.X >= until;
    }
    zone(x) { let z = this.floors[0]; for (const f of this.floors) { if (f.x > x) break; z = f; } return z; }
    forget(x) {   // drop what is far behind him
      if (this.surfs[0].x1 < x) this.surfs = this.surfs.filter(s => s.x1 >= x);
      if (this.objs.length && this.objs[0].x < x - 1500) this.objs = this.objs.filter(o => o.x >= x);
      while (this.floors.length > 2 && this.floors[1].x < x) this.floors.shift();
    }
  }
  const finish = g => { let r; do r = g.next(); while (!r.done); return r.value; };
  BR.generator = { FINE, Mountain, solve, random, finish, LEAD };
})(globalThis.BR ??= {});

// Plays by itself, for testing: plans to the clear snow two scenes ahead with the same search the mountain uses.
(function (BR) {
  const { solve, random, finish } = BR.generator, STEP = BR.config.physics.step;
  class Bot {
    constructor() { this.rnd = random(1); this.plan = []; this.tick = 0; this.next = 0; this.target = -Infinity; this.misses = 0; this.i = 0; }
    play(run) {   // call before every tick
      if (run.phase !== 'run') return;
      const s = run.s, m = run.m;
      if (run.t >= this.next && s.x > this.target - 1200) {
        const ends = [...m.floors.map(f => f.x), m.X].map(x => x - 60).filter(x => x > s.x + 700); let L = null, end;
        for (end of [ends[2], ends[1], ends[0]]) {
          if (end === undefined || end <= this.target) continue;
          L = finish(solve([s], m.surfs.filter(w => w.x1 > s.x - 200 && w.x0 < end + 900), m.objs.filter(o => (!o.gone || o.k === 'oil') && o.x > s.x - 400 && o.x < end + 900), end, 0, 0, this.rnd, this.lost || this.target - s.x < 500 ? 900 : 200, x => m.zone(x)));   // short of time: search harder
          if (L) break;
        }
        if (L) {
          this.lost = false; this.plan = []; this.i = 0; this.target = end;
          for (let a = L.reduce((p, q) => q.e < p.e ? q : p); a.up; a = a.up) this.plan.unshift(a.tap);
        } else { this.lost = true; this.misses++; this.next = run.t + .2; }
      }
      if (this.i % 5 === 0 && this.plan[this.i / 5]) run.tap();
      this.i++;
    }
  }
  BR.Bot = Bot;
})(globalThis.BR ??= {});

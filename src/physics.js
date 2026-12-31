// Movement and collisions. No drawing and no randomness: the same taps always give the same run.
// Units: David is about 100 tall, y grows downwards, seconds. Ported from reference/source/terrain.py.
(function (BR) {
  const C = BR.config, P = C.physics, H = C.hitboxes, OIL = C.collect.oil;

  // A smooth line through a few points
  function curve(pts, n = 24) {
    const m = pts.map((_, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      return (b[1] - a[1]) / (b[0] - a[0]);
    });
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, k = Math.max(2, Math.floor(h / n));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t;
        out.push([x0 + h * t, (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1]]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  class Surf {
    constructor(kind, pts, legs = []) {
      this.kind = kind; this.p = pts; this.legs = legs;
      this.x0 = pts[0][0]; this.x1 = pts[pts.length - 1][0];
    }
    seg(x) {
      const p = this.p; let lo = 0, hi = p.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m][0] <= x) lo = m; else hi = m; }
      return lo;
    }
    slope(x) { const i = this.seg(x), a = this.p[i], b = this.p[i + 1]; return (b[1] - a[1]) / (b[0] - a[0]); }
    y(x) { const i = this.seg(x), a = this.p[i], b = this.p[i + 1]; return a[1] + (x - a[0]) * (b[1] - a[1]) / (b[0] - a[0]); }
  }

  // Where a thing is. Sleds and olives (they have r) come closer as David skis, not as time passes.
  const at = { x: 0, y: 0 };
  function pos(o, davidX, surfs) {
    if (o.r === undefined) { at.x = o.x; at.y = o.y; return at; }
    at.x = o.x - o.r * Math.max(0, davidX - (o.x - o.D)) + (o.off || 0); at.y = 99999;
    for (const s of surfs) if (s.kind === 'rock' && s.x0 <= at.x && at.x <= s.x1) { at.y = s.y(at.x); break; }
    return at;
  }

  const ground = (surfs, x) => surfs.find(s => s.kind === 'rock' && s.x0 <= x && x <= s.x1);
  const nextStump = (o, objs) => objs.find(n => n.k === 'stump' && n.x > o.x && n.x - o.x < C.groups.stumpSpacing * 1.3);

  /* One step. s = {x, y, v, vy, on, ride, lift, taps, cool, oil}
       on   the surface he is skiing on, or null in the air
       ride the chain of sleds he is sliding on (0 = none)       lift  how far he still is above the seats
       taps second jumps left       cool seconds since the last tap       oil  seconds of speed burst left
     Returns true if he is still alive. On a crash, ev.crash says what he hit. ev.bounce = the thing he bounced on. ev.ride = the chained sleds under him. */
  function step(s, tap, surfs, objs, pc, floor, dt, ev) {
    const ox = s.x, oy = s.y; let skip = false;
    s.cool = Math.min(P.tapCooldown, s.cool + dt); s.oil = Math.max(0, s.oil - dt);
    if (s.ride && tap) { s.ride = 0; s.vy = -P.firstJump; s.taps = P.airTapsAfterJump; s.cool = 0; }
    else if (s.ride) {
      s.v = Math.max(P.minSpeed, s.v - P.slowDownFollow * (s.v - pc - (s.oil > 0 ? P.oilExtraSpeed : 0)) * dt); s.x += s.v * dt; skip = true;
      let end = -Infinity; for (const o of objs) if (o.chain === s.ride) end = Math.max(end, pos(o, s.x, surfs).x);
      const S = ground(surfs, s.x); s.lift *= Math.exp(-14 * dt);
      if (S) s.y = S.y(s.x) - H.sledEmpty.height - s.lift;
      if (!S || s.x > end + H.sled.halfWidth + H.davidExtraHalfWidth + 2) { s.ride = 0; s.vy = -160; s.taps = 1; }   // off the last sled with a small hop
    } else if (s.on) {
      const S = s.on, a = Math.atan(S.slope(s.x));
      if (tap) {
        const vx = s.v * Math.cos(a);
        s.vy = Math.min(0, s.v * Math.sin(a)) * .7 - P.firstJump; s.on = null; s.taps = P.airTapsAfterJump; s.cool = 0; s.v = vx;
      } else {
        const target = pc + (s.oil > 0 ? P.oilExtraSpeed : 0);
        const push = Math.sin(a) * (a > 0 ? P.slopeAccelDown : P.slopeAccel), pull = s.v > target ? P.slowDownFollow : P.paceFollow;   // downhill he gains speed and keeps it for a while
        s.v = Math.max(P.minSpeed, s.v + (push - pull * (s.v - target)) * dt);
        s.x += s.v * Math.cos(a) * dt; skip = true;
        if (s.x > S.x1) {
          const end = S.p[S.p.length - 1][1]; let next = null;
          for (const T of surfs) if (Math.abs(T.x0 - S.x1) < 2 && Math.abs(T.p[0][1] - end) < 14 && s.x < T.x1) { next = T; break; }
          if (next) { s.on = next; s.y = next.y(s.x); }
          else { s.on = null; s.vy = s.v * Math.sin(a); s.v *= Math.cos(a); s.y = end; s.taps = 1; }
        } else s.y = S.y(s.x);
      }
    } else if (tap) { s.vy = -P.secondJump; s.taps = 0; s.cool = 0; if (ev) ev.flip = true; }

    if (!s.on && !s.ride) {
      if (!skip) { s.x += s.v * dt; s.y += s.vy * dt + .5 * P.gravity * dt * dt; s.vy += P.gravity * dt; }
      for (const T of surfs) {
        if (T.kind === 'rock' && ox < T.x0 && T.x0 <= s.x && s.y > T.p[0][1] + 16) { if (ev) { ev.crash = 'wall'; ev.wall = T; } return false; }
        if (T.x0 <= s.x && s.x <= T.x1) {
          const ys = T.y(s.x), k = T.slope(s.x), yo = T.y(Math.max(T.x0, ox));
          if (oy <= yo + 16 && s.y >= ys && s.vy >= k * s.v - 1) {
            const a = Math.atan(k);
            if (ev) ev.landed = s.vy;
            s.v = Math.max(pc * P.landingKeeps, s.v * Math.cos(a) + s.vy * Math.sin(a) * .8); s.y = ys; s.on = T; s.vy = 0; s.taps = 2; break;
          }
          if (T.kind === 'rock' && s.y > ys + 20) { if (ev) { ev.crash = 'wall'; ev.wall = T; } return false; }
        }
      }
      if (s.y > floor) { if (ev) ev.crash = 'gap'; return false; }
    }

    s.v = Math.min(s.v, pc * P.topSpeed);   // a long fall onto a steep slope must not shoot him off
    for (const o of objs) {
      if (o.gone && o.k !== 'oil') continue;   // the oil lasts from the moment he leaves the bottle, as the checker sees it
      if (o.r !== undefined ? !(o.x - s.x >= -900 && o.x - s.x < 1300) : (o.x < s.x - 160 || o.x > s.x + 160)) continue;
      const k = o.k, oil = k === 'oil', h = H[k];
      if (!oil && !h) continue;
      const q = pos(o, s.x, surfs), X = q.x, Y = q.y;
      if (oil) { if (Math.abs(s.x - X) < OIL.x && Math.abs(s.y - Y - OIL.centreAbove) < OIL.y) { s.oil = P.oilSeconds; if (ev) ev.oil = o; } continue; }
      const top = k === 'sled' && !(o.load === undefined ? 1 : o.load) ? H.sledEmpty.height : h.height;
      if (Math.abs(s.x - X) < h.halfWidth + H.davidExtraHalfWidth && (Y - top < s.y || (s.ride && o.chain === s.ride)) && s.y <= Y + 14) {
        if (k === 'sled' && s.ride && o.chain === s.ride) { if (ev) (ev.ride ??= []).push(o); }
        else if (k === 'icicle') {
          if (!s.on && !s.ride) { if (ev) { ev.crash = 'icicle'; ev.hit = o; } return false; }
          if (ev) (ev.smash ??= []).push(o);
        } else if (k === 'flan') {
          s.on = null; s.vy = -P.bounce.flan; s.taps = 1; s.y = Y - top; s.v = Math.max(s.v, pc); if (ev) ev.bounce = o;
        } else if (k === 'olive' || k === 'sled' || k === 'pine' || k === 'stump') {   // coming down on top bounces him, anything else is a crash
          const above = !s.on && !s.ride && s.vy > 0 && oy <= Y - top + H.topLandingTolerance;
          if (above && o.chain) { s.ride = o.chain; s.vy = 0; s.taps = 2; s.v = Math.max(s.v, pc); s.lift = Math.max(0, Y - H.sledEmpty.height - s.y); if (ev) { ev.board = o; (ev.ride ??= []).push(o); } }
          else if (above) {
            s.vy = -P.bounce[k]; s.taps = 1; s.y = Y - top; if (ev) ev.bounce = o;
            const next = k === 'stump' && nextStump(o, objs);
            if (next) { const T = Math.max(.05, (next.x - s.x) / s.v); s.vy = Math.min(-60, (next.y - o.y) / T - P.gravity * T / 2); if (ev) ev.hop = true; }   // a small hop that lands on the next one
          }
          else if (k === 'stump' && !s.on && !s.ride && s.vy <= 0 && oy <= Y - top + 16) { /* still going up over its edge: let him pass */ }
          else { if (ev) { ev.crash = k; ev.hit = o; } return false; }
        } else { if (ev) { ev.crash = k; ev.hit = o; } return false; }
      }
    }
    return true;
  }
  BR.physics = { curve, Surf, pos, ground, step };
})(globalThis.BR ??= {});

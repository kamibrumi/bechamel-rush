// Draws snow, rock, lasaña and bread. Only the part on screen is drawn, every frame.
(function (BR) {
  const K = BR.config.colours, { Surf } = BR.physics;
  const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const trace = (c, pts, first = true) => pts.forEach(([x, y], i) => i || !first ? c.lineTo(x, y) : c.moveTo(x, y));
  const stroke = (c, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

  // Rock that touches is drawn as one piece. L and R say whether the end is a real edge.
  function chains(surfs, x0, x1) {
    const out = [];
    for (const s of surfs) {
      if (s.kind !== 'rock') continue;
      const p = out[out.length - 1];
      if (p && Math.abs(p.x1 - s.x0) < 2 && Math.abs(p.p[p.p.length - 1][1] - s.p[0][1]) < 14) { p.p = p.p.concat(s.p.slice(1)); p.x1 = s.x1; }
      else out.push({ p: s.p, x0: s.x0, x1: s.x1 });
    }
    return out.filter(q => q.x1 > x0 && q.x0 < x1);
  }
  function rock(c, ch, x0, x1, deep) {
    const S = new Surf('rock', ch.p), L = ch.x0 >= x0, R = ch.x1 <= x1, a = L ? ch.x0 : x0, b = R ? ch.x1 : x1;
    const top = [[a, S.y(a)], ...ch.p.filter(q => q[0] > a && q[0] < b), [b, S.y(b)]];
    const yb = top[top.length - 1][1], id = Math.floor(ch.x0);
    c.beginPath(); trace(c, top);
    if (R) for (let i = 0, y = yb + 50; y < deep + 64; i++, y += 64) c.lineTo(b - 2 - 14 * hash(id, i), y); else c.lineTo(b, deep + 20);
    if (L) { const n = Math.max(0, Math.ceil((deep + 14 - top[0][1]) / 64)); for (let i = n; i >= 0; i--) c.lineTo(a + 2 + 14 * hash(id + 7, i), top[0][1] + 50 + i * 64); } else c.lineTo(a, deep + 20);
    c.closePath(); c.fillStyle = K.rock; c.fill();
    c.save(); c.clip();
    for (let k = Math.floor(a / 120) - 1; k <= b / 120; k++) for (let m = 0; m < 9; m++) {   // facets
      const x = k * 120 + 10 + 100 * hash(k, m), w = 20 + 22 * hash(k, m + 40);
      if (x < ch.x0 || x > ch.x1) continue;
      const y = S.y(x) + 72 + m * 92 - 18 + 36 * hash(k, m + 80);
      if (y > deep + 40) break;
      c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w * .5, y - w * .55); c.lineTo(x + w * .4, y - w * .5); c.lineTo(x + w * .95, y); c.lineTo(x + w * .35, y + w * .5); c.lineTo(x - w * .55, y + w * .45); c.closePath();
      c.fillStyle = m % 2 ? K.rockDark : K.rockLight; c.fill();
      c.beginPath(); c.moveTo(x - w * .4, y - w * .45); c.lineTo(x + w * .3, y - w * .42); stroke(c, m % 2 ? '#5a5f82' : '#8a92ba', 5);
    }
    c.restore(); 
    c.beginPath(); trace(c, top);   // dark outline, only along real edges
    if (R) for (let i = 0, y = yb + 50; y < deep + 64; i++, y += 64) c.lineTo(b - 2 - 14 * hash(id, i), y);
    if (L) { c.moveTo(...top[0]); for (let i = 0, y = top[0][1] + 50; y < deep + 64; i++, y += 64) c.lineTo(a + 2 + 14 * hash(id + 7, i), y); }
    stroke(c, K.outline, 6);
    const low = [], g = 9;   // snow, on a fixed grid so that it does not shimmer
    for (let x = a; x < b; x = Math.floor(x / g + 1.0001) * g) low.push([x, S.y(x) + 24 + 9 * Math.abs(Math.sin(x / 23)) + 6 * Math.sin(x / 9)]);
    low.push([b, S.y(b) + 24 + 9 * Math.abs(Math.sin(b / 23)) + 6 * Math.sin(b / 9)]);
    c.beginPath();
    if (L) { c.moveTo(a - 10, top[0][1] + 4); trace(c, top, false); } else trace(c, top);
    if (R) c.lineTo(b + 10, yb + 4);
    trace(c, low.slice().reverse(), false); c.closePath(); c.fillStyle = K.snow; c.fill(); stroke(c, K.outline, 5);
    c.beginPath(); trace(c, low.slice(1, -1).map(([x, y]) => [x, y - 6])); stroke(c, K.snowShade, 6);
  }
  function under(surfs, x, y) { let b = y + 1100; for (const s of surfs) if (s.kind === 'rock' && s.x0 <= x && x <= s.x1) { const v = s.y(x); if (v > y && v < b) b = v; } return b; }
  // Lasaña lifted on giant spatulas. Its picture never changes, so each slab is worked out once and kept as a list of shapes to paint.
  const SLABS = new WeakMap(), smooth = t => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, t)) ** 2));
  function bake(s, at) {
    const { x0, x1 } = s, n = Math.ceil((x1 - x0 + 4) / 3), xs = Array.from({ length: n + 1 }, (_, i) => x0 - 2 + (x1 - x0 + 4) * i / n), ys = xs.map(at), ops = [];
    const strip = (a, b, i0 = 1, i1 = n - 1) => {   // a and b: how far below the skiing line, numbers or functions of x
      const q = new Path2D(), f = v => typeof v === 'number' ? () => v : v, A = f(a), B = f(b);
      for (let i = i0; i <= i1; i++) q.lineTo(xs[i], ys[i] + A(xs[i])); for (let i = i1; i >= i0; i--) q.lineTo(xs[i], ys[i] + B(xs[i])); q.closePath(); return q;
    };
    const fill = (p, col) => ops.push({ p, col }), line = (p, col, w) => ops.push({ p, col, w });
    const cheese = new Path2D();   // melted threads, not where a spatula is
    for (let k = Math.floor(x0 / 62); k <= x1 / 62; k++) {
      const x = (k + .2 + .6 * hash(k, 51)) * 62, h = 20 + 64 * hash(k, 52), y = at(x) + 52; if (x < x0 + 16 || x > x1 - 16 || s.legs.some(l => Math.abs(l - x) < 98)) continue;
      cheese.moveTo(x - 11, y); cheese.bezierCurveTo(x - 3, y + 10, x - 3, y + h * .5, x - 5, y + h); cheese.quadraticCurveTo(x, y + h + 11, x + 5, y + h); cheese.bezierCurveTo(x + 3, y + h * .5, x + 3, y + 10, x + 11, y); cheese.closePath();
    }
    fill(cheese, K.cheese); line(cheese, K.outline, 4);
    const body = strip(6, 56); fill(body, K.pasta);
    const meat = [new Path2D(), new Path2D()], ragu = new Path2D(), cream = new Path2D();
    for (const d of [15, 29, 43]) {
      ragu.addPath(strip(d, d + 7)); cream.addPath(strip(d + 7, d + 9.5));
      for (let k = Math.ceil(x0 / 15); k <= x1 / 15; k++) { const x = k * 15 + 7 * hash(k, d), r = 5 + 2 * hash(k, d + 2), q = meat[hash(k, d + 3) > .45 ? 0 : 1]; if (x < x0 + 8 || x > x1 - 8) continue; const y = at(x) + d + 2.5 + 2 * hash(k, d + 1); q.moveTo(x + r, y); q.ellipse(x, y, r, 3.4, 0, 0, 7); }
    }
    fill(ragu, K.ragu); fill(meat[0], K.raguDark); fill(meat[1], K.raguLight); fill(cream, K.bechamel); line(body, K.outline, 5);
    const edge = x => {   // béchamel: rounded drips of different lengths, rounded off at both ends
      let d = 0; for (let k = Math.floor(x / 44) - 1; k <= x / 44 + 1; k++) { const t = Math.abs(x - (k + .5 + .4 * (hash(k, 61) - .5)) * 44) / (44 * (.26 + .12 * hash(k, 62))); if (t < 1) d = Math.max(d, 12 * (.25 + .75 * hash(k, 63)) * Math.pow(1 - t * t * t, .6)); }
      return 7 + (3 + d + 1.5 * Math.sin(x / 11)) * smooth(Math.min(x - x0 + 2, x1 + 2 - x) / 20);
    };
    const sauce = strip(0, edge, 0, n); fill(sauce, K.bechamel); fill(strip(x => edge(x) - 4, edge, 0, n), K.bechamelShade);
    for (const [a, b, col] of [[1, 3.6, K.gratin], [.5, 1.9, K.gratinDark]]) {   // browned spots
      const q = new Path2D(); for (let k = Math.floor(x0 / 46); k <= x1 / 46; k++) { const x = (k + .3 + .5 * hash(k, 31)) * 46, r = (9 + 7 * hash(k, 32)) * a, t = Math.atan(s.slope(Math.max(x0, Math.min(x1 - 1, x)))); if (x < x0 + 18 || x > x1 - 18) continue; q.moveTo(x + r * Math.cos(t), at(x) + 6 + r * Math.sin(t)); q.ellipse(x, at(x) + 6, r, b, t, 0, 7); }
      fill(q, col);
    }
    line(sauce, K.outline, 4.5); return ops;
  }
  function spatula(c, s, l, at, b) {
    const y = at(l) + 24, h = Math.max(b + 10, y + 200), A = Math.max(l - 86, s.x0 + 6), B = Math.min(l + 86, s.x1 - 6), k = (at(B) - at(A)) / (B - A), Y = x => at(l) + 54 + k * (x - l);
    const part = (col, w = 5) => { c.closePath(); c.fillStyle = col; c.fill(); stroke(c, K.outline, w); };
    c.beginPath(); c.rect(l - 9, y + 60, 18, 118); part(K.fork);
    c.beginPath(); c.moveTo(l - 15, y + 168); c.quadraticCurveTo(l, y + 156, l + 15, y + 168); c.lineTo(l + 19, h); c.lineTo(l - 19, h); part(K.handle);
    c.beginPath(); c.moveTo(l - 8, y + 186); c.lineTo(l - 11, h); stroke(c, K.handleLight, 5);
    c.beginPath(); for (let v = y + 228; v < h; v += 260) { c.moveTo(l + 7, v); c.arc(l + 3, v, 4, 0, 7); } c.fillStyle = K.outline; c.fill();
    c.beginPath(); c.moveTo(A, Y(A)); c.lineTo(B, Y(B)); c.lineTo(B - 10, Y(B) + 15); c.quadraticCurveTo(l + 24, Y(l) + 24, l + 12, y + 92); c.lineTo(l - 12, y + 92); c.quadraticCurveTo(l - 24, Y(l) + 24, A + 10, Y(A) + 15); part(K.fork);
    c.beginPath(); c.moveTo(A + 18, Y(A + 18) + 8); c.lineTo(B - 18, Y(B - 18) + 8); stroke(c, K.forkLight, 4);
  }
  function slab(c, s, surfs) {
    const at = x => s.y(Math.max(s.x0, Math.min(s.x1, x)));
    for (const l of s.legs) spatula(c, s, l, at, under(surfs, l, at(l) + 24));
    if (!SLABS.has(s)) SLABS.set(s, bake(s, at));
    for (const o of SLABS.get(s)) if (o.w) { c.strokeStyle = o.col; c.lineWidth = o.w; c.stroke(o.p); } else { c.fillStyle = o.col; c.fill(o.p); }
  }
  // A barra de pan on a giant fork. Once David has been on it, it breaks into pieces behind him: s.fell holds when each piece broke off.
  const PIECES = 7, FORK = new Path2D('M-15,172 C-13,300 -22,420 -24,1000 H24 C22,420 13,300 15,172Z'), TINES = new Path2D('M-52,20 V96 C-52,150 -30,176 0,182 C30,176 52,150 52,96 V20 H36 V92 Q36,104 27,104 Q18,104 18,92 V20 H8 V92 Q8,104 0,104 Q-8,104 -8,92 V20 H-18 V92 Q-18,104 -27,104 Q-36,104 -36,92 V20Z'), SHINE = new Path2D('M-44,60 V98 C-44,134 -28,156 -10,164 M-6,200 C-5,300 -12,420 -13,1000');
  function fork(c) { for (const p of [FORK, TINES]) { c.fillStyle = K.fork; c.fill(p); c.strokeStyle = K.outline; c.lineWidth = 5; c.stroke(p); } c.strokeStyle = K.forkLight; c.lineWidth = 5; c.stroke(SHINE); }
  function bread(c, w) {   // from 0 to w, with the snow he skis on at y = 0
    const loaf = () => { c.beginPath(); c.moveTo(4, 20); c.bezierCurveTo(6, 7, 20, 3, 44, 3); c.lineTo(w - 44, 3); c.bezierCurveTo(w - 20, 3, w - 6, 7, w - 2, 20); c.bezierCurveTo(w - 6, 38, w - 30, 45, w - 60, 45); c.lineTo(60, 45); c.bezierCurveTo(30, 45, 6, 38, 4, 20); c.closePath(); };
    loaf(); c.fillStyle = K.crust; c.fill();
    c.save(); c.clip(); c.beginPath(); c.moveTo(0, 34); c.quadraticCurveTo(w / 2, 44, w, 34); c.lineTo(w, 60); c.lineTo(0, 60); c.closePath(); c.fillStyle = K.crustDark; c.fill(); c.restore();
    loaf(); stroke(c, K.outline, 5);
    for (let i = 0, n = Math.round(w / 52); i < n; i++) {   // the cuts on top of the loaf
      const x = (i + .5) * w / n; c.beginPath(); c.moveTo(x - 17, 35); c.bezierCurveTo(x - 10, 22, x + 2, 15, x + 17, 12); c.bezierCurveTo(x + 13, 24, x + 2, 33, x - 17, 35); c.fillStyle = K.crumb; c.fill();
      c.beginPath(); c.moveTo(x - 17, 35); c.bezierCurveTo(x - 10, 22, x + 2, 15, x + 17, 12); stroke(c, K.crustDark, 3.5);
    }
    const a = 18, b = w - 18, n = Math.max(1, Math.round((b - a) / 46)), d = (b - a) / n; c.beginPath(); c.moveTo(a, 3); c.quadraticCurveTo(a, 0, a + 5, 0); c.lineTo(b - 5, 0); c.quadraticCurveTo(b, 0, b, 3);
    for (let i = n; i > 0; i--) { const x = a + (i - 1) * d, k = 5 + i % 3 * 3; c.quadraticCurveTo(x + d * .85, k + 5, x + d * .5, k + 4); c.quadraticCurveTo(x + d * .2, k + 3, x, i === 1 ? 3 : 4); }
    c.closePath(); c.fillStyle = K.snow; c.fill(); stroke(c, K.outline, 4); c.beginPath(); c.moveTo(a + 12, 3); c.lineTo(b - 12, 3); stroke(c, K.snowShade, 3);
  }
  const crack = (c, x, back, first) => { const p = [[x, -30], [x - 5, 8], [x + 4, 20], [x - 4, 31], [x + 2, 60]]; trace(c, back ? p.reverse() : p, first); };
  function beam(c, s, clock) {
    const [x, y] = s.p[0], W = s.x1 - s.x0, a = Math.atan(s.slope(s.x0 + 1)), w = W / Math.cos(a), f = s.fell, g = w / PIECES, mid = f?.[3], tip = mid === undefined ? 0 : Math.max(0, clock - mid);
    if (tip < 1.5) { c.save(); c.translate(x + W / 2 - tip * 40, y + W / 2 * Math.tan(a) + 700 * tip * tip); c.rotate(-tip * .5); fork(c); c.restore(); }
    c.save(); c.translate(x, y); c.rotate(a);
    if (!f) bread(c, w);
    else for (let i = 0; i < PIECES; i++) {   // the same loaf seven times, each time only one piece of it
      const t = f[i] === undefined ? 0 : Math.max(0, clock - f[i]), m = (i + .5) * g; if (t > 1.4) continue;
      c.save(); c.translate(m - t * 60 * hash(i, 5), t ? 60 * t + 950 * t * t : 0); c.rotate(t * (hash(i, Math.floor(x)) - .5) * 9); c.translate(-m, 0);
      c.beginPath(); if (i) crack(c, i * g, true, true); else trace(c, [[-60, 60], [-60, -30]]); if (i < PIECES - 1) crack(c, (i + 1) * g, false, false); else trace(c, [[w + 60, -30], [w + 60, 60]], false); c.closePath(); c.clip();
      bread(c, w); c.beginPath(); c.rect(-60, 1, w + 120, 42); c.clip();
      c.beginPath(); if (i) crack(c, i * g, false, true); if (i < PIECES - 1) crack(c, (i + 1) * g, false, true); stroke(c, K.outline, 6); c.restore();
    }
    c.restore();
  }
  BR.terrain = {
    draw(c, surfs, x0, x1, deep, clock = 0) {
      c.lineJoin = c.lineCap = 'round'; const vis = surfs.filter(s => s.x1 > x0 - 80 && s.x0 < x1 + 80);
      for (const s of vis) if (s.kind === 'slab') slab(c, s, surfs); else if (s.kind === 'beam') beam(c, s, clock);
      for (const h of chains(vis, x0, x1)) rock(c, h, x0 - 40, x1 + 40, deep);
    }, under, hash, PIECES,
  };
})(globalThis.BR ??= {});

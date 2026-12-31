// Draws snow, rock, lasaña and wood. Only the part on screen is drawn, every frame.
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
  function slab(c, s, surfs) {
    const at = x => s.y(Math.max(s.x0, Math.min(s.x1, x)));
    for (const l of s.legs) {
      const y = at(l) + 24, b = under(surfs, l, y);
      c.beginPath(); for (let v = y + 18; v < b - 20; v += 92) { const n = Math.min(v + 92, b); c.moveTo(l - 32, v); c.lineTo(l + 32, n); c.moveTo(l + 32, v); c.lineTo(l - 32, n); }
      stroke(c, K.outline, 16); stroke(c, K.woodDark, 8);
      for (const q of [l - 32, l + 32]) {
        c.beginPath(); c.rect(q - 10, at(q) + 12, 20, b - at(q) + 8); c.fillStyle = K.wood; c.fill(); stroke(c, K.outline, 5);
        c.beginPath(); c.moveTo(q - 3, at(q) + 60); c.lineTo(q - 3, b - 20); stroke(c, K.woodLight, 4);
      }
    }
    const top = Array.from({ length: 61 }, (_, i) => { const x = s.x0 + (s.x1 - s.x0) * i / 60; return [x, at(x)]; }), back = top.slice().reverse();
    const band = (a, b, col, w) => { c.beginPath(); trace(c, top.map(([x, y]) => [x, y + a + w * Math.sin(x / 12)])); trace(c, back.map(([x, y]) => [x, y + b + w * Math.sin(x / 12 + 1)]), false); c.closePath(); c.fillStyle = col; c.fill(); };
    c.beginPath(); trace(c, top); trace(c, back.map(([x, y]) => [x, y + 52]), false); c.closePath(); stroke(c, K.outline, 9); c.fillStyle = K.pasta; c.fill();
    c.save(); c.clip(); band(17, 27, K.ragu, 2.5); band(27, 32, '#fff3d6', 2); band(38, 47, K.ragu, 2.5); c.restore();
    c.beginPath(); trace(c, top); trace(c, back.map(([x, y]) => [x, y + 13 + 9 * Math.max(0, Math.sin(x / 19)) + 3 * Math.sin(x / 7)]), false); c.closePath(); c.fillStyle = K.bechamel; c.fill(); stroke(c, K.outline, 4.5);
    c.fillStyle = K.gratin; for (let i = 3; i < 61; i += 7) { const [x, y] = top[i]; c.beginPath(); c.ellipse(x, y + 6, 7, 3, 0, 0, 7); c.fill(); }
  }
  // A plank on a crooked post. Once David has been on it, it falls to pieces behind him: s.fell holds when each piece broke off.
  const PIECES = 7;
  function plank(c, x, w, i, whole) {   // one piece, or the whole plank
    c.beginPath(); if (whole) c.roundRect(x, 0, w, 30, 8); else trace(c, [[x, 0], [x + w, 0], [x + w - 5, 10], [x + w + 3, 20], [x + w - 3, 30], [x - 3, 30], [x + 3, 20], [x - 5, 10]]); if (!whole) c.closePath();
    c.fillStyle = K.wood; c.fill(); stroke(c, K.outline, whole ? 5 : 4);
    c.beginPath(); c.moveTo(x + w * .15, i % 2 ? 15 : 19); c.lineTo(x + w * (whole ? .45 : .8), i % 2 ? 15 : 19); if (whole) { c.moveTo(x + w * .6, 14); c.lineTo(x + w * .87, 14); } stroke(c, '#7d4a27', 4);
    const n = whole ? 5 : 1, d = w / n; c.beginPath(); c.moveTo(x - 4, 2); c.lineTo(x + w + 4, 2); for (let k = n; k > 0; k--) c.quadraticCurveTo(x + (k - .5) * d, k % 2 ? 17 : 13, x + (k - 1) * d - (k === 1 ? 4 : 0), k === 1 ? 2 : 8); c.closePath(); c.fillStyle = K.snow; c.fill(); stroke(c, K.outline, 4);
  }
  function beam(c, s, clock) {
    const [x, y] = s.p[0], w = s.x1 - s.x0, a = Math.atan(s.slope(s.x0 + 1)), f = s.fell, d = w / PIECES, mid = f?.[3], tip = mid === undefined ? 0 : Math.max(0, clock - mid);
    if (tip < 1.5) {
      c.save(); c.translate(x + w * .5, y + 20 + w * .5 * Math.tan(a)); c.translate(-tip * 40, 700 * tip * tip); c.rotate(-tip * .5);
      c.beginPath(); trace(c, [[-w * .15, 0], [w * .22, 170], [-w * .08, 310], [w * .22, 480], [-w * .08, 780]]); stroke(c, K.outline, 33); stroke(c, K.woodDark, 23); c.restore();
    }
    c.save(); c.translate(x, y); c.rotate(a);
    if (!f) plank(c, 0, w / Math.cos(a), 0, true);
    else for (let i = 0; i < PIECES; i++) {
      const t = f[i] === undefined ? 0 : Math.max(0, clock - f[i]); if (t > 1.4) continue;
      c.save(); c.translate((i + .5) * d - t * 60 * hash(i, 5), t ? 60 * t + 950 * t * t : 0); c.rotate(t * (hash(i, Math.floor(x)) - .5) * 9); plank(c, -d / 2, d, i, false); c.restore();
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

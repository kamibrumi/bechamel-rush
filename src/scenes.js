// The 17 pieces of mountain. Each one gets a random source r and the speed k (1 = start of the game),
// and returns its surfaces, its things and where it ends. Ported from reference/source/terrain.py.
(function (BR) {
  const { curve, Surf } = BR.physics, C = BR.config, P = C.physics, G = C.groups;
  const rock = (...p) => new Surf('rock', curve(p));
  const slab = (legs, ...p) => new Surf('slab', curve(p), legs);
  const beam = (x, y, w) => new Surf('beam', [[x, y], [x + w / 2, y], [x + w, y]]);
  const O = (k, x, y, a) => ({ k, x, y, ...a });
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const arc = (x0, y0, x1, y1, h, n, k = 'canelon') => times(n, i => { const u = i / (n - 1); return O(k, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - h * 4 * u * (1 - u)); });
  // slides or rolls toward David; `meet` is where they meet if he just keeps skiing
  const mover = (k, meet, a = {}) => { const r = a.r ?? .4, D = a.D ?? 950; return O(k, meet + r * D / (1 + r), 0, { ...a, r, D }); };
  const scene = (surfs, objs, ex, ey) => ({ surfs, objs, ex, ey });

  // How many things in a row a jump clears at speed 480*k, with a comfortable moment to tap
  function fits(H, hw, gap, k, taps = 1) {
    const a = P.firstJump ** 2 / 2 / P.gravity; let t;
    if (taps === 1) t = 2 * Math.sqrt(2 * (a - H) / P.gravity) - G.slackOneTap;
    else { const top = a + P.secondJump ** 2 / 2 / P.gravity; t = Math.sqrt(2 * (a - H) / P.gravity) + P.secondJump / P.gravity + Math.sqrt(2 * (top - H) / P.gravity) - G.slackTwoTaps; }
    return Math.max(1, Math.floor((t * 480 * k - 2 * hw) / gap) + 1);
  }
  function ground(s, o, L) {
    for (const q of o) if (q.r === undefined) q.y += s[0].y(q.x);
    return scene(s, o, ...s[0].p[s[0].p.length - 1]);
  }
  const lane = (L, dip = 0) => rock([0, 0], [200, 15], [L * .4, 60 + dip], [L * .75, 95], [L, 130]);
  const bowl = L => rock([0, 0], [200, 40], [480, 150], [850, 190], [L * .62, 175], [L * .85, 130], [L, 120]);
  const rest = k => G.restSeconds * 480 * k;

  const F = {
    ski_jump(r, k) {
      const g = r.uniform(330, 430) * k, d = r.uniform(-20, 60);
      return scene([rock([0, 0], [140, 20], [420, 230], [600, 285], [760, 215]), rock([760 + g, 250 + d], [1000 + g, 250 + d], [1350 + g, 300 + d], [1350 + g + 350 * k, 340 + d])],
        [...arc(790, 150, 740 + g, 170 + d, 90, 6), ...times(r.int(1, 3), i => O('stump', 1080 + g + i * G.stumpSpacing, 250 + d + 50 * (((80 + i * G.stumpSpacing) / 350) ** 2)))], 1350 + g + 350 * k, 340 + d);
    },
    two_ways(r) {
      return scene([rock([0, 0], [200, 0], [330, 8]), slab([500, 1000], [430, -40], [620, 40], [900, 185], [1080, 215], [1230, 150]),
        rock([420, 450], [800, 450], [1250, 450], [1500, 425], [1800, 435], [2060, 450])],
      [...times(5, i => O('canelon', 620 + i * 95, -20 + i * 52)), O('tortilla', 1330, 40), O('tortilla', 1440, 20), O('tortilla', 640, 370), O('pine', 980, 450),
        O('icicle', 1290, 448), O('icicle', 1350, 442), O('icicle', 1410, 435), O('flag', 800, 450)], 2060, 450);
    },
    launch_tower(r, k) {
      const g = r.uniform(230, 300) * k;
      return scene([rock([0, 0], [120, 10], [330, 150], [480, 175], [620, 140]), slab([690 + g, 960 + g], [620 + g, 60], [820 + g, 40], [1040 + g, 5]),
        rock([1130 + g, 190], [1400 + g, 190], [1750 + g, 250])],
      [...arc(650, 40, 600 + g, -10, 60, 3), ...arc(1080 + g, -140, 1400 + g, 60, 70, 5), O('flag', 850 + g, 15), O('flag', 1560 + g, 214)], 1750 + g, 250);
    },
    pillars(r, k) {
      const s = [rock([0, 0], [120, 0], [240, 6])], o = [O('flag', 120, 0)]; let x = 240, y = 0;
      for (let i = 0; i < 3; i++) {
        x += r.uniform(170, 230) * k; y += r.choice([-50, 30, 70]); const w = r.uniform(250, 320) * k;
        s.push(rock([x, y], [x + w / 2, y - 4], [x + w, y])); o.push(O('flag', x + w * .35, y - 2));
        if (i === 1) o.push(O('mayo', x + w * .72, y - 2));
        x += w;
      }
      const g = 200 * k; s.push(rock([x + g, y + 60], [x + g + 300, y + 60], [x + g + 600, y + 110]));
      return scene(s, [...o, O('tortilla', x + g * .5, y - 130), O('flag', x + g + 420, y + 80)], x + g + 600, y + 110);
    },
    beam_bridge(r, k) {
      const g = r.uniform(480, 560) * k, b = 230 * k;
      return scene([rock([0, 0], [200, 0], [420, 0]), beam(420 + (g - b) / 2, 95, b), rock([420 + g, 10], [700 + g, 10], [1050 + g, 50])],
        [...times(3, i => O('icicle', 230 + i * 50, 0)), ...arc(440, -110, 400 + g, -100, 70, 5), O('pine', 760 + g, 16)], 1050 + g, 50);
    },
    hill(r, k) {
      return scene([rock([0, 0], [160, 45], [420, 10], [640, -20], [900, -20], [1130, 80], [1400, 230], [1650, 255], [1650 + 350 * k, 285])],
        [O('stump', 560, -12), O('pine', 860, -23), O('pine', 915, -16), O('oil', 1130, 35), ...times(5, i => O('canelon', 1190 + i * 70, 65 + i * 36))], 1650 + 350 * k, 285);
    },
    ledges(r, k) {
      const s = [rock([0, 0], [200, 0], [360, 4])], o = []; let x = 360, y = 0;
      for (let i = 0; i < 3; i++) {
        let g = r.uniform(120, 170) * k; y += r.uniform(95, 130); x += g; const w = r.uniform(330, 390) * k;
        s.push(rock([x, y], [x + w * .5, y + 4], [x + w, y + 45]));
        o.push(O(['icicle', 'canelon', 'stump'][i], x + w * .62, y + (i !== 1 ? 8 : -45)), O('canelon', x - g * .5, y - 190), O('canelon', x + 20, y - 160));
        x += w; y += 45;
      }
      const g = 140 * k; s.push(rock([x + g, y + 70], [x + g + 260, y + 75], [x + g + 560, y + 130]));
      return scene(s, o, x + g + 560, y + 130);
    },
    under_tower(r, k) {
      return scene([rock([0, 0], [200 * k, 30], [700 * k, 60], [1300 * k, 50], [1750 * k, 20]), slab([610 * k, 1090 * k], [520 * k, -230], [760 * k, -170], [1040 * k, -125], [1230 * k, -185])],
        [mover('olive', 380 * k, { D: 700 }), O('stump', 820 * k, 60), mover('sled', 1300 * k, { D: 900, load: 1, n: 0 }), ...times(4, i => O('canelon', (700 + i * 95) * k, -240 + i * 20)), O('tortilla', 1360 * k, -250)], 1750 * k, 20);
    },
    flan_canyon(r, k) {
      const a = r.uniform(210, 250) * k, b = r.uniform(430, 500) * k;
      return scene([rock([0, 0], [200, 0], [380, 10]), rock([380 + a, 210], [520 + a, 210], [620 + a, 210]), rock([620 + a + b, -40], [900 + a + b, -40], [1250 + a + b, 20])],
        [O('flan', 500 + a, 210), ...arc(540 + a, 40, 600 + a + b, -130, 110, 5, 'tortilla')], 1250 + a + b, 20);
    },
    lasagna_steps(r, k) {
      const s = [rock([0, 0], [150, 0], [300, 0])], o = []; let x = 300, y = 0;
      for (let i = 0; i < 4; i++) {
        x += r.uniform(110, 150) * k; y += [-45, -45, 40, 60][i]; const w = 210 * k;
        s.push(slab([x + w / 2], [x, y], [x + w / 2, y], [x + w, y])); o.push(O('canelon', x + w * .5, y - 50)); x += w;
      }
      const g = 170 * k; s.push(rock([x + g, y + 90], [x + g + 300, y + 95], [x + g + 600, y + 130]));
      return scene(s, [...o, O('tortilla', x + 60, y - 120)], x + g + 600, y + 130);
    },
    oil_chute(r, k) {
      const g = r.uniform(720, 820) * k;
      return scene([rock([0, 0], [140, 20], [520, 330], [820, 520], [1000, 540], [1160, 450]), rock([1160 + g, 470], [1450 + g, 480], [1900 + g, 560])],
        [O('oil', 250, 70), ...times(5, i => O('canelon', 380 + i * 85, 165 + i * 62)), ...arc(1200, 330, 1130 + g, 330, 170, 6, 'tortilla')], 1900 + g, 560);
    },
    forest(r, k) {
      const gap = G.treeSpacing, a = fits(135, 40, gap, k), b = Math.min(k < 1.2 ? 4 : 6, fits(135, 40, gap, k, 2)), o = []; let x = 420;
      for (const c of [r.int(1, a), a, r.int(Math.max(3, a + 1), b)]) {
        o.push(...times(c, i => O('pine', x + i * gap, 0)));
        if (c > a) o.push(...arc(x - 60, -260, x + c * gap + 40, -260, 60, 4));
        x += c * gap + rest(k) * (c > a ? 1.15 : 1);
      }
      return ground([lane(x)], o);
    },
    hops(r, k) {
      const o = [], n = r.int(3, 4), st = 480 * k * 2 * P.firstJump / P.gravity; let x = 520 * k;
      for (let i = 0; i < n; i++) {
        o.push(O('pine', x - 33, 0), O('pine', x + 33, 0));
        if (i < n - 1) o.push(...arc(x + st * .25, -250, x + st * .75, -250, 70, 3, i % 2 ? 'canelon' : 'tortilla'));
        x += st + 22;
      }
      return ground([rock([0, 0], [200, 15], [x * .5, 40], [x + 350 * k, 75])], o);
    },
    spikes(r, k) {
      const gap = G.spikeSpacing, a = fits(82, 22, gap, k), o = []; let x = 420;
      for (let j = 0; j < 3; j++) {
        const c = r.int(3, a);
        if (j === 1) o.push(O('pine', x - 150 * k, 0));
        o.push(...times(c, i => O('icicle', x + i * gap, 0))); x += c * gap + rest(k);
      }
      return ground([lane(x, 50)], o);
    },
    sled_train(r, k) {
      const n = r.int(3, 5), L = 2700 * k;
      return ground([bowl(L)], [...times(n, i => mover('sled', 900 * k, { off: i * C.movers.sled.chainSpacing, n: i, load: 1, chain: 1 })), mover('sled', 1750 * k, { load: 1, n: 0 }), mover('sled', 2160 * k, { load: 1, n: 0 })]);
    },
    olive_roll(r, k) {
      return ground([bowl(2700 * k)], [820, 1330, 1900].map(a => mover('olive', a * k, { r: r.uniform(...C.movers.olive.ratioRange) })));
    },
    stump_rows(r, k) {   // land on the first one and he hops along the row by himself
      const gap = G.stumpSpacing, o = []; let x = 440;
      for (const c of [2, r.int(2, 3), r.int(3, 5)]) {
        const end = x + (c - 1) * gap; o.push(...times(c, i => O('stump', x + i * gap, 0)), ...arc(end + 90 * k, -170, end + 330 * k, -170, 50, 3, c > 2 ? 'canelon' : 'tortilla'));
        x = end + rest(k) * 1.2;
      }
      return ground([lane(x)], o);
    },
  };
  BR.scenes = { list: C.generator.scenes.map(s => ({ ...s, make: F[s.function] })), fits, tools: { rock, slab, beam, O, times, arc, mover, scene, rest } };
})(globalThis.BR ??= {});

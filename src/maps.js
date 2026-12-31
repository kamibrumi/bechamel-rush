// More pieces of mountain: every terrain below is combined with several sets of obstacles.
// The whole maps in courses.js are made of these pieces. Each piece gets a random source, so one recipe gives many different pieces.
(function (BR) {
  const { fits, tools } = BR.scenes, { rock, slab, beam, O, times, arc, mover, scene, rest } = tools, C = BR.config, G = C.groups;

  /* The terrains. Each returns surfaces, where it ends (ex, ey) and
       lanes  long stretches of snow [surface, from, to] that get groups of obstacles
       bits   short ledges that get one small thing at most
       extra  things that belong to the terrain, such as food over a gap */
  const land = (r, k, x, y, L = 1300) => rock([x, y], [x + L * .3 * k, y + 5], [x + L * .7 * k, y + r.uniform(10, 40)], [x + L * k, y + 60]);
  const ends = s => s.p[s.p.length - 1];
  const TERRAIN = {
    rollers(r, k) {
      const n = 8, s = rock([0, 0], ...times(n, i => [(i + 1) * 340 * k, 20 * (i + 1) + (i % 2 ? 1 : -1) * r.uniform(18, 40)]), [(n + 1) * 340 * k, 200]);
      return { surfs: [s], lanes: [[s, 300, 2950 * k]] };
    },
    plunge(r, k) {
      const d = r.uniform(300, 420), s = rock([0, 0], [180, 10], [650 * k, d], [950 * k, d + 35], [1300 * k, d + 20], [1700 * k, d + 15], [2750 * k, d + 45]);
      return { surfs: [s], lanes: [[s, 1350 * k, 2650 * k]], extra: times(6, i => { const x = (250 + i * 75) * k; return O('canelon', x, s.y(x) - 45); }) };
    },
    stairs_up(r, k) {
      const S = [rock([0, 0], [200, 10], [520 * k, 0])], bits = []; let x = 520 * k, y = 0;
      for (let i = 0; i < 3; i++) { y -= r.uniform(45, 75); const w = r.uniform(560, 660) * k; S.push(rock([x, y], [x + w / 2, y - 4], [x + w, y])); bits.push([S[i + 1], x + w * .55]); x += w; }
      const e = land(r, k, x, y + 170, 1150); S.push(e); return { surfs: S, bits, lanes: [[e, x + 380 * k, x + 1050 * k]], extra: arc(x + 40, y - 40, x + 330 * k, y + 90, 60, 4) };
    },
    stairs_down(r, k) {
      const S = [rock([0, 0], [200, 5], [420 * k, 10])], bits = [], extra = []; let x = 420 * k, y = 10;
      for (let i = 0; i < 4; i++) { y += r.uniform(110, 170); const w = r.uniform(560, 660) * k; S.push(rock([x, y], [x + w / 2, y + 4], [x + w, y + 12])); bits.push([S[i + 1], x + w * .68]); extra.push(O('canelon', x + 50 * k, y - 200), O('canelon', x + 130 * k, y - 170), O('canelon', x + 200 * k, y - 120)); x += w; y += 12; }
      const e = land(r, k, x, y + 100, 700); S.push(e); return { surfs: S, bits, extra };
    },
    islands(r, k) {
      const S = [rock([0, 0], [150, 0], [300, 5])], bits = [], extra = []; let x = 300, y = 0;
      for (let i = 0; i < 5; i++) { const g = r.uniform(140, 200) * k; y += (i % 2 ? 1 : -1) * r.uniform(30, 70) + 14; const w = r.uniform(380, 470) * k; extra.push(O(i % 2 ? 'tortilla' : 'canelon', x + g / 2, y - 130)); x += g; S.push(rock([x, y], [x + w / 2, y - 6], [x + w, y])); if (i % 2) bits.push([S[i + 1], x + w * .62]); x += w; }
      const e = land(r, k, x + 160 * k, y + 60, 1000); S.push(e); return { surfs: S, bits, extra, lanes: [[e, e.x0 + 420 * k, e.x1 - 80]] };
    },
    canyon(r, k) {
      const d = r.uniform(300, 350), a = rock([0, 0], [200, 0], [460 * k, 0]), low = rock([460 * k, d], [900 * k, d + 10], [1900 * k, d + 20], [2900 * k, d + 70]), S = [a, low]; let x = 560 * k, extra = [];
      for (let i = 0; i < 3; i++) { const w = r.uniform(300, 380) * k, y = r.uniform(-20, 30); S.push(slab([x + w / 2], [x, y], [x + w / 2, y + 8], [x + w, y])); extra.push(...times(3, j => O(i === 1 ? 'tortilla' : 'canelon', x + w * (.3 + j * .22), y - 50))); x += w + r.uniform(100, 140) * k; }
      return { surfs: S, extra, lanes: [[low, 900 * k, 2800 * k]] };
    },
    towers(r, k) {
      const g = rock([0, 0], [300, 20], [1300 * k, 60], [2700 * k, 120]), S = [g], extra = [];
      for (const x of [420 * k, 1500 * k]) { const w = r.uniform(480, 620) * k, y = g.y(x) - r.uniform(190, 230); S.push(slab([x + w * .2, x + w * .8], [x, y + 30], [x + w * .5, y + 20], [x + w, y - 30])); extra.push(...times(4, j => O('canelon', x + w * (.25 + j * .16), y - 25)), O('tortilla', x + w + 130 * k, y - 90), O('tortilla', x + w + 230 * k, y - 60)); }
      return { surfs: S, extra, lanes: [[g, 520 * k, 2600 * k]] };
    },
    broken_bridge(r, k) {
      const S = [rock([0, 0], [200, 0], [400, 0])], extra = []; let x = 400, y = 10;
      for (let i = 0; i < 4; i++) { const g = r.uniform(120, 170) * k, w = r.uniform(230, 290) * k; y += r.uniform(-25, 45); extra.push(O('canelon', x + g / 2, y - 140)); S.push(beam(x + g, y, w)); extra.push(O('canelon', x + g + w * .4, y - 50), O('canelon', x + g + w * .75, y - 50)); x += g + w; }
      const e = land(r, k, x + 150 * k, y + 50, 1500); S.push(e); return { surfs: S, extra, lanes: [[e, e.x0 + 400 * k, e.x1 - 80]] };
    },
    kickers(r, k) {
      const S = [], extra = []; let x = 0, y = 0;
      for (let i = 0; i < 3; i++) { const w = 620 * k, g = r.uniform(230, 330) * k, h = r.uniform(35, 55); S.push(rock([x, y], [x + w * .35, y + 45], [x + w * .7, y + 95], [x + w, y + 95 - h])); extra.push(...arc(x + w + 30, y - 40, x + w + g, y - 10, 80, 4, i === 1 ? 'tortilla' : 'canelon')); x += w + g; y += 85; }
      const e = land(r, k, x, y, 1300); S.push(e); return { surfs: S, extra, lanes: [[e, e.x0 + 420 * k, e.x1 - 80]] };
    },
    plateau(r, k) {
      const h = r.uniform(0, 25), a = rock([0, 0], [260, 15], [700 * k, -h + 15], [900 * k, -h], [1500 * k, -h + 5], [2000 * k, -h]), b = land(r, k, 2000 * k, -h + r.uniform(230, 290), 1300);
      return { surfs: [a, b], lanes: [[a, 960 * k, 1880 * k], [b, 2500 * k, 3220 * k]], extra: arc(2050 * k, -h - 60, 2400 * k, -h + 130, 40, 5) };
    },
    halfpipe(r, k) {
      const d = r.uniform(280, 360), g = r.uniform(180, 260) * k, a = rock([0, 0], [150, 20], [580 * k, d - 30], [850 * k, d], [1130 * k, d - 20], [1400 * k, d - 95]), b = land(r, k, 1400 * k + g, d - 40, 1500);
      return { surfs: [a, b], lanes: [[b, b.x0 + 450 * k, b.x1 - 80]], extra: [...times(5, i => { const x = (380 + i * 90) * k; return O('canelon', x, a.y(x) - 45); }), ...arc(1440 * k, d - 245, 1400 * k + g + 200 * k, d - 165, 70, 5, 'tortilla')] };
    },
    roof(r, k) {
      const g = rock([0, 0], [300, 10], [1200 * k, 40], [2700 * k, 110]), w = r.uniform(1050, 1250) * k, x = 430 * k, y = g.y(x) - 215;
      return { surfs: [g, slab([x + w * .1, x + w * .5, x + w * .9], [x, y + 40], [x + w * .3, y + 25], [x + w * .7, y + 60], [x + w, y + 25])], lanes: [[g, 520 * k, 2600 * k]], extra: [...times(9, i => O('canelon', x + w * (.12 + i * .095), y - 15 + 12 * Math.sin(i))), O('tortilla', x + w + 120 * k, y - 60), O('tortilla', x + w + 210 * k, y - 40)] };
    },
    sky_steps(r, k) {
      const g = rock([0, 0], [300, 15], [1400 * k, 50], [2800 * k, 130]), S = [g], extra = []; let x = 420 * k, y = -120;
      for (let i = 0; i < 4; i++) { const w = r.uniform(230, 280) * k; S.push(slab([x + w / 2], [x, y], [x + w / 2, y], [x + w, y])); extra.push(O(i === 3 ? 'tortilla' : 'canelon', x + w * .35, y - 50), O(i === 3 ? 'tortilla' : 'canelon', x + w * .7, y - 50)); x += w + r.uniform(90, 130) * k; y -= r.uniform(55, 85); }
      return { surfs: S, extra: [...extra, ...arc(x, y, x + 420 * k, y + 160, 60, 5)], lanes: [[g, 620 * k, 2700 * k]] };
    },
    downhill(r, k) {
      const q = r.uniform(.2, .27), n = 7, s = rock([0, 0], [200, 20], ...times(n, i => { const x = (520 + i * 330) * k; return [x, x * q + (i % 2 ? 18 : -18)]; }), [2900 * k, 2900 * k * q - 30]);
      return { surfs: [s], lanes: [[s, 600 * k, 2750 * k]] };
    },
    broken_hills(r, k) {
      const S = [], bits = [], extra = []; let x = 0, y = 0;
      for (let i = 0; i < 4; i++) { const w = r.uniform(600, 700) * k, h = r.uniform(30, 60), g = r.uniform(130, 190) * k; S.push(rock([x, y], [x + w * .35, y - (i ? h : 0)], [x + w * .7, y + 10], [x + w, y + 30])); if (i) bits.push([S[i], x + w * .6]); x += w + g; extra.push(...arc(x - g - 20, y - 110, x + 60, y - 90, 50, 3)); y += r.uniform(40, 80); }
      const e = land(r, k, x, y, 800); S.push(e); return { surfs: S, bits, extra };
    },
    moguls(r, k) {   // many small bumps
      const n = 15, s = rock([0, 0], [180, 5], ...times(n, i => [(360 + i * 175) * k, 15 + i * 9 + (i % 2 ? 1 : -1) * r.uniform(9, 15)]), [3000 * k, 170]);
      return { surfs: [s], lanes: [[s, 420 * k, 2850 * k]] };
    },
    terraces(r, k) {   // long steps down, each with room for something
      const S = [], lanes = [], extra = []; let x = 0, y = 0;
      for (let i = 0; i < 2; i++) { const w = r.uniform(1650, 1800) * k; S.push(rock([x, y], [x + w * .5, y + 6], [x + w, y + 10])); lanes.push([S[i], x + 430 * k, x + w - 120 * k]); x += w; y += 10; const h = r.uniform(120, 190); extra.push(...arc(x + 20, y - 70, x + 320 * k, y + h - 60, 50, 4, i === 1 ? 'tortilla' : 'canelon')); y += h; }
      const e = land(r, k, x, y, 800); S.push(e); return { surfs: S, lanes, extra };
    },
    beam_stairs(r, k) {   // wooden beams, each lower than the last
      const S = [rock([0, 0], [200, 0], [420, 5])], extra = []; let x = 420, y = 20;
      for (let i = 0; i < 6; i++) { const g = r.uniform(95, 135) * k, w = r.uniform(210, 260) * k; y += r.uniform(15, 50); S.push(beam(x + g, y, w)); extra.push(O(i === 3 ? 'tortilla' : 'canelon', x + g + w * .35, y - 50), O(i === 3 ? 'tortilla' : 'canelon', x + g + w * .7, y - 50)); x += g + w; }
      const e = land(r, k, x + 130 * k, y + 60, 1300); S.push(e); return { surfs: S, extra, lanes: [[e, e.x0 + 400 * k, e.x1 - 80]] };
    },
    double_deck(r, k) {   // snow below, lasaña above, and more lasaña above that
      const g = rock([0, 0], [300, 15], [1500 * k, 55], [2900 * k, 130]), a = 430 * k, w = r.uniform(900, 1050) * k, y = g.y(a) - 205, b = a + 330 * k, v = r.uniform(620, 740) * k, z = y - 185;
      return { surfs: [g, slab([a + w * .1, a + w * .9], [a, y + 20], [a + w * .5, y + 15], [a + w, y + 30]), slab([b + v * .5], [b, z + 20], [b + v * .5, z + 25], [b + v, z])], lanes: [[g, 520 * k, 2800 * k]],
        extra: [...times(6, i => O('canelon', a + w * (.15 + i * .14), y - 28)), ...times(5, i => O('tortilla', b + v * (.2 + i * .15), z - 28)), ...arc(b + v + 60 * k, z - 40, b + v + 520 * k, z + 190, 70, 5)] };
    },
  };

  // Groups of obstacles. Each gets the surface s and where it starts, and returns its things and where it ends.
  const G1 = G.treeSpacing, on = (s, k, x, a) => O(k, x, s.y(x), a), row = (s, k, x, n, gap) => times(n, i => on(s, k, x + i * gap));
  const above = (s, x0, x1, h, n, kind) => arc(x0, s.y(x0) - h, x1, s.y(x1) - h, 60, n, kind);
  const HOP = 480 * 2 * C.physics.bounce.sled / C.physics.gravity, sledge = (x, k, i, load = true) => mover('sled', x + 60 * k, { off: i * C.movers.sled.chainSpacing, n: i, load: load ? 1 : 0, chain: Math.round(x) });
  const GROUP = {
    trees(r, k, s, x) { const n = r.int(1, fits(135, 40, G1, k)); return [[...row(s, 'pine', x, n, G1), ...above(s, x - 80 * k, x + n * G1 + 60 * k, 215, 3)], x + n * G1]; },
    forest(r, k, s, x) { const n = r.int(3, 4); return [[...row(s, 'pine', x, n, G1), ...above(s, x - 40, x + n * G1 + 40, 265, 4, 'tortilla')], x + n * G1 + 170 * k]; },
    stumps(r, k, s, x) { const g = G.stumpSpacing, n = r.int(2, 4), e = x + (n - 1) * g; return [[...row(s, 'stump', x, n, g), ...above(s, e + 90 * k, e + 330 * k, 170, 3)], e + 60 * k]; },
    springboard(r, k, s, x) { const n = r.int(3, 4), t = x + 190 * k; return [[on(s, 'stump', x), ...row(s, 'pine', t, n, G1), ...above(s, t - 20, t + n * G1, 230, 4)], t + n * G1 + 120 * k]; },   // bounce off the stump to clear the trees
    spikes(r, k, s, x) { const n = r.int(3, 5); return [row(s, 'icicle', x, n, G.spikeSpacing), x + n * G.spikeSpacing]; },
    spiky_tree(r, k, s, x) { const n = r.int(2, 3), t = x + 210 * k; return [[on(s, 'pine', x), ...row(s, 'icicle', t, n, G.spikeSpacing)], t + n * G.spikeSpacing]; },
    olive(r, k, s, x) { return [[mover('olive', x + 60 * k, { r: r.uniform(...C.movers.olive.ratioRange) })], x + 200 * k]; },
    sled(r, k, s, x) { return [[mover('sled', x + 60 * k, { load: 1, n: 0 })], x + 240 * k]; },
    train(r, k, s, x) { const n = r.int(2, 4); return [times(n, i => mover('sled', x + 60 * k, { off: i * C.movers.sled.chainSpacing, n: i, load: 1, chain: Math.round(x) })), x + 420 * k]; },
    // Sleds in all kinds of ways. HOP is how far he flies between two bounces, so the next sled is there when he comes down
    long_train(r, k, s, x) { const n = r.int(5, 7); return [times(n, i => sledge(x, k, i, i % 3 !== 1)), x + 620 * k]; },
    two_trains(r, k, s, x) { const y = x + HOP * k * 1.55; return [[...times(3, i => sledge(x, k, i)), ...times(r.int(2, 3), i => sledge(y, k, i)), ...above(s, x + 330 * k, y - 30 * k, 190, 3)], y + 420 * k]; },
    leapfrog(r, k, s, x) { const n = r.int(3, 4); return [times(n, i => [mover('sled', x + (60 + i * HOP) * k, { load: 1, n: 0 }), ...(i < n - 1 ? above(s, x + (60 + (i + .3) * HOP) * k, x + (60 + (i + .75) * HOP) * k, 215, 3, i % 2 ? 'tortilla' : 'canelon') : [])]).flat(), x + ((n - 1) * HOP + 240) * k]; },
    sled_trees(r, k, s, x) { const n = r.int(3, 4), t = x + 260 * k; return [[mover('sled', x + 60 * k, { load: 1, n: 0 }), ...row(s, 'pine', t, n, G1), ...above(s, t - 20, t + n * G1, 250, 4)], t + n * G1 + 130 * k]; },   // bounce off the sled to clear the trees
    train_spikes(r, k, s, x) { return [[...times(4, i => sledge(x, k, i)), ...row(s, 'icicle', x + 170 * k, r.int(4, 6), G.spikeSpacing)], x + 640 * k]; },   // ride the train through the icicles
    sled_olive(r, k, s, x) { return [['sled', 'olive', 'sled'].map((q, i) => mover(q, x + (60 + i * HOP) * k, q === 'sled' ? { load: 1, n: 0 } : { r: .4 })), x + (2 * HOP + 240) * k]; },
    treetops(r, k, s, x) { const n = r.int(2, 4); return [times(n, i => [on(s, 'pine', x + i * (HOP + 25) * k), on(s, 'pine', x + i * (HOP + 25) * k + G1), ...(i < n - 1 ? above(s, x + (i + .35) * HOP * k, x + (i + .8) * HOP * k, 260, 3, 'tortilla') : [])]).flat(), x + ((n - 1) * HOP + 200) * k]; },
    flan(r, k, s, x) { const y = s.y(x); return [[on(s, 'flan', x), ...arc(x + 110 * k, y - 260, x + 520 * k, y - 240, 130, 6, r() < .5 ? 'tortilla' : 'canelon')], x + 430 * k]; },
    mayo(r, k, s, x) { return [[on(s, 'mayo', x)], x + 60]; },
    slalom(r, k, s, x) { const g = 150 * k; return [times(4, i => [on(s, 'flag', x + i * g), O('canelon', x + (i + .5) * g, s.y(x + (i + .5) * g) - (i % 2 ? 150 : 48))]).flat(), x + 4 * g]; },
    oil_spikes(r, k, s, x) { return [[O('oil', x, s.y(x) - 45), ...row(s, 'icicle', x + 260 * k, r.int(4, 6), G.spikeSpacing)], x + 560 * k]; },
  };
  // Something small for a short ledge
  const SMALL = {
    trees: (r, k, s, x) => row(s, 'pine', x, 1, G1), forest: (r, k, s, x) => row(s, 'pine', x, r.int(1, fits(135, 40, G1, k)), G1),
    stumps: (r, k, s, x) => row(s, 'stump', x - 60, 2, G.stumpSpacing), springboard: (r, k, s, x) => row(s, 'stump', x, 1, 0),
    spikes: (r, k, s, x) => row(s, 'icicle', x - 40, r.int(2, 4), G.spikeSpacing), flan: (r, k, s, x) => [on(s, 'flan', x)], mayo: (r, k, s, x) => [on(s, 'mayo', x)],
    slalom: (r, k, s, x) => [on(s, 'flag', x - 90), O('canelon', x - 10, s.y(x) - 48), on(s, 'flag', x + 70)],
  };
  Object.assign(SMALL, { spiky_tree: SMALL.spikes, oil_spikes: SMALL.spikes, olive: SMALL.stumps, sled: SMALL.slalom, train: SMALL.slalom, long_train: SMALL.slalom, two_trains: SMALL.slalom, leapfrog: SMALL.stumps, sled_trees: SMALL.trees, train_spikes: SMALL.spikes, sled_olive: SMALL.stumps, treetops: SMALL.trees });

  const SETS = {
    trees: ['a forest', ['trees', 'forest', 'trees']],
    stumps: ['stumps', ['stumps', 'springboard', 'stumps']],
    spikes: ['icicles', ['spikes', 'spiky_tree', 'oil_spikes']],
    olives: ['rolling olives', ['olive', 'trees', 'olive']],
    sleds: ['gift sleds', ['leapfrog', 'train', 'sled_trees', 'slalom']],
    flans: ['bouncy flans', ['flan', 'trees', 'flan']],
    mayo: ['falling mayo', ['mayo', 'stumps', 'mayo']],
    feast: ['a feast', ['slalom', 'flan', 'sled']],
    rush: ['olive oil', ['oil_spikes', 'springboard', 'olive']],
    mix: ['a bit of everything', ['stumps', 'spikes', 'trees', 'sled']],
    // for the second hundred maps
    trains: ['long trains', ['long_train', 'two_trains', 'train_spikes']],
    leapfrog: ['leapfrog sleds', ['leapfrog', 'sled_trees', 'leapfrog', 'slalom']],
    parade: ['sleds and olives', ['sled_olive', 'two_trains', 'olive']],
    party: ['a sled party', ['leapfrog', 'long_train', 'sled_trees', 'train_spikes', 'sled_olive']],
    treetops: ['treetops', ['treetops', 'forest', 'trees']],
    bouncy: ['flans and stumps', ['flan', 'stumps', 'springboard']],
    danger: ['icicles and mayo', ['spikes', 'mayo', 'spiky_tree']],
    slalom: ['a flag slalom', ['slalom', 'trees', 'slalom', 'sled']],
    slippery: ['oil and sleds', ['oil_spikes', 'leapfrog', 'springboard']],
    wild: ['everything at once', ['two_trains', 'treetops', 'spikes', 'olive', 'flan', 'stumps', 'sled_trees']],
  };
  const NAMES = { rollers: 'Rolling hills', plunge: 'Big plunge', stairs_up: 'Stairs up', stairs_down: 'Stairs down', islands: 'Islands', canyon: 'Canyon', towers: 'Lasaña towers', broken_bridge: 'Broken bridge', kickers: 'Ski jumps', plateau: 'High plateau', halfpipe: 'Half-pipe', roof: 'Lasaña roof', sky_steps: 'Steps to the sky', downhill: 'Fast downhill', broken_hills: 'Broken hills' };
  // One piece of each kind, to test them all
  const TABLE = {
    rollers: 'trees stumps spikes sleds flans mayo mix', plunge: 'trees olives sleds rush mayo mix', stairs_up: 'trees stumps spikes mayo feast', stairs_down: 'trees stumps spikes flans feast mayo',
    islands: 'trees stumps spikes olives sleds', canyon: 'trees stumps olives sleds rush feast', towers: 'trees stumps spikes olives feast mix', broken_bridge: 'stumps spikes sleds flans rush feast',
    kickers: 'trees stumps olives sleds rush mayo', plateau: 'trees stumps spikes olives flans mix', halfpipe: 'trees sleds spikes flans mayo mix', roof: 'spikes stumps olives sleds mayo',
    sky_steps: 'trees stumps spikes olives sleds', downhill: 'trees stumps spikes flans feast', broken_hills: 'trees stumps spikes',
  };
  const HARD = { rollers: 0, plunge: 0, stairs_down: 0, downhill: .1, plateau: 0, towers: 0, roof: 0, sky_steps: 0, canyon: .1, stairs_up: .1, kickers: .15, halfpipe: .15, islands: .2, broken_bridge: .2, broken_hills: .15 };

  // Sleds and olives come from far ahead. While they are on the screen they must not come up over a step or out of a gap
  function comesUpAStep(surfs, s, things) {
    const next = surfs.filter(q => q.kind === 'rock' && q.x0 >= s.x1 - 1).sort((p, q) => p.x0 - q.x0)[0]; if (!next || (next.x0 < s.x1 + 5 && Math.abs(next.y(next.x0) - s.y(s.x1)) < 30)) return false;
    return things.some(o => o.r !== undefined && o.x - o.r * (o.D - 1250) / (1 + o.r) + (o.off || 0) > s.x1);
  }

  function make(terrain, set) {
    const kinds = SETS[set][1];
    return (r, k) => {
      const t = TERRAIN[terrain](r, k), o = [...(t.extra || [])]; let was = null;
      const next = () => { const q = was === null ? kinds[0] : r.choice(kinds.filter(c => c !== was)); return was = q; };   // the thing the map is named after always comes first
      for (const [s, x] of t.bits || []) o.push(...SMALL[next()](r, k, s, x));
      if (!(t.bits || []).length || !t.lanes) was = null;
      for (const [s, a, b] of t.lanes || []) {
        let x = a + r.uniform(0, 60) * k;
        for (let tries = 0; x < b - 60 * k && tries < 12; tries++) {
          const [things, end] = GROUP[next()](r, k, s, x);
          if (end > b + 60 * k || comesUpAStep(t.surfs, s, things)) continue;   // too long for what is left, try another
          o.push(...things); const free = rest(k) * r.uniform(.55, .85);
          if (r() < .4) o.push(...times(4, i => { const u = end + free * (.3 + i * .13); return O('canelon', u, s.y(Math.min(u, s.x1)) - 48); }).filter(c => c.x < b));
          x = end + free;
        }
      }
      const last = t.surfs.reduce((p, q) => q.kind === 'rock' && q.x1 > p.x1 ? q : p, t.surfs[0]);
      const [ex, ey] = ends(last), out = rock([ex, ey], [ex + 160 * k, ey + 10], [ex + 330 * k, ey + 24]);   // clear snow before the next map
      return scene([...t.surfs, out], o.sort((p, q) => p.x - q.x), ...ends(out));
    };
  }
  for (const t in TABLE) for (const s of TABLE[t].split(' '))
    BR.scenes.list.push({ name: `${NAMES[t]} with ${SETS[s][0]}`, unlockAt: HARD[t], terrain: t, set: s, make: make(t, s) });
  Object.assign(HARD, { moguls: 0, terraces: 0, double_deck: 0, beam_stairs: .2 }); Object.assign(BR.scenes, { make, SETS, HARD });
})(globalThis.BR ??= {});

// The 200 maps. Each is a whole run downhill, about 45 seconds long: 20 places, each in 10 versions.
// A map is a fixed list of 8 pieces with a fixed seed each, so it is the same every time. Later in a run it is stretched, because David is faster.
(function (BR) {
  const { list, make, SETS, HARD } = BR.scenes, { random } = BR.generator;
  // name, terrains, last piece, and how much the whole mountain leans downhill
  const PLACES = [
    ['Lasaña Valley', 'towers roof sky_steps canyon', 'lasagna_steps', .08],
    ['The Islands', 'islands broken_hills broken_bridge rollers', 'pillars', .08],
    ['The Grand Plunge', 'plunge downhill plateau stairs_down', 'oil_chute', .1],
    ['Flan Canyon', 'canyon halfpipe broken_bridge plunge', 'flan_canyon', .08],
    ['Stair Mountain', 'stairs_down stairs_up sky_steps kickers', 'ledges', .08],
    ['Rolling Hills', 'rollers broken_hills downhill plunge', 'hill', .1],
    ['Jump Park', 'kickers halfpipe plateau rollers', 'ski_jump', .1],
    ['Tower Town', 'towers stairs_down roof kickers', 'launch_tower', .08],
    ['Broken Pass', 'broken_bridge broken_hills islands plateau', 'beam_bridge', .08],
    ['The Long Slide', 'downhill rollers plunge halfpipe', 'two_ways', .11],
    // for the second hundred
    ['Mogul Field', 'moguls rollers downhill kickers', 'stump_rows', .1],
    ['The Terraces', 'terraces stairs_down plateau moguls', 'ledges', .08],
    ['Beam Valley', 'beam_stairs broken_bridge islands terraces', 'beam_bridge', .08],
    ['Double Deck', 'double_deck roof towers moguls', 'two_ways', .08],
    ['Sled City', 'rollers terraces downhill plateau', 'sled_train', .1],
    ['Cloud Road', 'sky_steps double_deck beam_stairs towers', 'lasagna_steps', .08],
    ['Big Air', 'kickers halfpipe plunge moguls', 'ski_jump', .11],
    ['Olive Grove', 'downhill terraces rollers canyon', 'olive_roll', .1],
    ['Flan Falls', 'plunge beam_stairs halfpipe canyon', 'flan_canyon', .09],
    ['The Last Descent', 'plunge kickers broken_hills double_deck', 'oil_chute', .12],
  ];
  // the obstacles a version is about, and special pieces that go with them
  const SPECIAL = {
    trees: 'forest hops', stumps: 'stump_rows hill', spikes: 'spikes beam_bridge', olives: 'olive_roll under_tower', sleds: 'sled_train under_tower',
    flans: 'flan_canyon launch_tower', mayo: 'pillars ledges', feast: 'two_ways lasagna_steps', rush: 'oil_chute ski_jump', mix: 'ledges two_ways',
    trains: 'sled_train under_tower', leapfrog: 'under_tower sled_train', parade: 'under_tower olive_roll', party: 'sled_train under_tower', treetops: 'hops forest',
    bouncy: 'stump_rows launch_tower', danger: 'spikes pillars', slalom: 'pillars two_ways', slippery: 'oil_chute hill', wild: 'olive_roll hops',
  };
  const known = f => list.find(s => s.function === f), KINDS = Object.keys(SETS), EASY = ['rollers', 'plunge', 'downhill', 'plateau', 'towers', 'roof'];

  function design(place, set, number, kinds, surprises) {
    const [name, terrains, last, tilt] = place, own = terrains.split(' '), r = random(number * 7919), pieces = [], used = new Set(); let was = '';
    const terrain = (from, about) => {
      const ok = from.filter(t => t !== was && !used.has(t + about)), t = was = r.choice(ok.length ? ok : from.filter(t => t !== was)); used.add(t + about);
      pieces.push({ name: `${t} ${about}`, make: make(t, about) });
    };
    const scene = f => { was = ''; used.add(f); pieces.push({ name: f, make: known(f).make }); };
    const other = () => r.choice(kinds.filter(k => k !== set)), special = SPECIAL[set].split(' ').filter(f => f !== last), easy = own.filter(t => HARD[t] === 0);
    terrain(easy.length ? easy : EASY, set);                       // an easy start that shows what this map is about
    terrain(own, set);
    scene(special[0]);
    terrain(own, other());
    terrain(own, set);
    scene(r.choice(surprises.filter(f => f !== last && !used.has(f))));   // a surprise
    terrain(own, set);
    scene(last);                                                   // the big ending of this place
    pieces.forEach((p, i) => { p.seed = number * 1000 + i * 37; });
    return { number, name: `${name} with ${SETS[set][0]}`, tilt, pieces };
  }
  // 1 to 10 are ten places, each with another kind of obstacle, and so on. 101 to 200 have their own places and obstacles
  const S1 = ['ski_jump', 'ledges', 'stump_rows', 'hill', 'hops', 'sled_train', 'launch_tower', 'pillars'], S2 = ['ski_jump', 'under_tower', 'two_ways', 'olive_roll', 'hops', 'sled_train', 'launch_tower', 'lasagna_steps', 'oil_chute'];
  BR.courses = Array.from({ length: 200 }, (_, n) => {
    const i = n % 100, h = n < 100 ? 0 : 10, kinds = KINDS.slice(h, h + 10);
    return design(PLACES[h + i % 10], kinds[(i + Math.floor(i / 10)) % 10], n + 1, kinds, h ? S2 : S1);
  });
})(globalThis.BR ??= {});

// Plays the sound files in assets/audio (made by tools/make-sounds.mjs). They start with the first tap, as browsers require.
// There are two ways to play them. From a web address and in the iPhone app: Web Audio, which is the quickest on a phone. Opened as a file, or when Web Audio
// does not really run: plain audio elements. Each way takes over when the other one fails.
(function (BR) {
  const NAMES = 'jump flip spin land eat comboLost smash bounce flan present oil splat flag fiveFlags crash fallen record crumble button'.split(' ');
  const VOLUME = .75, COPIES = 3, file = n => `assets/audio/${n}.wav`, now = () => performance.now();
  // How much higher to play it: canelones in a row climb the scale, and so do flags and spins
  const pitch = { eat: n => 2 ** (Math.min(n || 0, 24) / 12), flag: n => [1, 1.122, 1.26, 1.498, 1.682][((n || 1) - 1) % 5], spin: n => 2 ** (((n || 1) - 1) / 6) };
  let on = true, blocked = false, last = null;

  // 1. Audio elements, a few copies of each so that a sound can start again before it ends
  const pool = {};
  function prepare() {
    for (const n of NAMES) pool[n] ??= { i: 0, a: Array.from({ length: COPIES }, () => { const a = new Audio(file(n)); a.preload = 'auto'; a.volume = VOLUME; a.preservesPitch = a.webkitPreservesPitch = false; return a; }) };
    if (!song) { song = tape = new Audio(file('song')); tape.loop = true; tape.preload = 'auto'; tape.preservesPitch = tape.webkitPreservesPitch = false; }
    if (location.protocol !== 'file:') load();
  }
  function playElement(n, rate) {
    const p = pool[n], a = p.a[p.i = (p.i + 1) % COPIES]; a.currentTime = 0; a.playbackRate = rate; last = 'element';
    a.play()?.catch?.(e => { if (e.name === 'NotAllowedError') blocked = true; });
  }
  function unblock() {   // Safari wants every element to be started once by a tap
    blocked = false;
    for (const n of NAMES) for (const a of pool[n].a) { a.volume = 0; a.play()?.then?.(() => { a.pause(); a.currentTime = 0; a.volume = VOLUME; }, () => { a.volume = VOLUME; }); }
  }

  // 2. Web Audio
  let ac, out, seen = 0, seenAt = 0; const data = {}, ready = {};
  function open() {   // it stays silent until the first tap, but it can get the sounds ready
    const A = window.AudioContext || window.webkitAudioContext; if (ac || !A) return;
    try { ac = new A(); } catch { return; } out = ac.createGain(); out.gain.value = VOLUME; out.connect(ac.destination); seenAt = now();
  }
  function load() { open(); for (const n of [...NAMES, 'song']) fetch(file(n)).then(r => r.ok ? r.arrayBuffer() : null).then(b => { data[n] = b; if (ac) decode(); }).catch(() => {}); }
  function decode() { for (const n in data) if (data[n]) { const b = data[n]; data[n] = null; ac.decodeAudioData(b, d => { ready[n] = d; }, () => {}); } }
  function running() {   // a browser can say "running" while its clock stands still
    if (!ac || ac.state !== 'running') return false;
    if (ac.currentTime !== seen) { seen = ac.currentTime; seenAt = now(); return true; }
    return now() - seenAt < 300;
  }
  function playBuffer(n, rate) { const s = ac.createBufferSource(); s.buffer = ready[n]; s.playbackRate.value = rate; s.connect(out); s.onended = () => s.disconnect(); s.start(); last = 'web audio'; }

  // The song goes round and round while he skis, and runs down like an old record when he crashes
  let song, tape, playing = false, winding = 0;
  const disc = {   // the song through Web Audio, with the same buttons as an audio element
    paused: true, node: null, pos: 0, at: 0, rate: 1,
    get currentTime() { return this.paused ? this.pos : (this.pos + (ac.currentTime - this.at) * this.rate) % ready.song.duration; },
    set currentTime(v) { const go = !this.paused; this.pause(); this.pos = v; if (go) this.play(); },
    get playbackRate() { return this.rate; },
    set playbackRate(v) { this.pos = this.currentTime; this.at = ac.currentTime; this.rate = v; if (this.node) this.node.playbackRate.value = v; },
    play() { if (!this.paused) return; const n = this.node = ac.createBufferSource(); n.buffer = ready.song; n.loop = true; n.playbackRate.value = this.rate; n.connect(out); n.start(0, this.pos); this.at = ac.currentTime; this.paused = false; },
    pause() { if (this.paused) return; this.pos = this.currentTime; this.paused = true; this.node.stop(); this.node.disconnect(); this.node = null; },
  };
  function sing() { if (song && on && playing) song.play()?.catch?.(() => {}); }
  const music = {
    begin() { if (!song) return; clearInterval(winding); song.pause(); song = ready.song ? disc : tape; song.currentTime = 0; song.playbackRate = 1; playing = true; sing(); },
    pause() { playing = false; song?.pause(); },
    resume() { if (winding && song.playbackRate < 1) return; playing = true; sing(); },
    speed(v) {
      if (playing && on && song === disc && !running() && now() - seenAt > 1500) { disc.pause(); song = tape; sing(); }   // Web Audio does not run: use the other way
      if (playing && Math.abs(song.playbackRate - v) > .01) song.playbackRate = v;   // quicker and higher as he speeds up
    },
    crash() { if (!playing) return; playing = false; clearInterval(winding); winding = setInterval(() => { const v = song.playbackRate - .07; if (v < .3) { clearInterval(winding); song.pause(); } else song.playbackRate = v; }, 60); },
  };

  function start() {   // on every tap and key
    if (blocked) unblock();
    if (playing && song.paused) sing();
    if (location.protocol === 'file:') return;
    open(); if (!ac) return;
    if (ac.state !== 'running') { seenAt = now(); ac.resume()?.catch?.(() => {}); }
    decode();
  }
  function play(n, v) {
    if (!on || !pool[n]) return;
    const rate = pitch[n]?.(v) || 1;
    if (ready[n] && running()) playBuffer(n, rate); else playElement(n, rate);
  }
  BR.sound = {
    names: NAMES, file, prepare, start, play, get last() { return last; }, get on() { return on; }, set on(v) { on = v; if (!v) song?.pause(); else sing(); },
    music, get song() { return song; },
    hear(e) {
      if (e.type === 'crash') { music.crash(); play(e.how === 'gap' ? 'fallen' : e.how === 'mayo' ? 'splat' : 'crash'); }
      else if (e.type === 'bounce') play(e.o.k === 'flan' ? 'flan' : 'bounce');
      else if (e.type === 'eat') play('eat', e.combo); else play(e.type === 'board' ? 'land' : e.type, e.n);
    },
  };
})(globalThis.BR ??= {});

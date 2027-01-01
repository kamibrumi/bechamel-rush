// Puts it together: screens, taps and keys, and the loop
(function (BR) {
  const { Run, DT, scores } = BR.game, $ = id => document.getElementById(id), q = new URLSearchParams(location.search), num = k => q.has(k) ? Number(q.get(k)) : undefined;
  // For testing on the computer: ?seed=5  ?map=3 (1 to 200, again and again)  ?pace=700  ?hits=1  ?bot=1
  const test = { seed: num('seed'), map: q.has('map') ? num('map') - 1 : undefined, pace: num('pace'), hits: q.has('hits'), bot: q.has('bot') };
  const kept = scores.load(); let view, run, bot, state = 'loading', park = Math.floor(Math.random() * 3), left = 0, last = 0, shown = {}, since = 0;
  BR.sound.on = kept.soundOn;
  for (const r of BR.rewards.LIST) new Image().src = r.file;   // ready before he wins one, also without internet

  function show(s) {
    state = s; since = 0; document.body.dataset.screen = s;
    document.activeElement?.blur?.();
  }
  function text(id, v) { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }
  function newRun() {
    const fresh = scores.load(); kept.day = fresh.day; kept.date = fresh.date;
    run = new Run(test.seed ?? Math.floor(Math.random() * 1e9), { map: test.map, pace: test.pace, recent: kept.recent }); bot = test.bot ? new BR.Bot() : null;
    park = (park + 1) % 3; view.reset(park); left = 0; shown = {}; hud();
    $('hint').hidden = kept.runs > 2; $('hint').textContent = `${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Press space or click'} to jump. Keep tapping in the air to flip.`; show('run'); BR.sound.music.begin();
  }
  function hud() {
    if (run.t > 4) $('hint').hidden = true; BR.sound.music.speed(Math.min(3, Math.sqrt(run.m.zone(run.s.x).pace / 480)));
    text('score', run.score); text('name', `David’s Béchamel Rush${BR.sound.on ? '' : '  ·  Sound off'}`); text('bests', `Best ${kept.best}  ·  Today ${kept.day}`); if (shown.flags !== run.flags) { shown.flags = run.flags; [...$('flags').children].forEach((f, i) => f.src = `assets/ui/flag-count-${i < run.flags ? 'full' : 'empty'}.svg`); }
    const c = run.combo >= 3 ? `${run.combo} canelones in a row` : ''; text('combo', c); $('combo').classList.toggle('on', !!c);
  }
  function over() {
    kept.recent = [...(kept.recent || []), ...run.maps].slice(-20);   // the next run starts with other maps
    const r = scores.add(kept, run.score);
    text(r.record ? 'newScore' : 'endScore', run.score);
    if (r.record) { const prize = BR.rewards.next(kept); scores.save(kept); $('prize').src = prize.file; $('oldBest').textContent = `You earned ${prize.name}!${r.old ? ` Old best: ${r.old}` : ''}`; BR.sound.play('record'); show('record'); }
    else { $('ouch').textContent = { gap: 'Whoa, a long way down!', mayo: 'Not the mayo!', olive: 'Olive attack!', sled: 'Special delivery!', pine: 'Hello, tree!', stump: 'Ouch, a stump!', icicle: 'Pointy!' }[run.dead.how] || 'Ouch!'; $('endBests').textContent = `Best ${kept.best}  ·  Today ${kept.day}`; show('over'); }
  }
  const pause = () => { if (state === 'run' && run.phase !== 'dead') { show('pause'); BR.sound.music.pause(); } };
  const resume = () => { last = 0; show('run'); BR.sound.music.resume(); };
  const home = () => { BR.sound.music.pause(); $('titleBest').textContent = kept.best ? `Best ${kept.best}` : ''; offerFull(); show('title'); };
  function sound() { kept.soundOn = BR.sound.on = !BR.sound.on; scores.save(kept); BR.sound.start(); BR.sound.play('button'); for (const i of document.querySelectorAll('.soundIcon')) i.src = `assets/ui/sound-${BR.sound.on ? 'on' : 'off'}.svg`; }
  // Without the bars of the browser. An iPhone browser can't do that for a game, only a game on the home screen can, so there it explains how
  const page = document.documentElement, canFull = !!page.requestFullscreen && document.fullscreenEnabled;
  const alone = () => navigator.standalone || !!document.fullscreenElement || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const offerFull = () => { $('fullButton').hidden = !/^https?:$/.test(location.protocol) || !matchMedia('(pointer: coarse)').matches || alone(); };
  const full = () => { if (canFull) page.requestFullscreen({ navigationUI: 'hide' }).then(offerFull, () => show('full')); else show('full'); };
  const act = { full, play: newRun, again: newRun, pause, resume, home, sound };

  function press() {   // the one button of the game
    BR.sound.start();
    if (state === 'run') { run.tap(); if (run.phase === 'run') $('hint').hidden = true; }
  }
  function main(key) {   // space or enter on a menu presses its main button
    if (state === 'title' || ((state === 'over' || state === 'record') && since > .35)) newRun(); else if (state === 'pause') resume(); else if (state === 'full') home();
  }
  function wire() {
    addEventListener('pointerdown', e => { if (e.button > 0) return; const b = e.target.closest('button'); if (b) return; e.preventDefault(); press(); }, { passive: false });
    addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; BR.sound.start(); if (since < .2 && b.dataset.act !== 'pause' && b.dataset.act !== 'sound') return; BR.sound.play('button'); act[b.dataset.act](); b.blur(); });
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') { e.preventDefault(); if (e.repeat) return; BR.sound.start(); if (state === 'run') press(); else main(); }
      else if (e.code === 'KeyP' || e.code === 'Escape') { if (state === 'pause') resume(); else pause(); }
      else if (e.code === 'KeyM') sound();
    });
    for (const n of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(n, e => e.preventDefault());
    document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', () => { if (!test.bot) pause(); });
    addEventListener('resize', () => { if (upright()) pause(); });
  }
  const upright = () => matchMedia('(orientation: portrait) and (pointer: coarse)').matches;

  function loop(ms) {
    requestAnimationFrame(loop); const now = ms / 1000, dt = last ? Math.min(.05, now - last) : 0; last = now; since += dt;
    if (upright()) { if (state === 'run') pause(); return; }
    view.check();
    if (state === 'run' || state === 'over') {
      left += dt;
      while (left >= DT) { left -= DT; if (bot) bot.play(run); run.tick(); for (const e of run.events) { view.hear(e, run); BR.sound.hear(e); } run.events.length = 0; }
      if (run.phase !== 'dead') { const k = run.m.paceNow() / 480, x = run.s.x + view.VW; if (!run.m.work(x + 2600 * k * k, 4)) run.m.work(x + 500 * k, 30); }
      view.frame(run, left / DT, dt, now, { hits: test.hits });
      if (state === 'run') { hud(); if (run.over) over(); }
    } else if (state === 'title' || state === 'full') view.still('ski', now, park, { size: 1.9 });
    else if (state === 'record') view.still('cheer', now, park, { speed: 0, at: .2, size: 1.7 });
    else if (state === 'pause') view.frame(run, 0, 0, now, { hits: test.hits });
  }

  function keep() {   // from a web address: keep a copy, so the game also starts without internet
    if (!/^https?:$/.test(location.protocol) || !navigator.serviceWorker) return;
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(w => setTimeout(() => w.active.postMessage([location.href.split(/[?#]/)[0], ...performance.getEntriesByType('resource').map(r => r.name).filter(n => n.startsWith(location.origin)), ...['empty', 'full'].map(n => new URL(`assets/ui/flag-count-${n}.svg`, location.href).href)]), 3000)).catch(() => {});
  }
  BR.start = async () => {
    view = new BR.draw.View($('game')); wire();
    for (const i of document.querySelectorAll('.soundIcon')) i.src = `assets/ui/sound-${BR.sound.on ? 'on' : 'off'}.svg`;
    try { await BR.draw.load(p => { $('bar').style.width = `${p * 100}%`; }); } catch (e) { $('loadText').textContent = e.message; return; }
    BR.sound.prepare(); home(); requestAnimationFrame(loop); if (test.bot) newRun(); keep();
  };
  BR.debug = { get run() { return run; }, get state() { return state; }, get view() { return view; }, kept };
  BR.start();
})(globalThis.BR ??= {});

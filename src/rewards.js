// What David wins for a new best score: a random food each time, and no food twice until he has won them all
(function (BR) {
  const LIST = [['torrija', 'a torrija', 'elements/svg/torrija.svg'], ['jamon', 'jamón'], ['manchego', 'queso manchego'], ['ternasco', 'a plate of ternasco'], ['banana-bread', 'banana bread'], ['coffee', 'a Revival coffee'],
    ['burger', 'a Capital Burger burger'], ['burrito', 'a Chipotle burrito'], ['meatballs', 'meatballs'], ['gambas', 'gambas al ajillo'], ['steak', 'a steak'], ['ribeye', 'a ribeye'], ['pizza', 'a Domino’s pizza'],
    ['paella', 'paella'], ['bagel', 'a Pavement bagel'], ['zacusca', 'zacuscă'], ['turron', 'turrón']].map(([id, name, file]) => ({ id, name, file: `assets/${file || `rewards/${id}.svg`}` }));
  function next(kept, rnd = Math.random) {   // kept.won: the foods won so far, saved with the best score
    const won = Array.isArray(kept.won) ? kept.won : []; let left = LIST.filter(r => !won.includes(r.id)), start = won;
    if (!left.length) { start = []; left = LIST.filter(r => r.id !== won.at(-1)); }
    const r = left[Math.floor(rnd() * left.length)]; kept.won = [...start, r.id]; return r;
  }
  BR.rewards = { LIST, next };
})(globalThis.BR ??= {});

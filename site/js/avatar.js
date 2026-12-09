/* Stringboard avatar maker: a flat head-and-shoulders portrait drawn as SVG from a few choices.
   AV.svg(o) returns the SVG text; AV.OPTS lists the choices; AV.random(seed) gives a starting look. */
const AV = (() => {
  const OPTS = {
    skin: ['#f6d7c3', '#eec1a0', '#d9a07b', '#b97b55', '#8d5a3b', '#5e3a26'],
    hairColor: ['#2b2220', '#5a3a26', '#8b5a2b', '#c58a46', '#e3c27a', '#b5462e', '#9a9a9a', '#ece8e2'],
    hair: ['short', 'side', 'long', 'bob', 'bun', 'curly', 'ponytail', 'bald'],
    face: ['calm', 'smile', 'stern', 'worried'],
    beard: ['none', 'stubble', 'beard', 'moustache'],
    glasses: ['none', 'round', 'square'],
    shirt: ['#3b4a6b', '#7a2e2e', '#2f5d4a', '#5b4a7a', '#8a6a3a', '#2b2b2b', '#c9c2b8'],
    bg: ['#e8e1dc', '#dbe4f0', '#e6efe0', '#f3e2d6', '#ece2f3', '#f0ead2']
  };
  const NAMES = {
    hair: { short: 'Short', side: 'Side part', long: 'Long', bob: 'Bob', bun: 'Bun', curly: 'Curly', ponytail: 'Ponytail', bald: 'None' },
    face: { calm: 'Calm', smile: 'Smile', stern: 'Stern', worried: 'Worried' },
    beard: { none: 'None', stubble: 'Stubble', beard: 'Beard', moustache: 'Moustache' },
    glasses: { none: 'None', round: 'Round', square: 'Square' }
  };
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  function svg(o) {
    const s = o.skin, sd = shade(s, .88), h = o.hairColor, hd = shade(h, .8), sh = o.shirt;
    // hair that sits behind the head
    const back = {
      long: `<path d="M30 52 C28 28 44 18 60 18 C76 18 92 28 90 52 L94 96 C84 100 36 100 26 96 Z" fill="${h}"/>`,
      bob: `<path d="M33 54 C30 30 45 20 60 20 C75 20 90 30 87 54 L88 74 C80 78 40 78 32 74 Z" fill="${h}"/>`,
      ponytail: `<path d="M84 44 C98 50 100 72 92 86 C90 74 88 62 82 54 Z" fill="${h}"/>`,
      bun: `<circle cx="60" cy="17" r="11" fill="${h}"/>`,
      curly: `<path d="M28 56 C20 40 30 18 48 16 C56 8 72 10 78 18 C94 20 102 40 92 58 C88 66 32 66 28 56 Z" fill="${h}"/>`
    }[o.hair] || '';
    // hair on top of the head
    const front = {
      short: `<path d="M38 44 C38 26 50 21 60 21 C72 21 83 27 82 44 C78 36 70 32 60 32 C50 32 42 36 38 44 Z" fill="${h}"/>`,
      side: `<path d="M37 46 C36 26 50 20 61 20 C74 20 84 28 83 46 C78 34 66 30 52 33 C46 35 40 39 37 46 Z" fill="${h}"/><path d="M52 33 C58 30 66 30 72 34" stroke="${hd}" stroke-width="1.5" fill="none"/>`,
      long: `<path d="M37 48 C36 27 49 21 60 21 C72 21 84 27 83 48 C76 36 68 31 60 31 C52 31 44 36 37 48 Z" fill="${h}"/>`,
      bob: `<path d="M36 50 C35 28 48 22 60 22 C72 22 85 28 84 50 C80 38 72 34 60 34 C48 34 40 38 36 50 Z" fill="${h}"/>`,
      bun: `<path d="M38 44 C38 26 50 22 60 22 C70 22 82 26 82 44 C77 35 69 31 60 31 C51 31 43 35 38 44 Z" fill="${h}"/>`,
      curly: `<path d="M36 46 C32 30 44 20 54 22 C58 16 68 16 72 22 C82 22 90 32 84 46 C80 38 74 34 66 35 C60 31 52 32 48 36 C42 36 38 40 36 46 Z" fill="${h}"/>`,
      ponytail: `<path d="M38 44 C38 26 50 22 60 22 C71 22 82 27 82 44 C77 35 69 31 60 31 C51 31 43 35 38 44 Z" fill="${h}"/>`,
      bald: ''
    }[o.hair] || '';
    const eyes = {
      calm: `<ellipse cx="51" cy="52" rx="2.6" ry="3" fill="#2a211e"/><ellipse cx="69" cy="52" rx="2.6" ry="3" fill="#2a211e"/>`,
      smile: `<path d="M48 52 Q51 49 54 52" stroke="#2a211e" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M66 52 Q69 49 72 52" stroke="#2a211e" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
      stern: `<ellipse cx="51" cy="53" rx="2.6" ry="2.4" fill="#2a211e"/><ellipse cx="69" cy="53" rx="2.6" ry="2.4" fill="#2a211e"/>`,
      worried: `<ellipse cx="51" cy="53" rx="2.6" ry="3.2" fill="#2a211e"/><ellipse cx="69" cy="53" rx="2.6" ry="3.2" fill="#2a211e"/>`
    }[o.face];
    const brows = {
      calm: `<path d="M46 45 Q51 43 55 45 M65 45 Q69 43 74 45"/>`,
      smile: `<path d="M46 44 Q51 41 55 44 M65 44 Q69 41 74 44"/>`,
      stern: `<path d="M46 44 L55 47 M65 47 L74 44"/>`,
      worried: `<path d="M46 46 L55 43 M65 43 L74 46"/>`
    }[o.face].replace('<path', `<path stroke="${o.hair === 'bald' ? shade(s, .6) : hd}" stroke-width="2.4" fill="none" stroke-linecap="round"`);
    const mouth = {
      calm: `<path d="M54 67 Q60 69 66 67" stroke="#7a3b33" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
      smile: `<path d="M52 64 Q60 73 68 64 Z" fill="#7a3b33"/><path d="M54 65 Q60 67 66 65" stroke="#fff" stroke-width="1.6" fill="none"/>`,
      stern: `<path d="M54 68 L66 68" stroke="#7a3b33" stroke-width="2.2" stroke-linecap="round"/>`,
      worried: `<path d="M54 69 Q60 65 66 69" stroke="#7a3b33" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
    }[o.face];
    const beard = {
      stubble: `<path d="M42 58 C44 74 52 80 60 80 C68 80 76 74 78 58 C74 70 68 74 60 74 C52 74 46 70 42 58 Z" fill="${h}" opacity=".35"/>`,
      beard: `<path d="M41 56 C42 78 52 86 60 86 C68 86 78 78 79 56 C76 66 70 72 60 72 C50 72 44 66 41 56 Z" fill="${h}"/><path d="M53 66 Q60 63 67 66" stroke="${hd}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
      moustache: `<path d="M51 64 Q56 60 60 63 Q64 60 69 64 Q64 66 60 65 Q56 66 51 64 Z" fill="${h}"/>`
    }[o.beard] || '';
    const glasses = {
      round: `<g fill="none" stroke="#2a211e" stroke-width="2"><circle cx="51" cy="53" r="7"/><circle cx="69" cy="53" r="7"/><path d="M58 53 L62 53 M44 52 L38 50 M76 52 L82 50"/></g>`,
      square: `<g fill="none" stroke="#2a211e" stroke-width="2"><rect x="43" y="47" width="15" height="11" rx="2.5"/><rect x="62" y="47" width="15" height="11" rx="2.5"/><path d="M58 52 L62 52 M43 51 L38 49 M77 51 L82 49"/></g>`
    }[o.glasses] || '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${o.bg}"/>${back}` +
      `<path d="M18 120 C20 98 36 88 60 88 C84 88 100 98 102 120 Z" fill="${sh}"/><path d="M50 78 L70 78 L70 92 C66 97 54 97 50 92 Z" fill="${sd}"/>` +
      `<ellipse cx="38" cy="56" rx="4.5" ry="6.5" fill="${sd}"/><ellipse cx="82" cy="56" rx="4.5" ry="6.5" fill="${sd}"/>` +
      `<ellipse cx="60" cy="54" rx="22" ry="27" fill="${s}"/>${beard}${front}${brows}${eyes}` +
      `<path d="M60 56 Q58 62 61 63" stroke="${shade(s, .72)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>${mouth}${glasses}</svg>`;
  }
  // a stable starting look for a card, from its id
  function random(seed) {
    let x = 0; for (const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
    const pick = a => { x = (x * 1103515245 + 12345) >>> 0; return a[(x >>> 8) % a.length]; };
    return { skin: pick(OPTS.skin), hairColor: pick(OPTS.hairColor), hair: pick(OPTS.hair), face: pick(OPTS.face),
      beard: pick(['none', 'none', 'none', 'stubble', 'beard', 'moustache']), glasses: pick(['none', 'none', 'none', 'round', 'square']), shirt: pick(OPTS.shirt), bg: pick(OPTS.bg) };
  }
  const url = o => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(o));
  return { OPTS, NAMES, svg, url, random };
})();

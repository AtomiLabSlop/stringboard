/* Stringboard portrait maker: a flat head-and-shoulders picture drawn as SVG from a few choices.
   AV.svg(o, crop) returns the SVG text (crop: just the head, for the choice tiles); AV.url(o) a data URL;
   AV.PARTS lists the choices; AV.random(seed) gives a stable starting look for a card. */
const AV = (() => {
  const COLORS = {
    skin: ['#f6d7c3', '#eec1a0', '#d9a07b', '#b97b55', '#8d5a3b', '#5e3a26', '#e6e2d8', '#a9b7a0', '#7fa36a', '#5f7d4a', '#8fa9cf', '#9b86b8'],
    hairColor: ['#2b2220', '#5a3a26', '#8b5a2b', '#c58a46', '#e3c27a', '#b5462e', '#9a9a9a', '#ece8e2', '#3e5f8a', '#6b4a8a', '#3f6b4a'],
    shirt: ['#3b4a6b', '#7a2e2e', '#2f5d4a', '#5b4a7a', '#8a6a3a', '#2b2b2b', '#c9c2b8', '#4a3a2e'],
    bg: ['#e8e1dc', '#dbe4f0', '#e6efe0', '#f3e2d6', '#ece2f3', '#f0ead2', '#2a2d36', '#1f3a33', '#3a2430', '#33302a', '#1b2433', '#111111']
  };
  // the choices shown as picture tiles, in order
  const PARTS = {
    kind: ['person', 'skeleton', 'robot', 'beast'],
    hair: ['short', 'side', 'long', 'bob', 'bun', 'curly', 'ponytail', 'mohawk', 'braids', 'bald'],
    face: ['calm', 'smile', 'stern', 'worried', 'sly', 'glow'],
    ears: ['round', 'pointed', 'long'],
    beard: ['none', 'stubble', 'beard', 'moustache', 'long'],
    extra: ['none', 'round', 'square', 'patch', 'scar', 'horns', 'ram', 'tusks'],
    head: ['none', 'hood', 'wizard', 'helmet', 'crown', 'circlet', 'cap']
  };
  const NAMES = {
    kind: { person: 'Person', skeleton: 'Skeleton', robot: 'Robot', beast: 'Beast' },
    hair: { short: 'Short', side: 'Side part', long: 'Long', bob: 'Bob', bun: 'Bun', curly: 'Curly', ponytail: 'Ponytail', mohawk: 'Mohawk', braids: 'Braids', bald: 'None' },
    face: { calm: 'Calm', smile: 'Smile', stern: 'Stern', worried: 'Worried', sly: 'Sly', glow: 'Glowing eyes' },
    ears: { round: 'Round', pointed: 'Pointed', long: 'Long and pointed' },
    beard: { none: 'None', stubble: 'Stubble', beard: 'Beard', moustache: 'Moustache', long: 'Long beard' },
    extra: { none: 'None', round: 'Round glasses', square: 'Square glasses', patch: 'Eye patch', scar: 'Scar', horns: 'Horns', ram: 'Ram horns', tusks: 'Tusks' },
    head: { none: 'None', hood: 'Hood', wizard: 'Wizard hat', helmet: 'Helmet', crown: 'Crown', circlet: 'Circlet', cap: 'Cap' }
  };
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  const lum = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
  const DEF = { kind: 'person', skin: COLORS.skin[1], hairColor: COLORS.hairColor[1], hair: 'short', face: 'calm', ears: 'round', beard: 'none', extra: 'none', head: 'none', shirt: COLORS.shirt[0], bg: COLORS.bg[0] };
  function norm(o) {
    o = { ...DEF, ...(o || {}) };
    if (o.glasses && o.glasses !== 'none' && o.extra === 'none') o.extra = o.glasses;   // older portraits
    delete o.glasses;
    return o;
  }

  function person(o) {
    const s = o.skin, sd = shade(s, .86), h = o.hairColor, hd = shade(h, .78), ink = lum(s) < .35 ? '#120c0a' : '#2a211e';
    const covered = o.head === 'hood' || o.head === 'helmet';
    const back = covered ? '' : ({
      long: `<path d="M30 52 C28 28 44 18 60 18 C76 18 92 28 90 52 L94 96 C84 100 36 100 26 96 Z" fill="${h}"/>`,
      braids: `<path d="M32 52 C30 28 44 20 60 20 C76 20 90 28 88 52 L86 64 L34 64 Z" fill="${h}"/>`,
      bob: `<path d="M33 54 C30 30 45 20 60 20 C75 20 90 30 87 54 L88 74 C80 78 40 78 32 74 Z" fill="${h}"/>`,
      ponytail: `<path d="M84 44 C98 50 100 72 92 86 C90 74 88 62 82 54 Z" fill="${h}"/>`,
      bun: `<circle cx="60" cy="17" r="11" fill="${h}"/>`,
      curly: `<path d="M28 56 C20 40 30 18 48 16 C56 8 72 10 78 18 C94 20 102 40 92 58 C88 66 32 66 28 56 Z" fill="${h}"/>`
    }[o.hair] || '');
    const front = covered ? '' : ({
      short: `<path d="M38 44 C38 26 50 21 60 21 C72 21 83 27 82 44 C78 36 70 32 60 32 C50 32 42 36 38 44 Z" fill="${h}"/>`,
      side: `<path d="M37 46 C36 26 50 20 61 20 C74 20 84 28 83 46 C78 34 66 30 52 33 C46 35 40 39 37 46 Z" fill="${h}"/><path d="M52 33 C58 30 66 30 72 34" stroke="${hd}" stroke-width="1.5" fill="none"/>`,
      long: `<path d="M37 48 C36 27 49 21 60 21 C72 21 84 27 83 48 C76 36 68 31 60 31 C52 31 44 36 37 48 Z" fill="${h}"/>`,
      braids: `<path d="M37 46 C36 27 49 21 60 21 C72 21 84 27 83 46 C76 35 68 31 60 31 C52 31 44 35 37 46 Z" fill="${h}"/>` +
        [34, 86].map(x => `<g fill="${h}" stroke="${hd}" stroke-width="1">${[60, 70, 80, 90].map(y => `<ellipse cx="${x}" cy="${y}" rx="4.5" ry="6"/>`).join('')}</g>`).join(''),
      bob: `<path d="M36 50 C35 28 48 22 60 22 C72 22 85 28 84 50 C80 38 72 34 60 34 C48 34 40 38 36 50 Z" fill="${h}"/>`,
      bun: `<path d="M38 44 C38 26 50 22 60 22 C70 22 82 26 82 44 C77 35 69 31 60 31 C51 31 43 35 38 44 Z" fill="${h}"/>`,
      curly: `<path d="M36 46 C32 30 44 20 54 22 C58 16 68 16 72 22 C82 22 90 32 84 46 C80 38 74 34 66 35 C60 31 52 32 48 36 C42 36 38 40 36 46 Z" fill="${h}"/>`,
      ponytail: `<path d="M38 44 C38 26 50 22 60 22 C71 22 82 27 82 44 C77 35 69 31 60 31 C51 31 43 35 38 44 Z" fill="${h}"/>`,
      mohawk: `<path d="M54 36 C52 22 54 10 60 6 C66 10 68 22 66 36 Z" fill="${h}"/>`
    }[o.hair] || '');
    const ears = {
      round: `<ellipse cx="38" cy="56" rx="4.5" ry="6.5" fill="${sd}"/><ellipse cx="82" cy="56" rx="4.5" ry="6.5" fill="${sd}"/>`,
      pointed: `<path d="M40 50 L26 38 L36 64 Z" fill="${sd}"/><path d="M80 50 L94 38 L84 64 Z" fill="${sd}"/>`,
      long: `<path d="M40 52 L10 40 L38 64 Z" fill="${sd}"/><path d="M80 52 L110 40 L82 64 Z" fill="${sd}"/>`
    }[o.ears] || '';
    const eyes = {
      calm: `<ellipse cx="51" cy="52" rx="2.6" ry="3" fill="${ink}"/><ellipse cx="69" cy="52" rx="2.6" ry="3" fill="${ink}"/>`,
      smile: `<path d="M48 52 Q51 49 54 52 M66 52 Q69 49 72 52" stroke="${ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
      stern: `<ellipse cx="51" cy="53" rx="2.6" ry="2.4" fill="${ink}"/><ellipse cx="69" cy="53" rx="2.6" ry="2.4" fill="${ink}"/>`,
      worried: `<ellipse cx="51" cy="53" rx="2.6" ry="3.2" fill="${ink}"/><ellipse cx="69" cy="53" rx="2.6" ry="3.2" fill="${ink}"/>`,
      sly: `<path d="M47 53 L55 52 M65 52 L73 53" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`,
      glow: `<g fill="#bff4ff"><ellipse cx="51" cy="52" rx="4" ry="3.2" opacity=".45"/><ellipse cx="69" cy="52" rx="4" ry="3.2" opacity=".45"/><ellipse cx="51" cy="52" rx="2.4" ry="2" fill="#5fe0ff"/><ellipse cx="69" cy="52" rx="2.4" ry="2" fill="#5fe0ff"/></g>`
    }[o.face];
    const browCol = o.hair === 'bald' || covered ? shade(s, .6) : hd;
    const brows = `<path stroke="${browCol}" stroke-width="2.4" fill="none" stroke-linecap="round" d="${{
      calm: 'M46 45 Q51 43 55 45 M65 45 Q69 43 74 45', smile: 'M46 44 Q51 41 55 44 M65 44 Q69 41 74 44', stern: 'M46 44 L55 47 M65 47 L74 44',
      worried: 'M46 46 L55 43 M65 43 L74 46', sly: 'M46 46 Q51 44 55 46 M65 44 L74 42', glow: 'M46 45 L55 47 M65 47 L74 45' }[o.face]}"/>`;
    const lip = lum(s) < .35 ? '#3a1d1a' : '#7a3b33';
    const mouth = {
      calm: `<path d="M54 67 Q60 69 66 67" stroke="${lip}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
      smile: `<path d="M52 64 Q60 73 68 64 Z" fill="${lip}"/><path d="M54 65 Q60 67 66 65" stroke="#fff" stroke-width="1.6" fill="none"/>`,
      stern: `<path d="M54 68 L66 68" stroke="${lip}" stroke-width="2.2" stroke-linecap="round"/>`,
      worried: `<path d="M54 69 Q60 65 66 69" stroke="${lip}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
      sly: `<path d="M54 68 Q62 69 67 65" stroke="${lip}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
      glow: `<path d="M54 68 L66 68" stroke="${lip}" stroke-width="2.2" stroke-linecap="round"/>`
    }[o.face];
    const beard = {
      stubble: `<path d="M42 58 C44 74 52 80 60 80 C68 80 76 74 78 58 C74 70 68 74 60 74 C52 74 46 70 42 58 Z" fill="${h}" opacity=".35"/>`,
      beard: `<path d="M41 56 C42 78 52 86 60 86 C68 86 78 78 79 56 C76 66 70 72 60 72 C50 72 44 66 41 56 Z" fill="${h}"/><path d="M53 66 Q60 63 67 66" stroke="${hd}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
      moustache: `<path d="M51 64 Q56 60 60 63 Q64 60 69 64 Q64 66 60 65 Q56 66 51 64 Z" fill="${h}"/>`,
      long: `<path d="M40 56 C40 80 50 108 60 114 C70 108 80 80 80 56 C76 66 70 72 60 72 C50 72 44 66 40 56 Z" fill="${h}"/><path d="M53 66 Q60 63 67 66" stroke="${hd}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M56 80 Q58 96 60 108 M64 80 Q62 96 60 108" stroke="${hd}" stroke-width="1.2" fill="none"/>`
    }[o.beard] || '';
    const tusks = o.extra === 'tusks' ? `<path d="M52 70 L50 60 L55 68 Z M68 70 L70 60 L65 68 Z" fill="#f3ead2" stroke="#b9ad8e" stroke-width=".8"/>` : '';
    return { back, ears, base: `<ellipse cx="60" cy="54" rx="22" ry="27" fill="${s}"/>`, beard, front, tusks, neck: sd,
      feat: `${brows}${eyes}<path d="M60 56 Q58 62 61 63" stroke="${shade(s, .7)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>${mouth}` };
  }
  function skeleton() {
    return { back: '', ears: '', neck: '#cfc8b6', base:
      `<path d="M38 50 C38 30 48 24 60 24 C72 24 82 30 82 50 C82 60 78 64 76 68 L74 78 L46 78 L44 68 C42 64 38 60 38 50 Z" fill="#ece6d4"/>` +
      `<ellipse cx="51" cy="52" rx="6" ry="6.5" fill="#2a2522"/><ellipse cx="69" cy="52" rx="6" ry="6.5" fill="#2a2522"/>` +
      `<path d="M60 58 L56 66 L64 66 Z" fill="#2a2522"/><path d="M48 72 L72 72" stroke="#2a2522" stroke-width="1.5"/>` +
      `<path d="M52 69 L52 76 M56 69 L56 77 M60 69 L60 77 M64 69 L64 77 M68 69 L68 76" stroke="#2a2522" stroke-width="1.2"/>` };
  }
  function robot(o) {
    const m = '#aeb6bf', md = '#7d8691', eye = o.face === 'glow' ? '#ff5b4a' : '#5fe0ff';
    return { back: '', neck: md, ears: `<rect x="32" y="48" width="8" height="16" rx="2" fill="${md}"/><rect x="80" y="48" width="8" height="16" rx="2" fill="${md}"/>`, base:
      `<path d="M60 26 L60 16" stroke="${md}" stroke-width="2.5"/><circle cx="60" cy="14" r="3.5" fill="${eye}"/>` +
      `<rect x="38" y="26" width="44" height="54" rx="10" fill="${m}"/><rect x="42" y="44" width="36" height="14" rx="7" fill="#1d2228"/>` +
      `<circle cx="52" cy="51" r="3.6" fill="${eye}"/><circle cx="68" cy="51" r="3.6" fill="${eye}"/>` +
      `<rect x="48" y="66" width="24" height="6" rx="2" fill="${md}"/><path d="M52 66 V72 M56 66 V72 M60 66 V72 M64 66 V72 M68 66 V72" stroke="${m}" stroke-width="1"/>` +
      `<circle cx="43" cy="31" r="1.6" fill="${md}"/><circle cx="77" cy="31" r="1.6" fill="${md}"/>` };
  }
  function beast(o) {
    const f = o.hairColor, fd = shade(f, .75), fl = shade(f, 1.35), ink = '#1c1614', eye = o.face === 'glow' ? '#ffd24a' : '#e7b84a';
    return { back: '', neck: fd, ears: `<path d="M38 44 L34 14 L54 32 Z" fill="${fd}"/><path d="M82 44 L86 14 L66 32 Z" fill="${fd}"/><path d="M40 38 L38 22 L49 32 Z M80 38 L82 22 L71 32 Z" fill="#e8b9a8"/>`, base:
      `<path d="M36 52 C36 32 46 26 60 26 C74 26 84 32 84 52 C84 66 78 74 72 80 L60 84 L48 80 C42 74 36 66 36 52 Z" fill="${f}"/>` +
      `<path d="M48 62 C48 54 54 52 60 52 C66 52 72 54 72 62 C72 72 66 80 60 80 C54 80 48 72 48 62 Z" fill="${fl}"/>` +
      `<ellipse cx="50" cy="48" rx="3.4" ry="3" fill="${eye}"/><ellipse cx="70" cy="48" rx="3.4" ry="3" fill="${eye}"/><ellipse cx="50" cy="48" rx="1.2" ry="2.6" fill="${ink}"/><ellipse cx="70" cy="48" rx="1.2" ry="2.6" fill="${ink}"/>` +
      `<path d="M55 60 Q60 57 65 60 L60 65 Z" fill="${ink}"/><path d="M60 65 V70 M60 70 Q55 74 52 71 M60 70 Q65 74 68 71" stroke="${ink}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` };
  }
  function layers(o) {
    const p = o.kind === 'skeleton' ? skeleton(o) : o.kind === 'robot' ? robot(o) : o.kind === 'beast' ? beast(o) : person(o);
    const sh = o.shirt, shd = shade(sh, .75);
    const hoodCol = shade(sh, .85), hoodIn = shade(sh, .55);
    const hoodBack = o.head === 'hood' ? `<path d="M26 96 C20 40 38 12 60 12 C82 12 100 40 94 96 Z" fill="${hoodCol}"/><path d="M36 92 C34 52 44 30 60 30 C76 30 86 52 84 92 Z" fill="${hoodIn}"/>` : '';
    const hoodFront = o.head === 'hood' ? `<path d="M26 98 C20 40 38 12 60 12 C82 12 100 40 94 98 L84 98 C86 54 76 28 60 28 C44 28 34 54 36 98 Z" fill="${hoodCol}"/>` : '';
    const extra = {
      round: `<g fill="none" stroke="#2a211e" stroke-width="2"><circle cx="51" cy="53" r="7"/><circle cx="69" cy="53" r="7"/><path d="M58 53 L62 53 M44 52 L38 50 M76 52 L82 50"/></g>`,
      square: `<g fill="none" stroke="#2a211e" stroke-width="2"><rect x="43" y="47" width="15" height="11" rx="2.5"/><rect x="62" y="47" width="15" height="11" rx="2.5"/><path d="M58 52 L62 52 M43 51 L38 49 M77 51 L82 49"/></g>`,
      patch: `<path d="M38 40 L82 60" stroke="#1d1a18" stroke-width="1.6"/><ellipse cx="69" cy="53" rx="7" ry="6" fill="#1d1a18"/>`,
      scar: `<path d="M45 42 L56 62 M47 48 L51 47 M50 54 L54 53" stroke="#a5534a" stroke-width="1.8" stroke-linecap="round" fill="none"/>`,
      horns: `<path d="M44 32 C38 22 38 12 42 6 C44 16 48 24 52 28 Z M76 32 C82 22 82 12 78 6 C76 16 72 24 68 28 Z" fill="#e9e0cc" stroke="#9c917a" stroke-width="1"/>`,
      ram: `<path d="M42 36 C26 34 22 52 32 58 C38 62 42 56 38 50 C36 46 40 44 44 46 Z M78 36 C94 34 98 52 88 58 C82 62 78 56 82 50 C84 46 80 44 76 46 Z" fill="#cdbb98" stroke="#8a7a5c" stroke-width="1.2"/>`
    }[o.extra] || '';
    const head = {
      wizard: `<path d="M40 34 C50 22 56 8 74 -2 C70 10 72 22 80 34 Z" fill="${shd}"/><ellipse cx="60" cy="34" rx="32" ry="6" fill="${shd}"/><path d="M42 30 Q60 34 78 30" stroke="#e3c27a" stroke-width="3" fill="none"/>`,
      helmet: `<path d="M35 54 C34 28 46 18 60 18 C74 18 86 28 85 54 L82 56 C80 40 72 34 60 34 C48 34 40 40 38 56 Z" fill="#8d959e"/><path d="M36 40 Q60 30 84 40" stroke="#b9c0c8" stroke-width="3" fill="none"/><rect x="57.5" y="34" width="5" height="26" rx="2" fill="#8d959e"/>`,
      crown: `<path d="M40 34 L40 18 L48 26 L54 14 L60 24 L66 14 L72 26 L80 18 L80 34 Z" fill="#e2b13c" stroke="#a87c1a" stroke-width="1.2"/><circle cx="60" cy="29" r="2.4" fill="#b5462e"/>`,
      circlet: `<path d="M38 38 Q60 30 82 38" stroke="#d9b45a" stroke-width="3" fill="none"/><path d="M60 30 L57 35 L60 39 L63 35 Z" fill="#5fb3d9" stroke="#a87c1a" stroke-width=".8"/>`,
      cap: `<path d="M37 40 C37 24 48 18 60 18 C72 18 83 24 83 40 Z" fill="${shd}"/><path d="M60 40 C70 38 88 38 96 42 C88 46 70 45 60 44 Z" fill="${shade(sh, .6)}"/>`
    }[o.head] || '';
    const body = `<path d="M18 120 C20 98 36 88 60 88 C84 88 100 98 102 120 Z" fill="${sh}"/><path d="M50 78 L70 78 L70 92 C66 97 54 97 50 92 Z" fill="${p.neck}"/>`;
    return { bg: `<rect x="0" y="-10" width="120" height="140" fill="${o.bg}"/>`, hoodBack, back: p.back || '', body, ears: p.ears || '', base: p.base,
      beard: p.beard || '', front: p.front || '', feat: p.feat || '', tusks: p.tusks || '', extra: o.extra === 'tusks' ? '' : extra, hoodFront, headwear: head };
  }
  const ORDER = ['bg', 'hoodBack', 'back', 'body', 'ears', 'base', 'beard', 'front', 'feat', 'tusks', 'extra', 'hoodFront', 'headwear'];
  const wrap = (inner, crop) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crop ? '14 0 92 92' : '0 0 120 120'}">${inner}</svg>`;
  function svg(o, crop) { const L = layers(norm(o)); return wrap(ORDER.map(k => L[k]).join(''), crop); }
  // a tile picture for one choice: only that part, in fixed colours, over a pale ghost of a head
  const NEUTRAL = { skin: '#e9d3c2', hairColor: '#5a3a26', shirt: '#5b6478', bg: '#f4f1ed' };
  const GHOST = '<rect x="0" y="-10" width="120" height="140" fill="#f4f1ed"/><path d="M18 120 C20 98 36 88 60 88 C84 88 100 98 102 120 Z" fill="#e4ddd5"/><path d="M50 78 L70 78 L70 92 C66 97 54 97 50 92 Z" fill="#e4ddd5"/>';
  const GHEAD = '<ellipse cx="60" cy="54" rx="22" ry="27" fill="#e4ddd5"/>';
  const SHOW = { hair: ['back', 'front'], face: ['feat'], ears: ['ears'], beard: ['beard'], extra: ['tusks', 'extra'], head: ['hoodBack', 'hoodFront', 'headwear'] };
  function part(k, v, kind) {
    if (k === 'kind') { const L = layers(norm({ ...NEUTRAL, kind: v })); return wrap(ORDER.map(x => L[x]).join(''), true); }
    const L = layers(norm({ ...NEUTRAL, kind: kind || 'person', [k]: v }));
    if (k === 'face' && kind && kind !== 'person') return wrap(GHOST + L.ears + L.base, true);   // creatures: the face is the whole head
    const pick = SHOW[k] || [], under = pick.filter(x => ['hoodBack', 'back', 'ears'].includes(x)), over = pick.filter(x => !under.includes(x));
    return wrap(GHOST + under.map(x => L[x]).join('') + GHEAD + over.map(x => L[x]).join(''), true);
  }
  const partUrl = (k, v, kind) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(part(k, v, kind));
  // the choices for k that actually look different on this portrait (never two tiles that draw the same thing)
  function choices(o, k) {
    o = norm(o); const seen = new Map();
    PARTS[k].forEach(v => { const key = svg({ ...o, [k]: v }); if (!seen.has(key)) seen.set(key, v); });
    return { list: [...seen.values()], current: seen.get(svg(o)) };
  }

  // a stable starting look for a card, from its id
  function random(seed) {
    let x = 0; for (const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
    const pick = a => { x = (x * 1103515245 + 12345) >>> 0; return a[(x >>> 8) % a.length]; };
    return { kind: 'person', skin: pick(COLORS.skin.slice(0, 6)), hairColor: pick(COLORS.hairColor.slice(0, 8)), hair: pick(PARTS.hair), face: pick(PARTS.face.slice(0, 4)),
      ears: 'round', beard: pick(['none', 'none', 'none', 'stubble', 'beard', 'moustache']), extra: pick(['none', 'none', 'none', 'none', 'round', 'square']),
      head: 'none', shirt: pick(COLORS.shirt), bg: pick(COLORS.bg.slice(0, 6)) };
  }
  const url = (o, crop) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(o, crop));
  // which choices matter for each kind
  const USES = { person: ['skin', 'hair', 'hairColor', 'face', 'ears', 'beard', 'extra', 'head'], skeleton: ['extra', 'head'], robot: ['face', 'extra', 'head'], beast: ['hairColor', 'face', 'extra', 'head'] };
  return { COLORS, PARTS, NAMES, USES, svg, url, random, norm, partUrl, choices };
})();

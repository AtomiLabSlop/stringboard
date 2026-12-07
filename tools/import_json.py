"""Turn story packages written in the compact JSON exchange format (tools/imports/<id>.json) into board data.

Usage: python3 tools/import_json.py [id ...]     (all files in tools/imports when no ids are given)

Exchange format: id, title, type (game|series|book|movie), unit, parts, theme{colors, motif}, notes,
  steps   [[pos, title, summary, keywords]]
  chars   [{id, name, role, from, facts: [[pos, text]], main, dead, rename: [[pos, name]]}]
  links   [[a, b, pos]]   couples [[a, b, from, until]]   kids [[parent, child, pos]]
Positions: series S*100+E, games mission/chapter number (the step is safe once that one is completed),
book and film sagas part*1000+chapter/minute.

The packages are written by hand (or by another model), so this script repairs what it safely can and reports it:
ids are made ASCII, steps sorted, facts never show before their card, dangling strings dropped, positions past the
end clamped to the last step, past relationships shown as exes.
"""
import json, os, re, sys, types, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_story import build

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'imports')


def slug(s):
    s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9_-]+', '-', s).strip('-') or 'x'


def part(x):
    """'2. Dune: Part Two (2024)' -> {n: 'Dune: Part Two (2024)', short: 'Dune: Part Two'}"""
    given = x.get('short') if isinstance(x, dict) else None
    n = re.sub(r'^\s*\d+\.\s*', '', str(x['n'] if isinstance(x, dict) else x))
    short = re.sub(r'\s*\(\d{4}\)$', '', n)
    short = re.sub(r'^Star Wars: Episode [IVX]+ [–-] ', '', short)
    short = re.sub(r'^The (Lord of the Rings|Hobbit): ', '', short)
    if given and not given.startswith('Part ') and not re.fullmatch(r'[A-Za-z]{2,6}', given): short = given   # "Part Two" or "AGOT" alone says little
    out = {'n': n, 'short': short}
    if isinstance(x, dict) and x.get('chapters'): out['chapters'] = x['chapters']
    return out


def convert(d, log):
    sid = d['id']
    steps = sorted(d['steps'], key=lambda s: s[0])
    if [s[0] for s in steps] != [s[0] for s in d['steps']]: log.append('steps sorted')
    last = steps[-1][0]

    def P(p, what):
        if p is None: return None
        if p > last:
            log.append(f'{what}: position {p} after the last step, moved to {last}')
            return last
        return p

    ids = {}
    for c in d['chars']:
        new = slug(c['id'])
        while new in ids.values(): new += '2'
        if new != c['id']: log.append(f'id {c["id"]!r} -> {new}')
        ids[c['id']] = new
    chars = []
    for c in d['chars']:
        cid = ids[c['id']]
        first = P(c.get('from') or steps[0][0], cid)
        facts = []
        for p, t in c.get('facts', []):
            p = P(p, cid + ' fact')
            if p < first:
                log.append(f'{cid}: fact at {p} before the card ({first}), moved'); p = first
            facts.append((p, t))
        facts.sort(key=lambda f: f[0])
        extra = {}
        if c.get('main'): extra['main'] = True
        for k in ('grp', 'note'):          # group cards and note cards (hand-made boards)
            if c.get(k): extra[k] = True
        if c.get('dead') not in (None, False):
            dp = c['dead'] if c['dead'] is not True else last
            extra['dead'] = max(P(dp, cid + ' dead'), first)
        if c.get('rename'):
            extra['rs'] = [(max(P(p, cid + ' rename'), first), n) for p, n in c['rename']]
        chars.append((cid, c['name'], c.get('role', ''), first, facts, extra))
    first_of = {c[0]: c[3] for c in chars}

    def pair(a, b, what):
        a, b = ids.get(a), ids.get(b)
        if not a or not b: log.append(f'{what} with an unknown card dropped'); return None
        if a == b: return None
        return a, b

    links = []
    for a, b, p in d.get('links', []):
        ab = pair(a, b, 'string')
        if ab: links.append((*ab, max(P(p, 'string'), first_of[ab[0]], first_of[ab[1]])))
    couples = []
    for row in d.get('couples', []):
        a, b, f = row[:3]; u = row[3] if len(row) > 3 else None
        ab = pair(a, b, 'couple')
        if not ab: continue
        f = max(P(f, 'couple'), first_of[ab[0]], first_of[ab[1]])
        u = P(u, 'break-up')
        if u is not None and u < f:   # already over when we learn of it: shown as "Ex of" from the start
            log.append(f'couple {ab}: ended ({u}) before both cards are up ({f}), shown as exes'); u = f
        couples.append((*ab, f) + ((u,) if u is not None else ()))
    kids = []
    for a, b, p in d.get('kids', []):
        ab = pair(a, b, 'child')
        if ab: kids.append((*ab, max(P(p, 'child'), first_of[ab[0]], first_of[ab[1]])))

    meta = {'id': sid, 'title': d['title'], 'type': d.get('type', 'game')}
    bg = os.path.join(HERE, '..', 'site', 'assets', 'bg', sid + '.webp')
    if os.path.exists(bg): meta['background'] = f'assets/bg/{sid}.webp'
    if d.get('parts'):
        meta['parts'] = [part(x) for x in d['parts']]; meta['unit'] = d.get('unit') or 'Chapter'
        meta['partLabel'] = {'book': 'Book', 'game': 'Game', 'series': 'Season'}.get(meta['type'], 'Film')
    elif meta['type'] == 'game':
        meta['unit'] = d.get('unit') or 'Chapter'
        r = (d.get('notes') or {}).get('game_ranges') if isinstance(d.get('notes'), dict) else None
        if r: meta['ranges'] = r
    m = types.SimpleNamespace(META=meta,
                              STEPS=[(p, t, x, list(kw or [])) for p, t, x, kw in steps],
                              CHARS=chars, LINKS=links, COUPLES=couples, KIDS=kids)
    return m


if __name__ == '__main__':
    want = sys.argv[1:]
    for name in sorted(os.listdir(SRC)):
        if not name.endswith('.json') or (want and name[:-5] not in want): continue
        d = json.load(open(os.path.join(SRC, name)))
        log = []
        build(convert(d, log))
        for l in log: print('   ', l)

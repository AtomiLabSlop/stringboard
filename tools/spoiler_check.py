"""Compare a list of big spoilers (from ChatGPT or anyone) with the board data, and optionally fix what is too early.

Usage: python3 tools/spoiler_check.py list.json [more.json ...] [--fix] [--maxgap 20]

List format, one file per title:
  {"id": "starwars", "items": [
     {"pos": 5106, "kind": "death|reveal|betrayal|identity|twist|other", "who": ["vader", "luke"],
      "event": "Vader tells Luke he is his father", "keywords": ["father"], "source": "https://..."}]}
`pos` uses the board's own positions (film*1000+minute, book*1000+chapter, S*100+E, mission number).

"deaths": [[char_id, pos]] (victims only) is checked too; with --fix a missing death is added.
Checks, per item:
- death: the card of each `who` must not be marked dead before `pos` (and should be dead at about `pos`)
- every kind: facts of the `who` cards that contain one of the `keywords` must not appear before `pos`
- every kind: a string or couple between two `who` cards must not appear before `pos` when the item is a reveal
  of their relationship (kind identity/reveal/betrayal with exactly two `who`)
Too early = a spoiler. Too late is only reported (it is safe, just shown late).
--fix moves the too-early entries to `pos` in tools/imports/<id>.json and rebuilds the board, but only
"near misses": the same film/book/season (pos // 1000, or // 100 for series) and at most --maxgap units early.
Anything further apart is usually a keyword hit on a different event, so it is only listed for a person to read.
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def near(a, b, maxgap, unit):
    return a // unit == b // unit and 0 < b - a <= maxgap


def check(lst, fix, maxgap=20):
    path = os.path.join(HERE, 'imports', lst['id'] + '.json')
    if not os.path.exists(path):
        print(f'== {lst["id"]}: no package in tools/imports (hand-written board), not checked'); return None
    d = json.load(open(path))
    chars = {c['id']: c for c in d['chars']}
    early, late, unknown, changed = [], [], [], 0
    unit = 100 if d.get('type') == 'series' else 1000
    ok = lambda a, b: fix and near(a, b, maxgap, unit)
    mark = lambda a, b: ('FIXED ' if ok(a, b) else 'far   ' if not near(a, b, maxgap, unit) else '') 
    for it in lst['items']:
        pos, who = it['pos'], [w for w in it.get('who', [])]
        for w in who:
            if w not in chars: unknown.append(w)
        who = [w for w in who if w in chars]
        kws = [k.lower() for k in it.get('keywords', []) if len(k) > 2]
        if it.get('kind') == 'death':
            for w in who:
                dead = chars[w].get('dead')
                if isinstance(dead, bool) or dead is None:
                    late.append(f'{w}: not marked dead (dies at {pos}: {it["event"]})')
                elif dead < pos:
                    early.append(mark(dead, pos) + f'{w}: dead at {dead}, dies at {pos}: {it["event"]}')
                    if ok(dead, pos): chars[w]['dead'] = pos; changed += 1
        for w in who:
            for f in chars[w].get('facts', []):
                if f[0] < pos and kws and any(re.search(r'\b' + re.escape(k), f[1].lower()) for k in kws):
                    early.append(mark(f[0], pos) + f'{w}: fact at {f[0]} "{f[1][:70]}", revealed at {pos}: {it["event"]}')
                    if ok(f[0], pos): f[0] = pos; changed += 1
        if it.get('kind') in ('identity', 'reveal', 'betrayal') and len(who) == 2:
            pair = set(who)
            for k in ('links', 'couples', 'kids'):
                for row in d.get(k, []):
                    if set(row[:2]) == pair and row[2] < pos and k != 'links':
                        early.append(mark(row[2], pos) + f'{k[:-1]} {row[0]}–{row[1]} at {row[2]}, revealed at {pos}: {it["event"]}')
                        if ok(row[2], pos): row[2] = pos; changed += 1
    deaths = []
    for x in lst.get('deaths', []):           # [id, pos] or {"pos": n, "who": [ids]}
        if isinstance(x, dict): deaths += [(w, x['pos']) for w in x.get('who', [])]
        else: deaths.append((x[0], x[1]))
    for w, pos in deaths:                     # victims only: a plain list, so it can be checked both ways
        if w not in chars: unknown.append(w); continue
        dead = chars[w].get('dead')
        if isinstance(dead, bool) or dead is None:
            late.append(f'{w}: not marked dead (dies at {pos})')
            if fix: chars[w]['dead'] = max(pos, chars[w].get('from') or pos); changed += 1
        elif dead < pos:
            early.append(mark(dead, pos) + f'{w}: dead at {dead}, dies at {pos}')
            if ok(dead, pos): chars[w]['dead'] = pos; changed += 1
    print(f'== {lst["id"]}: {len(lst["items"])} items, {len(early)} too early, {len(late)} late/missing')
    for e in early: print('  EARLY', e)
    for e in late: print('  late ', e)
    if unknown: print('  unknown ids:', ', '.join(sorted(set(unknown))))
    if fix and changed:
        json.dump(d, open(path, 'w'), ensure_ascii=False, indent=1)
        return lst['id']


if __name__ == '__main__':
    fix = '--fix' in sys.argv
    maxgap = int(sys.argv[sys.argv.index('--maxgap') + 1]) if '--maxgap' in sys.argv else 20
    files = [a for a in sys.argv[1:] if not a.startswith('--') and not a.isdigit()]
    lists = []
    for f in files:
        x = json.load(open(f)); lists += x if isinstance(x, list) else [x]
    done = [i for i in (check(l, fix, maxgap) for l in lists) if i]
    if done: subprocess.run([sys.executable, os.path.join(HERE, 'import_json.py'), *done], check=True)

"""Compare a list of big spoilers (from ChatGPT or anyone) with the board data, and optionally fix what is too early.

Usage: python3 tools/spoiler_check.py list.json [more.json ...] [--fix]

List format, one file per title:
  {"id": "starwars", "items": [
     {"pos": 5106, "kind": "death|reveal|betrayal|identity|twist|other", "who": ["vader", "luke"],
      "event": "Vader tells Luke he is his father", "keywords": ["father"], "source": "https://..."}]}
`pos` uses the board's own positions (film*1000+minute, book*1000+chapter, S*100+E, mission number).

Checks, per item:
- death: the card of each `who` must not be marked dead before `pos` (and should be dead at about `pos`)
- every kind: facts of the `who` cards that contain one of the `keywords` must not appear before `pos`
- every kind: a string or couple between two `who` cards must not appear before `pos` when the item is a reveal
  of their relationship (kind identity/reveal/betrayal with exactly two `who`)
Too early = a spoiler. Too late is only reported (it is safe, just shown late).
--fix moves the too-early entries to `pos` in tools/imports/<id>.json and rebuilds the board.
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def check(lst, fix):
    path = os.path.join(HERE, 'imports', lst['id'] + '.json')
    d = json.load(open(path))
    chars = {c['id']: c for c in d['chars']}
    early, late, unknown, changed = [], [], [], 0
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
                    early.append(f'{w}: dead at {dead}, dies at {pos}: {it["event"]}')
                    if fix: chars[w]['dead'] = pos; changed += 1
        for w in who:
            for f in chars[w].get('facts', []):
                if f[0] < pos and kws and any(re.search(r'\b' + re.escape(k), f[1].lower()) for k in kws):
                    early.append(f'{w}: fact at {f[0]} "{f[1][:70]}", revealed at {pos}: {it["event"]}')
                    if fix: f[0] = pos; changed += 1
        if it.get('kind') in ('identity', 'reveal', 'betrayal') and len(who) == 2:
            pair = set(who)
            for k in ('links', 'couples', 'kids'):
                for row in d.get(k, []):
                    if set(row[:2]) == pair and row[2] < pos and k != 'links':
                        early.append(f'{k[:-1]} {row[0]}–{row[1]} at {row[2]}, revealed at {pos}: {it["event"]}')
                        if fix: row[2] = pos; changed += 1
    print(f'== {lst["id"]}: {len(lst["items"])} items, {len(early)} too early, {len(late)} late/missing')
    for e in early: print('  EARLY', e)
    for e in late: print('  late ', e)
    if unknown: print('  unknown ids:', ', '.join(sorted(set(unknown))))
    if fix and changed:
        json.dump(d, open(path, 'w'), ensure_ascii=False, indent=1)
        return lst['id']


if __name__ == '__main__':
    fix = '--fix' in sys.argv
    files = [a for a in sys.argv[1:] if not a.startswith('--')]
    lists = []
    for f in files:
        x = json.load(open(f)); lists += x if isinstance(x, list) else [x]
    done = [i for i in (check(l, fix) for l in lists) if i]
    if done: subprocess.run([sys.executable, os.path.join(HERE, 'import_json.py'), *done], check=True)

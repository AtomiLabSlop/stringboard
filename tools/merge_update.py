"""Merge an update package (new episodes only) into a series package and rebuild its board.

Usage: python3 tools/merge_update.py update.json [more.json ...]
       python3 tools/merge_update.py --supplement extra.json   (more characters/facts for parts the board already covers)

Update package (what the TVmaze check's prompt asks for):
  id, steps [[pos, title, summary, keywords]], chars [new characters, full shape],
  facts [[char_id, pos, text]], links [[a, b, pos]], couples [[a, b, from, until]], kids [[parent, child, pos]],
  dead [[char_id, pos]], rename [[char_id, pos, name]], sources [urls]
Spoiler rule: nothing in an update may land on an episode the board already covers. Anything placed earlier is
moved to the first new episode and reported, so an old episode never gains a new reveal.
Existing ids, steps and facts are never changed.
"""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def merge(u, supplement=False):
    path = os.path.join(HERE, 'imports', u['id'] + '.json')
    d = json.load(open(path))
    old_last = max(s[0] for s in d['steps'])
    new_steps = sorted((s for s in u.get('steps', []) if s[0] > old_last), key=lambda s: s[0])
    skipped = [s[0] for s in u.get('steps', []) if s[0] <= old_last]
    if skipped: print('  steps already on the board, ignored:', skipped)
    if supplement:      # filling in what the board already covers: positions are taken as given
        first = min(s[0] for s in d['steps'])
    elif not new_steps: print('  no new episodes, nothing merged'); return False
    else: first = new_steps[0][0]
    log = []

    def P(p, what):
        if p is None or p >= first: return p
        log.append(f'{what}: {p} moved to {first}'); return first

    d['steps'] += new_steps
    by = {c['id']: c for c in d['chars']}
    for c in u.get('chars', []):
        if c['id'] in by: log.append(f'{c["id"]}: already exists, new card ignored (use facts)'); continue
        c = dict(c); c['from'] = P(c.get('from') or first, c['id'])
        c['facts'] = [[P(p, c['id'] + ' fact'), t] for p, t in c.get('facts', [])]
        if c.get('dead') not in (None, False, True): c['dead'] = P(c['dead'], c['id'] + ' dead')
        if c.get('rename'): c['rename'] = [[P(p, c['id'] + ' rename'), n] for p, n in c['rename']]
        d['chars'].append(c); by[c['id']] = c
    for cid, p, t in u.get('facts', []):
        if cid not in by: log.append(f'fact for unknown {cid} ignored'); continue
        by[cid].setdefault('facts', []).append([P(p, cid + ' fact'), t])
    for cid, p in u.get('dead', []):
        if cid in by and not by[cid].get('dead'): by[cid]['dead'] = P(p, cid + ' dead')
    for cid, p, n in u.get('rename', []):
        if cid in by: by[cid].setdefault('rename', []).append([P(p, cid + ' rename'), n])
    for k in ('links', 'kids'):
        have = {(frozenset if k == 'links' else tuple)(x[:2]) for x in d.setdefault(k, [])}
        for a, b, p in u.get(k, []):
            key = (frozenset if k == 'links' else tuple)((a, b))
            if key not in have: d[k].append([a, b, P(p, k)]); have.add(key)
    for row in u.get('couples', []):
        a, b, f = row[:3]; end = P(row[3], 'break-up') if len(row) > 3 and row[3] is not None else None
        same = [c for c in d.setdefault('couples', []) if {c[0], c[1]} == {a, b} and (len(c) < 4 or c[3] is None)]
        if same and end:            # a break-up of a couple the board already has
            same[0][3:] = [end]
        elif not same:
            d['couples'].append([a, b, P(f, 'couple')] + ([end] if end else []))
    if isinstance(d.get('notes'), dict) and u.get('sources'):
        d['notes'].setdefault('sources', []).extend(x for x in u['sources'] if x not in d['notes']['sources'])
    for l in log: print('  ', l)
    json.dump(d, open(path, 'w'), ensure_ascii=False, indent=1)
    print(f'  {u["id"]}: +{len(new_steps)} steps, +{len(u.get("chars", []))} cards, +{len(u.get("facts", []))} facts')
    return True


if __name__ == '__main__':
    done = []
    sup = '--supplement' in sys.argv
    for f in [a for a in sys.argv[1:] if not a.startswith('--')]:
        u = json.load(open(f)); print(u['id'])
        if merge(u, sup): done.append(u['id'])
    if done: subprocess.run([sys.executable, os.path.join(HERE, 'import_json.py'), *done], check=True)

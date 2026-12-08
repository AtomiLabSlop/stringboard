"""Check TVmaze for episodes that have aired after what our series boards cover.

Usage: python3 tools/tvmaze_check.py [--report report.md]

- Reads every live series in site/data/catalog.json and the last episode its board covers.
- Finds the show on TVmaze (ids are kept in tools/tvmaze.json; new ones are looked up by title and accepted
  only when TVmaze's episode list matches our board: the same episode titles and positions).
- Writes site/data/airing.json (what has aired, what's next, what the board covers) for the landing page,
  and a markdown report with a ready-made prompt for every board that is behind.
TVmaze data is CC BY-SA (https://www.tvmaze.com/api); the site credits it where it's shown.
Standard library only, so the scheduled workflow needs no installs.
"""
import json, os, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'site', 'data')
IDS = os.path.join(HERE, 'tvmaze.json')
API = 'https://api.tvmaze.com'


def get(path):
    for attempt in range(4):
        try:
            req = urllib.request.Request(API + path, headers={'User-Agent': 'Stringboard (atomilab.fi/stringboard)'})
            with urllib.request.urlopen(req, timeout=20) as r:
                time.sleep(.6)                      # TVmaze allows about 20 calls per 10 s
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            if e.code != 429: raise
        time.sleep(5 * (attempt + 1))
    raise SystemExit('TVmaze keeps rate-limiting, try later')


norm = lambda s: re.sub(r'[^a-z0-9]+', ' ', str(s).lower()).strip()


def episodes(tid):
    eps = get(f'/shows/{tid}/episodes') or []
    return [e for e in eps if e.get('number') and e.get('season')]   # specials have no number


def fit(board, eps):
    """how well a TVmaze episode list matches a board: (share of our positions that exist, share of titles found)"""
    pos = {e['season'] * 100 + e['number'] for e in eps}
    names = {norm(e['name']) for e in eps}
    steps = board['steps']
    return (sum(s['ch'] in pos for s in steps) / len(steps),
            sum(norm(s['title']) in names for s in steps) / len(steps))


def resolve(entry, board):
    hits = get('/search/shows?q=' + urllib.parse.quote(entry['title'])) or []
    best = None
    for h in hits[:4]:
        eps = episodes(h['show']['id'])
        if not eps: continue
        p, t = fit(board, eps)
        same = norm(h['show']['name']) == norm(entry['title'])
        ok = p >= .9 and (t >= .2 or same)
        score = p + t + (.3 if same else 0)
        if ok and (not best or score > best[0]): best = (score, h['show']['id'])
    return best and best[1]


def fmt(n): return f'S{n // 100}E{n % 100}'


def prompt(entry, board, new_eps):
    ids = ', '.join(c['id'] for c in board['chars'])
    lst = '\n'.join(f'- {fmt(e["season"] * 100 + e["number"])} "{e["name"]}" (aired {e["airdate"]})' for e in new_eps)
    return f'''Update package for Stringboard: **{entry["title"]}**, new episodes only.

{lst}

Return one JSON object, id "{entry["id"]}", with only what these episodes add:
- "steps": [[pos, title, summary, keywords]] one per new episode, pos = season*100+episode
- "chars": new characters only, same shape as before ({{id, name, role, from, facts, main, dead, rename}})
- "facts": [[existing_char_id, pos, text]] new facts about existing characters
- "links": [[a, b, pos]], "couples": [[a, b, from, until]], "kids": [[parent, child, pos]]
- "dead": [[existing_char_id, pos]], "rename": [[existing_char_id, pos, new_name]]
- "sources": [urls]
Every pos must be one of the new episodes, never earlier. Only confirmed events; leave out anything uncertain.
Existing character ids: {ids}
'''


def main():
    out_md = sys.argv[sys.argv.index('--report') + 1] if '--report' in sys.argv else None
    cat = json.load(open(os.path.join(DATA, 'catalog.json')))
    known = json.load(open(IDS)) if os.path.exists(IDS) else {}
    now = datetime.now(timezone.utc)
    shows, behind, unresolved = {}, [], []
    for entry in cat['titles']:
        if entry['type'] != 'series' or entry.get('status') == 'soon': continue
        sid = entry['id']
        path = os.path.join(DATA, sid + '.json')
        if not os.path.exists(path): continue
        board = json.load(open(path))
        tid, eps = known.get(sid), None
        if tid:   # a stored id still has to match the board (a wrong id would mark the wrong episodes as aired)
            eps = episodes(tid)
            if fit(board, eps)[0] < .8: print(f'{sid}: TVmaze {tid} does not match the board, looking it up again'); tid = None
        tid = tid or resolve(entry, board)
        if not tid:
            unresolved.append(entry['title']); known.pop(sid, None); continue
        if known.get(sid) != tid: eps = None
        known[sid] = tid
        show = get(f'/shows/{tid}') or {}
        eps = eps if eps is not None else episodes(tid)
        aired = [e for e in eps if e.get('airstamp') and datetime.fromisoformat(e['airstamp'].replace('Z', '+00:00')) <= now]
        upcoming = [e for e in eps if e not in aired]
        covered = max(s['ch'] for s in board['steps'])
        rec = {'tvmaze': tid, 'status': show.get('status'), 'covered': covered}
        if aired:
            a = max(aired, key=lambda e: (e['season'], e['number']))
            rec.update(aired=a['season'] * 100 + a['number'], airedAt=a['airdate'])
        if upcoming:
            n = min(upcoming, key=lambda e: (e['season'], e['number']))
            rec.update(next=n['season'] * 100 + n['number'], nextAt=n['airdate'])
        # episodes per season, for the landing page's Season / Episode fields (seasons that have started airing)
        started = {e['season'] for e in aired}
        rec['seasons'] = {str(n): sum(1 for e in eps if e['season'] == n) for n in sorted(started)}
        shows[sid] = rec
        new = sorted((e for e in aired if e['season'] * 100 + e['number'] > covered), key=lambda e: (e['season'], e['number']))
        if new: behind.append((entry, board, new))
        print(f'{sid:16} tvmaze {tid:<6} {show.get("status","?"):8} covered {fmt(covered)}  aired {fmt(rec["aired"]) if "aired" in rec else "-":7}  {len(new)} new')
    with open(IDS, 'w') as f: json.dump(dict(sorted(known.items())), f, indent=1)
    airing = {'_source': 'Episode dates from TVmaze (tvmaze.com), CC BY-SA', 'checked': now.strftime('%Y-%m-%d'), 'shows': shows}
    old = json.load(open(os.path.join(DATA, 'airing.json'))) if os.path.exists(os.path.join(DATA, 'airing.json')) else {}
    if {k: v for k, v in old.items() if k != 'checked'} != {k: v for k, v in airing.items() if k != 'checked'}:
        with open(os.path.join(DATA, 'airing.json'), 'w') as f: json.dump(airing, f, ensure_ascii=False, indent=1)
    if out_md:
        md = []
        for entry, board, new in behind:
            md.append(f'### {entry["title"]}: {len(new)} new episode{"s" if len(new) > 1 else ""}\n\nPaste into ChatGPT, then bring the JSON back:\n\n```\n{prompt(entry, board, new)}```\n')
        if unresolved:
            md.append('### Not found on TVmaze\n\nAdd their ids to `tools/tvmaze.json` by hand: ' + ', '.join(unresolved))
        open(out_md, 'w').write('\n'.join(md))
    print(len(behind), 'boards behind,', len(unresolved), 'not found')


if __name__ == '__main__':
    main()
